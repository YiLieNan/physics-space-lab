// miller-lab.js —— 晶向与晶面指数训练场（笔记第一章 p5–7）。
// 01 晶向：点两个格点，读出 [u v w]；02 晶面：调三个截距，看截距→倒数→通分怎样得到 (h k l)；
// 03 等效族：{hkl} 围出的多面体；04 面密度：晶胞被这族面切出的那块面上有几个原子；05 看图报数。
// 指数、面密度、多面体全部由 solid-model.js 计算。
import { v, add, sub, mul, norm, unit, crystals } from './crystal-model.js?v=0.16.0';
import { resizeCanvas } from './canvas-util.js?v=0.16.0';
import { createCamera, attachOrbit, polyhedron, polygon, line, arrow, label, glowDot } from './draw3d.js?v=0.16.0';
import {
  bar, fmtIndex, directionIndex, millerFromIntercepts, interceptsFromMiller, canonical, signedPermutations, planeOrientations,
  familyForm, planeInBox, planarDensity, planarPatch, readablePlanes, readableDirections, gcd
} from './solid-model.js?v=0.16.0';
import { addQuizRecord } from './quiz.js?v=0.16.0';
import { labTouch } from './notes-map.js?v=0.16.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 880, H = 520;
const AX = ['#ff8c91', '#76e3d1', '#bf9cff']; // a、b、c 三根轴，与晶格页的 x/y/z 同色
const CUBE = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
// 截距选项（以 a 为单位）与显示写法
const INTERCEPTS = [[4, '4a'], [2, '2a'], [1, 'a'], [0.5, '½a'], [0.25, '¼a'], [-0.25, '−¼a'], [-0.5, '−½a'], [-1, '−a'], [-2, '−2a'], [Infinity, '∞（与轴平行）']];
// 笔记第 7 页的三道例题：4a₁, a₂, a₃ → (144)；−2a₁, −2a₂, 2a₃ → (1̄1̄1)；¼a₁, ½a₂, ∞a₃ → (420)
const NOTE_PRESETS = { ex1: [4, 1, 1], ex2: [-2, -2, 2], ex3: [0.25, 0.5, Infinity] };
const STRUCT_NAMES = { sc: '简单立方 SC', bcc: '体心立方 BCC', fcc: '面心立方 FCC' };
const STRUCT_SHORT = { sc: 'SC', bcc: 'BCC', fcc: 'FCC' };
const FORM_NAMES = { '1,0,0': '立方体', '1,1,0': '菱形十二面体', '1,1,1': '八面体' };
const LOW_FAMILIES = [[1, 0, 0], [1, 1, 0], [1, 1, 1]];
// 份额的写法：角上的原子被相邻几块同样的面共用，就只算几分之一
const FRAC = { 1: '1', 0.5: '½', 0.25: '¼', 0.125: '⅛', [1 / 3]: '⅓', [1 / 6]: '⅙' };
const fracText = (x) => FRAC[x] || `1/${Math.round(1 / x)}`;
const trim = (x, digits) => (Number.isInteger(x) ? String(x) : x.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')).replace('-', '−');
const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const state = {
  mode: 'dir', cam: createCamera(), ctx: null,
  dir: { tail: [0, 0, 0], head: [1, 1, 1], family: null, pending: false },
  plane: { ints: [1, 1, 1], normal: true, family: true },
  family: { t: [1, 1, 1], dirs: false, structure: 'fcc' },
  read: { kind: 'plane', item: null, streak: 0, best: 0, total: 0, hit: 0, answered: false }
};

function background(ctx, title) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101e2d'); bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(151,184,205,.07)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui'; ctx.fillText(title, 18, 24);
}
// 方盒 [lo, hi]³ 的线框
function wireBox(ctx, P, lo, hi, color, width, dash = []) {
  const c = CUBE.map((q) => P(v(q[0] ? hi : lo, q[1] ? hi : lo, q[2] ? hi : lo)));
  EDGES.forEach(([a, b]) => line(ctx, c[a], c[b], color, width, dash));
}
// O 出发的三条棱就是三根坐标轴 a、b、c；k > 1 时把字母挪到盒子外面，免得压在角点的原子上
function axisLabels(ctx, P, k = 1) {
  [['a', v(1, 0, 0), 10, 12], ['b', v(0, 1, 0), -4, 16], ['c', v(0, 0, 1), -14, -4]].forEach(([name, p, dx, dy], i) => {
    const q = P(mul(p, k));
    label(ctx, q, name, AX[i], dx, dy, 'italic 13px Georgia, serif');
  });
  label(ctx, P(v()), 'O', '#eaf2f8', -14, 13, '12px Georgia, serif');
}

// ---------- 01 晶向 ----------
const dirView = () => ({ center: v(1, 1, 1), cx: W / 2, cy: H / 2 + 18, scale: 128 });
function drawDir(ctx) {
  background(ctx, '晶向 · 在格子里点两个格点：第一个是起点，第二个是终点');
  const d = state.dir, view = dirView(), P = (p) => state.cam.project(p, view);
  wireBox(ctx, P, 0, 2, 'rgba(148,174,194,.18)', 1, [5, 5]); // 2×2×2 的格子块只作背景
  wireBox(ctx, P, 0, 1, 'rgba(200,220,235,.5)', 1.2);
  const ends = [d.tail, d.head];
  for (let i = 0; i <= 2; i += 1) for (let j = 0; j <= 2; j += 1) for (let k = 0; k <= 2; k += 1) {
    const end = ends.some((t) => same(t, [i, j, k]));
    glowDot(ctx, P(v(i, j, k)), end ? 6.5 : 4, end ? '#ffca7a' : 'rgba(118,227,209,.6)', end ? 'rgba(255,202,122,.22)' : 'rgba(118,227,209,.07)');
  }
  axisLabels(ctx, P, 1.12);
  if (d.family) {
    // 等效晶向族：从晶胞中心出发，蓝色箭头
    const c = v(0.5, 0.5, 0.5), list = signedPermutations(d.family);
    list.forEach((t) => arrow(ctx, P(c), P(add(c, mul(v(...t), 0.5))), '#8cb7ff', 1.5));
    label(ctx, { x: 18, y: 62 }, '蓝色箭头 = ' + fmtIndex(d.family, '⟨', '⟩') + ' 的 ' + list.length + ' 个等效方向', '#8cb7ff', 0, 0, '11px system-ui');
  }
  if (!same(d.tail, d.head)) {
    const u = unit(v(d.head[0] - d.tail[0], d.head[1] - d.tail[1], d.head[2] - d.tail[2]));
    line(ctx, P(sub(v(...d.tail), mul(u, 2.4))), P(add(v(...d.head), mul(u, 2.4))), 'rgba(255,202,122,.22)', 1, [3, 6]); // 这条晶列
    arrow(ctx, P(v(...d.tail)), P(v(...d.head)), '#ffca7a', 2.8);
  }
  label(ctx, { x: 18, y: 44 }, same(d.tail, d.head) ? '已选起点，再点一个格点作终点' : '琥珀色箭头 = 你选的晶向', '#c4d3df', 0, 0, '12px system-ui');
}
function dirIndex() {
  const d = state.dir;
  return same(d.tail, d.head) ? null : directionIndex(v(...d.tail), v(...d.head));
}
function updateDirPanel() {
  const d = state.dir, idx = dirIndex();
  const raw = idx && [0, 1, 2].map((i) => d.head[i] - d.tail[i]);
  $('#dirRaw').textContent = raw ? `${raw[0]} : ${raw[1]} : ${raw[2]}`.replace(/-/g, '−') : '—';
  $('#dirIndex').textContent = idx ? fmtIndex(idx) : '待选';
  $('#dirIndex').classList.toggle('has-bar', !!idx && idx.some((x) => x < 0));
  $('#dirFamilyRead').innerHTML = d.family
    ? `${fmtIndex(d.family, '⟨', '⟩')} 有 <b style="color:var(--blue)">${signedPermutations(d.family).length}</b> 个等效方向——立方晶系的对称性让它们彼此等价。`
    : '在左侧选一个晶向族，看看立方晶体里哪些方向彼此等价。';
}

// ---------- 02 晶面 ----------
// 由三个截距算出的一切：指数、这是族里第几张面、画图用的盒子范围
function planeInfo() {
  const ints = state.plane.ints, hkl = millerFromIntercepts(...ints);
  const finite = ints.filter((x) => Number.isFinite(x));
  if (!hkl || !finite.length) return { hkl: null, ints };
  const at = ints.findIndex((x) => Number.isFinite(x));
  return { hkl, ints, n: Math.round(hkl[at] * ints[at]), lo: Math.min(0, ...finite), hi: Math.max(1, ...finite) };
}
function drawPlane(ctx) {
  const info = planeInfo();
  background(ctx, '晶面 · 调三个截距，看这张面怎样在盒子里转动');
  if (!info.hkl) { label(ctx, { x: 18, y: 44 }, '晶面平行于所有三根轴，定不出一张面', '#c4d3df', 0, 0, '12px system-ui'); return; }
  const [h, k, l] = info.hkl, mid = (info.hi + info.lo) / 2, span = info.hi - info.lo;
  const view = { center: v(mid, mid, mid), cx: W / 2, cy: H / 2 + 18, scale: Math.min(W, H) * 0.36 / (span * 0.74) };
  const P = (p) => state.cam.project(p, view);
  const big = info.lo < 0 || info.hi > 1;
  wireBox(ctx, P, 0, 1, 'rgba(200,220,235,.5)', big ? 1 : 1.3, big ? [4, 4] : []);
  if (big) wireBox(ctx, P, info.lo, info.hi, 'rgba(200,220,235,.45)', 1.2);
  axisLabels(ctx, P);
  // 同一族里互相平行的面：指数指的正是这一族
  if (state.plane.family) {
    const kin = [];
    for (let m = 1; m <= Math.ceil(span * Math.hypot(h, k, l)); m += 1) {
      if (m === info.n) continue;
      const poly = planeInBox(h, k, l, m, info.lo, info.hi);
      if (poly.length >= 3) kin.push(poly.map((q) => P(v(...q))));
    }
    kin.forEach((pts2) => polygon(ctx, pts2, kin.length <= 6
      ? { fill: 'rgba(118,227,209,.05)', stroke: 'rgba(118,227,209,.3)', width: 1, dash: [5, 6] }
      : { stroke: 'rgba(118,227,209,.24)', width: 1 }));
  }
  // 这张面
  const poly = planeInBox(h, k, l, info.n, info.lo, info.hi), pts = poly.map((q) => P(v(...q)));
  polygon(ctx, pts, { fill: 'rgba(255,202,122,.2)', stroke: '#ffca7a', width: 2 });
  // 三根轴上的截距
  info.ints.forEach((x, i) => {
    if (!Number.isFinite(x)) return;
    const q = [0, 0, 0]; q[i] = x;
    const p = P(v(...q));
    glowDot(ctx, p, 5, '#ffca7a', 'rgba(255,202,122,.22)');
    label(ctx, p, 'abc'[i] + ' 轴 ' + trim(x, 2) + 'a', '#ffe2b3', 9, 12, '10px system-ui');
  });
  // 法线：立方晶体里，法线的方向指数就是面指数
  if (state.plane.normal && pts.length >= 3) {
    const nrm = unit(v(h, k, l)), a = P(v(mid, mid, mid)), b = P(add(v(mid, mid, mid), mul(nrm, span * 0.6)));
    line(ctx, a, b, '#bf9cff', 1.8, [6, 4]);
    arrow(ctx, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b, '#bf9cff', 1.8);
    label(ctx, b, '法线 ' + fmtIndex(info.hkl), '#d7c5ff', 8, 10, '11px system-ui');
  }
  label(ctx, { x: 18, y: 44 }, `${fmtIndex(info.hkl, '(', ')')} 族里离原点第 ${info.n} 张面 · 面间距 d = ${trim(1 / Math.hypot(h, k, l), 3)} a`, '#c4d3df', 0, 0, '12px system-ui');
}
function updatePlanePanel() {
  const info = planeInfo(), ints = state.plane.ints;
  $('#planeResult').textContent = info.hkl ? fmtIndex(info.hkl, '(', ')') : '—';
  $('#planeResult').classList.toggle('has-bar', !!info.hkl && info.hkl.some((x) => x < 0));
  if (!info.hkl) { $('#planeSteps').innerHTML = '<p class="control-help">晶面平行于所有三根轴，定不出一张面。</p>'; return; }
  const inv = ints.map((x) => (Number.isFinite(x) ? 1 / x : 0));
  const at = inv.findIndex((x) => x), factor = at >= 0 ? info.hkl[at] / inv[at] : 1; // 通分乘的那个数
  const common = gcd(gcd(Math.abs(info.hkl[0]), Math.abs(info.hkl[1])), Math.abs(info.hkl[2]));
  const row = (i) => `<tr><td>${'abc'[i]} 轴</td><td>${Number.isFinite(ints[i]) ? trim(ints[i], 2) + ' a' : '∞'}</td><td>${inv[i] ? trim(inv[i], 3) : '0'}</td><td><b>${bar(info.hkl[i])}</b></td></tr>`;
  // 笔记的方法二：同族里离原点最近的那张面，截距取倒数直接是整数
  const near = interceptsFromMiller(...info.hkl).map((x) => (Number.isFinite(x) ? trim(x, 2) + 'a' : '∞')).join('、');
  $('#planeSteps').innerHTML = `
    <table class="mini-table"><thead><tr><th></th><th>截距</th><th>取倒数</th><th>× ${trim(factor, 2)}</th></tr></thead>
    <tbody>${[0, 1, 2].map(row).join('')}</tbody></table>
    <p class="control-help">${common > 1
      ? `通分得到 ${fmtIndex(info.hkl, '(', ')')}，到此为止、<strong>不约分</strong>：它和约分后的那族面平行，但面间距更小，是另一族面。`
      : '取倒数、通分成整数，就是密勒指数。注意这里不约分——约分会指向另一族面。'}</p>
    <p class="control-help">${info.n === 1
      ? '这张面离原点最近——笔记的方法二：它的截距取倒数，直接就是整数。'
      : `同族里离原点最近的那张面，截距是 ${near}（笔记的方法二）：取倒数直接得到 (h k l)。`}</p>
    <div class="fact-row"><span>面间距 d = a / √(h²+k²+l²)</span><strong>${trim(1 / Math.hypot(...info.hkl), 3)} a</strong></div>
    <div class="fact-row"><span>立方晶体中的法线方向</span><strong>${fmtIndex(info.hkl)}</strong></div>`;
}
function syncPlaneControls() {
  [0, 1, 2].forEach((i) => { $('#planeInt' + i).value = String(state.plane.ints[i]); });
  $('#planeNormal').checked = state.plane.normal;
  $('#planeFamily').checked = state.plane.family;
}

// ---------- 03 等效族 ----------
function drawFamily(ctx) {
  const t = state.family.t, raw = familyForm(t, 0.5), c = v(0.5, 0.5, 0.5);
  background(ctx, '等效族 · {hkl} 的每一张面到中心等距，合起来围成一个多面体');
  const poly = { V: raw.V.map((p) => add(p, c)), faces: raw.faces.map((f) => ({ ...f, center: add(f.center, c) })) };
  const rmax = Math.max(...raw.V.map((p) => norm(p)));
  const view = { center: c, cx: W / 2, cy: H / 2 + 18, scale: Math.min(W, H) * 0.42 / (rmax * 1.35) };
  const P = (p) => state.cam.project(p, view);
  wireBox(ctx, P, 0, 1, 'rgba(200,220,235,.38)', 1, [4, 4]);
  for (let i = 0; i <= 2; i += 1) for (let j = 0; j <= 2; j += 1) for (let k = 0; k <= 2; k += 1) glowDot(ctx, P(v(i, j, k)), 3, 'rgba(118,227,209,.4)', 'rgba(118,227,209,.04)');
  if (state.family.dirs) signedPermutations(t).forEach((d) => arrow(ctx, P(c), P(add(c, mul(v(...d), 0.5))), '#8cb7ff', 1.5));
  polyhedron(ctx, poly, state.cam, view, () => ({ fill: 'rgba(255,202,122,.2)', stroke: '#ffca7a', width: 1.5 }));
  poly.faces.filter((f) => state.cam.facing(f.normal) > 0).forEach((f) => label(ctx, P(f.center), fmtIndex(f.hkl, '(', ')'), '#ffe2b3', -18, 4, '10px system-ui'));
  label(ctx, { x: 18, y: 44 }, `${fmtIndex(t, '{', '}')}：${planeOrientations(t).length} 个取向，共 ${poly.faces.length} 张面`, '#c4d3df', 0, 0, '12px system-ui');
}
function updateFamilyPanel() {
  const t = state.family.t, poly = familyForm(t, 0.5), ori = planeOrientations(t).length, all = poly.faces.length;
  const name = FORM_NAMES[t.join(',')];
  $('#familyShape').textContent = name || `${all} 张面`;
  $('#familyCounts').innerHTML = `
    <div class="fact-row"><span>等效面数（笔记的数法）</span><strong>${ori}</strong></div>
    <div class="fact-row"><span>围成多面体的面数（含对面）</span><strong>${all}</strong></div>
    <div class="fact-row"><span>等效晶向 ${fmtIndex(t, '⟨', '⟩')} 的方向数</span><strong>${signedPermutations(t).length}</strong></div>
    <div class="fact-row"><span>顶点 / 棱 / 面</span><strong>${poly.V.length} / ${poly.E.length} / ${poly.faces.length}</strong></div>`;
  $('#familyRead').textContent = `笔记写「${fmtIndex(t, '{', '}')} ${ori} 个等效应面」：对面那张和它平行，算同一个取向，所以是 ${ori}；把对面也算上，${all} 张面围成${name ? '一个' + name : '一个闭合的多面体'}。`;
}

// ---------- 04 面密度 ----------
// 晶胞里的原子：角点加上基元，坐标都落在 [0,1]³ 内
function cellAtoms(type) {
  const out = [];
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) {
    crystals[type].basis.forEach((b) => {
      const p = add(b, v(i, j, k));
      if ([p.x, p.y, p.z].every((x) => x >= -1e-9 && x <= 1 + 1e-9)) out.push(p);
    });
  }
  return out;
}
// "3 × ⅙ + 3 × ½"：按份额归并的数原子算式
const shareTerms = (atoms) => {
  const n = new Map();
  atoms.forEach((x) => n.set(x.share, (n.get(x.share) || 0) + 1));
  return [...n.entries()].sort((a, b) => a[0] - b[0]).map(([s, c]) => `${c} × ${fracText(s)}`).join(' + ');
};
function drawDensity(ctx) {
  const f = state.family, [h, k, l] = f.t, type = f.structure, info = planarPatch(type, h, k, l);
  background(ctx, `面密度 · ${STRUCT_NAMES[type]} 的 ${fmtIndex(f.t, '(', ')')} 面：晶胞被这族面切出的那块面上，有几个原子`);
  // 左：晶胞里的那块面（琥珀色）。可以拖动转一转
  const view = { center: v(0.5, 0.5, 0.5), cx: 228, cy: H / 2 + 22, scale: 240 };
  const P = (p) => state.cam.project(p, view);
  wireBox(ctx, P, 0, 1, 'rgba(200,220,235,.55)', 1.3);
  axisLabels(ctx, P, 1.1);
  polygon(ctx, info.tile3.map(P), { fill: 'rgba(255,202,122,.14)' });
  cellAtoms(type).forEach((p) => {
    const on = Math.abs(h * p.x + k * p.y + l * p.z - 1) < 1e-7; // 只有落在这张平面上的原子才算
    glowDot(ctx, P(p), on ? 6 : 3.5, on ? '#ffca7a' : 'rgba(118,227,209,.6)', on ? 'rgba(255,202,122,.22)' : 'rgba(118,227,209,.07)');
  });
  polygon(ctx, info.tile3.map(P), { stroke: '#ffca7a', width: 1.6 });
  label(ctx, { x: 18, y: 46 }, '左：晶胞被切出的那块面', '#c4d3df', 0, 0, '12px system-ui');
  // 右：把这块面摊平。周围青色虚线是同一平面里别的块——角上的原子被几块共用，就只算几分之一
  const rTile = Math.max(...info.tile.map((q) => Math.hypot(q[0], q[1])));
  const s = Math.min(165 / rTile, 250), cx = 664, cy = H / 2 + 22;
  const Q = (q) => ({ x: cx + q[0] * s, y: cy - q[1] * s });
  ctx.save(); ctx.beginPath(); ctx.rect(452, 60, 420, 432); ctx.clip();
  info.tiles.forEach((t) => { if (Math.hypot(t.mid[0], t.mid[1]) < 1.45) polygon(ctx, t.poly.map(Q), { stroke: 'rgba(118,227,209,.45)', width: 1, dash: [5, 6] }); });
  info.atoms.forEach((x) => { if (Math.hypot(x.q[0], x.q[1]) < 1.45) glowDot(ctx, Q(x.q), 3.5, 'rgba(118,227,209,.7)', 'rgba(118,227,209,.08)'); });
  ctx.restore();
  polygon(ctx, info.tile.map(Q), { fill: 'rgba(255,202,122,.16)', stroke: '#ffca7a', width: 2 });
  const mine = info.atoms.filter((x) => x.inTile);
  mine.forEach((x) => {
    const p = Q(x.q), d = Math.hypot(x.q[0], x.q[1]);
    const ux = d > 1e-6 ? x.q[0] / d : 0.7, uy = d > 1e-6 ? x.q[1] / d : 0.7; // 份额标在这块面的外侧
    glowDot(ctx, p, 6.5, '#ffca7a', 'rgba(255,202,122,.22)');
    label(ctx, { x: p.x + ux * 17, y: p.y - uy * 17 }, fracText(x.share), '#ffe2b3', -5, 4, '12px system-ui');
  });
  label(ctx, { x: 452, y: 46 }, '右：摊平了数——角上的原子被几块面共用', '#c4d3df', 0, 0, '12px system-ui');
  const pd = planarDensity(type, h, k, l);
  label(ctx, { x: 18, y: H - 14 }, info.consistent
    ? `${shareTerms(mine)} = ${trim(info.count, 3)} 个原子 · 面积 ${trim(info.area, 3)} a² · 面密度 ${trim(info.density, 3)} / a²`
    : `这族面切出的各块大小不一，「逐块数」在这里不适用 · 面密度 = ${pd.eligible} 个原子 × d ${trim(pd.d, 3)} a ÷ a³ = ${trim(pd.value, 3)} / a²`, '#c4d3df', 0, 0, '12px system-ui');
}
function updateDensityPanel() {
  const f = state.family, type = f.structure, cur = planarPatch(type, ...f.t), pd = planarDensity(type, ...f.t);
  const mine = cur.atoms.filter((x) => x.inTile);
  $('#densityCount').innerHTML = cur.consistent ? `
    <div class="fact-row"><span>这块面上的原子</span><strong>${shareTerms(mine)} = ${trim(cur.count, 3)}</strong></div>
    <div class="fact-row"><span>这块面的面积</span><strong>${trim(cur.area, 3)} a²</strong></div>` : `
    <div class="fact-row"><span>落在这族面上的原子</span><strong>${pd.eligible} 个</strong></div>
    <p class="control-help">这族面切出的各块大小不一，逐块数的办法不适用。面密度 = 落在这族面上的原子数 × d / a³。</p>`;
  $('#densityValue').textContent = trim(pd.value, 3);
  const rows = LOW_FAMILIES.map((t) => ({ t, pd: planarDensity(type, ...t), n: planarPatch(type, ...t) }));
  const max = Math.max(...rows.map((r) => r.pd.value));
  $('#familyDensity').innerHTML = `<table class="mini-table"><thead><tr><th>${STRUCT_SHORT[type]}</th><th>d</th><th>原子</th><th>面密度</th></tr></thead><tbody>
    ${rows.map(({ t, pd: p, n }) => `<tr class="${p.value === max ? 'best' : ''}${same(t, f.t) ? ' sel' : ''}"><td>${fmtIndex(t, '(', ')')}</td><td>${trim(p.d, 3)} a</td><td>${n.consistent ? trim(n.count, 3) : '—'}</td><td>${trim(p.value, 3)} / a²</td></tr>`).join('')}
  </tbody></table><p class="control-help">高亮的一行是 ${STRUCT_NAMES[type]} 里面密度最大的一族。换一种晶体，同一块面上的原子数会变，最密的那族面也跟着变。</p>`;
}

// ---------- 05 看图报数 ----------
function newReadItem(keepKind = true) {
  if (!keepKind) state.read.kind = state.read.kind === 'plane' ? 'dir' : 'plane';
  const r = state.read, pool = r.kind === 'plane' ? readablePlanes() : readableDirections();
  const key = (x) => (x.hkl || x).join(',');
  let item = pick(pool);
  if (pool.length > 1 && r.item && key(r.item) === key(item)) item = pick(pool);
  r.item = item; r.answered = false;
  $$('[data-idx]').forEach((inp) => { inp.value = ''; inp.classList.remove('correct', 'incorrect'); });
  $('#readFeedback').className = 'read-feedback'; $('#readFeedback').textContent = '';
  $('#readCheck').hidden = false; $('#readNext').hidden = true;
  $('#readPrompt').textContent = r.kind === 'plane' ? '琥珀色的是一张晶面。它的密勒指数 (h k l) 是什么？' : '琥珀色箭头是一个晶向。它的方向指数 [u v w] 是什么？';
  $$('#readKind [data-read-kind]').forEach((b) => { b.classList.toggle('active', b.dataset.readKind === r.kind); b.setAttribute('aria-pressed', String(b.dataset.readKind === r.kind)); });
}
function drawRead(ctx) {
  const r = state.read;
  background(ctx, r.kind === 'plane' ? '看图报数 · 晶面：先找三根轴上的截距，再取倒数通分' : '看图报数 · 晶向：从箭头尾巴走到箭头尖，数走了几格');
  const view = { center: v(0.5, 0.5, 0.5), cx: W / 2, cy: H / 2 + 18, scale: Math.min(W, H) * 0.46 / 1.05 };
  const P = (p) => state.cam.project(p, view);
  wireBox(ctx, P, 0, 1, 'rgba(200,220,235,.55)', 1.3);
  for (let i = 0; i <= 1; i += 1) for (let j = 0; j <= 1; j += 1) for (let k = 0; k <= 1; k += 1) glowDot(ctx, P(v(i, j, k)), 4, 'rgba(118,227,209,.55)', 'rgba(118,227,209,.06)');
  axisLabels(ctx, P, 1.1);
  if (!r.item) return;
  if (r.kind === 'plane') polygon(ctx, r.item.poly.map((q) => P(v(...q))), { fill: 'rgba(255,202,122,.24)', stroke: '#ffca7a', width: 2.2 });
  else {
    // 负方向的晶向从对面的角点出发，箭头才留在立方体内
    const [u, vv, w] = r.item, tail = [u < 0 ? 1 : 0, vv < 0 ? 1 : 0, w < 0 ? 1 : 0];
    arrow(ctx, P(v(...tail)), P(v(tail[0] + u, tail[1] + vv, tail[2] + w)), '#ffca7a', 3);
  }
}
function updateReadStat() {
  const r = state.read;
  $('#readStat').textContent = `本轮 ${r.hit} / ${r.total} 对 · 连对 ${r.streak} · 最佳连对 ${r.best}`;
}
function checkRead() {
  const r = state.read;
  if (!r.item || r.answered) return;
  const vals = $$('[data-idx]').map((inp) => Number(String(inp.value).trim().replace(/[−–]/g, '-')));
  if (vals.some((x) => !Number.isInteger(x))) { $('#readFeedback').className = 'read-feedback'; $('#readFeedback').textContent = '三个格子里都要填整数（负数直接填负号）。'; return; }
  const plane = r.kind === 'plane';
  // 晶面：(hkl) 与 (−h −k −l) 是平行面、同一族，按归一后的指数判；晶向：约成最小整数后比较
  const ok = plane ? same(canonical(vals), canonical(r.item.hkl)) : same(directionIndex(v(), v(...vals)), r.item);
  const answer = fmtIndex(ok ? vals : (plane ? r.item.hkl : r.item), plane ? '(' : '[', plane ? ')' : ']');
  r.answered = true; r.total += 1;
  if (ok) { r.hit += 1; r.streak += 1; r.best = Math.max(r.best, r.streak); } else r.streak = 0;
  addQuizRecord(plane ? 'miller-read-plane' : 'miller-read-dir', plane ? '密勒指数' : '晶向指数', ok);
  $('#readFeedback').className = 'read-feedback ' + (ok ? 'ok' : 'bad');
  $('#readFeedback').textContent = ok ? `对了，就是 ${answer}。` : `这张图是 ${answer}。${plane ? '先看面在三根轴上截在哪里（与轴平行记 ∞），取倒数后通分。' : '从箭头尾巴走到箭头尖，每个方向走了几格；朝负方向记负号。'}`;
  $$('[data-idx]').forEach((inp) => inp.classList.add(ok ? 'correct' : 'incorrect'));
  $('#readCheck').hidden = true; $('#readNext').hidden = false;
  updateReadStat();
  if (ok) setTimeout(() => { if (r.answered) { newReadItem(); draw(); } }, 1400); // 答对后稍等片刻自动进下一题
}

// ---------- 总调度 ----------
const MODES = { dir: drawDir, plane: drawPlane, family: drawFamily, density: drawDensity, read: drawRead };
const TITLES = {
  dir: ['晶向 · 从格点到格点', '先点起点，再点终点。晶向指数 = 位移约成的最小整数。'],
  plane: ['晶面 · 截距 → 倒数 → 通分', '三个截距一变，面跟着转，指数实时算给你看。'],
  family: ['等效族 · 一个指数，一整套面', '{hkl} 的每张面到中心等距，围出的多面体就是它的形状。'],
  density: ['面密度 · 这块面上有几个原子', '晶胞被这族面切出一块面：落在角上的原子被相邻的块共用，只算几分之一。'],
  read: ['看图报数 · 你来读指数', '每轮随机出一张面或一个方向，答对自动进下一题。']
};
const NOTES_OF = { dir: ['c1-11'], plane: ['c1-12'], family: ['c1-13'], density: ['c1-14'], read: ['c1-11', 'c1-12'] };
function draw() {
  if (state.ctx) MODES[state.mode](state.ctx);
}
let frameQueued = false;
function requestDraw() {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => { frameQueued = false; draw(); });
}
function updateModeUI() {
  const m = state.mode;
  $$('#millerView [data-miller-mode]').forEach((b) => { b.classList.toggle('active', b.dataset.millerMode === m); b.setAttribute('aria-pressed', String(b.dataset.millerMode === m)); });
  $$('#millerView [data-miller-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.millerPanel !== m));
  // 控件块可以同时服务几个模式（晶面族下拉在 03、04 里都有）
  $$('#millerView [data-miller-ctrl]').forEach((c) => c.classList.toggle('hidden', !c.dataset.millerCtrl.split(' ').includes(m)));
  $('#millerStageTitle').textContent = TITLES[m][0];
  $('#millerNote').textContent = TITLES[m][1];
  const info = planeInfo(), f = state.family;
  $('#millerOverlay').textContent = m === 'dir' ? (dirIndex() ? fmtIndex(dirIndex()) : '')
    : m === 'plane' ? (info.hkl ? fmtIndex(info.hkl, '(', ')') : '')
      : m === 'family' ? fmtIndex(f.t, '{', '}')
        : m === 'density' ? `${trim(planarDensity(f.structure, ...f.t).value, 3)} / a²` : '';
}
function apply(touch = false) {
  updateDirPanel(); updatePlanePanel(); updateFamilyPanel(); updateDensityPanel(); updateReadStat();
  updateModeUI();
  requestDraw();
  if (touch) labTouch(...NOTES_OF[state.mode]);
}
// 让镜头正对 (hkl) 面：旋转后法向指向观察者。再稍微偏一点，保留立体感
function facePlane(t) {
  const r = Math.hypot(t[0], t[2]);
  state.cam.yaw = (r > 1e-6 ? Math.atan2(t[0], t[2]) : 0) - 0.5;
  state.cam.pitch = Math.max(-1.15, Math.min(1.15, (r > 1e-6 ? Math.atan2(t[1], r) : Math.PI / 2) + 0.22));
}
export function setMillerMode(mode) {
  if (!MODES[mode]) return;
  const entering = state.mode !== mode;
  state.mode = mode;
  if (mode === 'read' && !state.read.item) newReadItem();
  if (mode === 'density' && entering) facePlane(state.family.t);
  apply();
}
export function refreshMillerLayout() {
  state.ctx = resizeCanvas($('#millerCanvas'), W, H);
  draw();
}

export function initMillerLab() {
  [0, 1, 2].forEach((i) => { $('#planeInt' + i).innerHTML = INTERCEPTS.map(([x, t]) => `<option value="${String(x)}">${t}</option>`).join(''); });
  newReadItem();
  syncPlaneControls();
  refreshMillerLayout();
  apply();
  // 晶向：点格点（没有拖动的点击）
  attachOrbit($('#millerCanvas'), state.cam, () => requestDraw(), (e) => {
    if (state.mode !== 'dir') return;
    const rect = e.currentTarget.getBoundingClientRect(), k = rect.width / W; // 画布按虚拟坐标等比缩放，先换回虚拟坐标
    const x = (e.clientX - rect.left) / k, y = (e.clientY - rect.top) / k;
    let best = null, bestD = 24;
    for (let i = 0; i <= 2; i += 1) for (let j = 0; j <= 2; j += 1) for (let m = 0; m <= 2; m += 1) {
      const p = state.cam.project(v(i, j, m), dirView()), d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = [i, j, m]; }
    }
    if (!best) return;
    const d = state.dir;
    if (d.pending && !same(d.tail, best)) { d.head = best; d.pending = false; } else { d.tail = best; d.head = best; d.pending = true; }
    apply(true);
  });
  // 在画布上拖动旋转也算动手：按当前模式记到对应的知识点（轻点不算）
  let dragFrom = null;
  $('#millerCanvas').addEventListener('pointerdown', (e) => { dragFrom = [e.clientX, e.clientY]; });
  $('#millerCanvas').addEventListener('pointerup', (e) => {
    if (dragFrom && Math.hypot(e.clientX - dragFrom[0], e.clientY - dragFrom[1]) >= 6) labTouch(...NOTES_OF[state.mode]);
    dragFrom = null;
  });
  $$('#millerView [data-miller-mode]').forEach((b) => b.addEventListener('click', () => setMillerMode(b.dataset.millerMode)));
  $$('#millerView [data-miller-goto]').forEach((b) => b.addEventListener('click', () => { setMillerMode(b.dataset.millerGoto); $('#millerCanvas').scrollIntoView({ block: 'nearest' }); }));
  $$('#millerView [data-miller-view]').forEach((b) => b.addEventListener('click', () => { state.cam.preset(b.dataset.millerView); requestDraw(); }));
  $('#millerZoomIn')?.addEventListener('click', () => { state.cam.zoomBy(1.1); requestDraw(); });
  $('#millerZoomOut')?.addEventListener('click', () => { state.cam.zoomBy(0.9); requestDraw(); });
  $('#resetMiller')?.addEventListener('click', () => {
    Object.assign(state.dir, { tail: [0, 0, 0], head: [1, 1, 1], family: null, pending: false });
    $('#dirFamily').value = '';
    state.plane.ints = [1, 1, 1]; Object.assign(state.plane, { normal: true, family: true });
    Object.assign(state.family, { t: [1, 1, 1], dirs: false, structure: 'fcc' }); $('#familySelect').value = '1,1,1'; $('#familyStructure').value = 'fcc';
    state.cam.preset(); state.cam.zoom = 1;
    syncPlaneControls(); newReadItem(); setMillerMode('dir');
  });
  // 晶向
  $('#dirClear')?.addEventListener('click', () => { Object.assign(state.dir, { tail: [0, 0, 0], head: [1, 1, 1], pending: false }); apply(true); });
  $('#dirFamily')?.addEventListener('change', (e) => { state.dir.family = e.target.value ? e.target.value.split(',').map(Number) : null; apply(true); });
  $$('#millerView [data-dir-preset]').forEach((b) => b.addEventListener('click', () => {
    const [tail, head] = b.dataset.dirPreset.split('|').map((s) => s.split(',').map(Number));
    Object.assign(state.dir, { tail, head, pending: false });
    apply(true);
  }));
  // 晶面
  [0, 1, 2].forEach((i) => $('#planeInt' + i)?.addEventListener('change', (e) => {
    state.plane.ints[i] = e.target.value === 'Infinity' ? Infinity : Number(e.target.value);
    apply(true);
  }));
  $('#planeNormal')?.addEventListener('change', (e) => { state.plane.normal = e.target.checked; requestDraw(); });
  $('#planeFamily')?.addEventListener('change', (e) => { state.plane.family = e.target.checked; requestDraw(); });
  $$('#millerView [data-plane-preset]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.planePreset === 'nearest') {
      // 笔记的方法二：跳到同族里离原点最近的那张面
      const cur = planeInfo();
      if (!cur.hkl) return;
      state.plane.ints = interceptsFromMiller(...cur.hkl);
    } else state.plane.ints = NOTE_PRESETS[b.dataset.planePreset].slice();
    syncPlaneControls(); apply(true);
  }));
  // 等效族与面密度
  $('#familySelect')?.addEventListener('change', (e) => {
    state.family.t = e.target.value.split(',').map(Number);
    if (state.mode === 'density') facePlane(state.family.t); // 换了一族面，镜头跟着转过去
    apply(true);
  });
  $('#familyDirs')?.addEventListener('change', (e) => { state.family.dirs = e.target.checked; requestDraw(); });
  $('#familyStructure')?.addEventListener('change', (e) => { state.family.structure = e.target.value; apply(true); });
  // 看图报数
  $$('#readKind [data-read-kind]').forEach((b) => b.addEventListener('click', () => { newReadItem(false); updateModeUI(); draw(); }));
  $('#readNext')?.addEventListener('click', () => { newReadItem(); draw(); });
  $('#readCheck')?.addEventListener('click', checkRead);
  $$('[data-idx]').forEach((inp) => inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); checkRead(); } }));

  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshMillerLayout(); });
  });
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goMiller(act) {
  if (act === 'miller-dir') { Object.assign(state.dir, { tail: [0, 0, 0], head: [2, 2, 2], pending: false }); setMillerMode('dir'); }
  else if (act === 'miller-family' || act === 'miller-family-110') {
    const d110 = act === 'miller-family-110';
    state.family.t = d110 ? [1, 1, 0] : [1, 1, 1]; $('#familySelect').value = state.family.t.join(',');
    state.family.dirs = d110; $('#familyDirs').checked = d110;
    setMillerMode('family');
  } else if (act === 'miller-density') {
    state.family.t = [1, 1, 1]; $('#familySelect').value = '1,1,1';
    state.family.structure = 'fcc'; $('#familyStructure').value = 'fcc';
    setMillerMode('density');
  } else {
    const ints = { 'miller-plane': [2, 2, Infinity], 'miller-plane-neg': [-2, -2, 2], 'miller-plane-220': [0.5, 0.5, Infinity] }[act] || [1, 1, 1];
    state.plane.ints = ints.slice();
    syncPlaneControls();
    setMillerMode('plane');
  }
  return 'millerCanvas';
}
