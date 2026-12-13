// cell-lab.js —— 原胞手术台（笔记第一章 p3–5）。
// 实验一「换一组基矢」：同一块晶体换三根基矢，实时数盒子里的格点——晶胞与原胞的区别，数一遍就清楚。
// 实验二「把 WS 原胞切出来」：把邻居一个个请进来，看中垂面怎样一步步切出最小重复单元。
// 数值全部来自 solid-model.js（格点份额、体积、多面体的顶点/棱/面），这里只负责画。
import { v, add, sub, mul, norm, isLatticePoint } from './crystal-model.js?v=0.19.0';
import { resizeCanvas } from './canvas-util.js?v=0.19.0';
import { createCamera, attachOrbit, polyhedron, polygon, line, arrow, label, glowDot } from './draw3d.js?v=0.19.0';
import {
  CELL_CANDIDATES, fmtVector, cellReport, cellKey, parallelepiped,
  latticeShells, shells2D, wsCell, ws2D, latticeLabel2D
} from './solid-model.js?v=0.19.0';
import { labTouch } from './notes-map.js?v=0.19.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 880, H = 540, W2 = 520, H2 = 400;
const AXIS = ['#76e3d1', '#ffca7a', '#bf9cff'];
const SHARE = ['1', '½', '¼', '⅛'];
const BRAVAIS_NAMES = { sc: '简单立方 SC', bcc: '体心立方 BCC', fcc: '面心立方 FCC' };
const CELL_VOLUME = { sc: 1, bcc: 0.5, fcc: 0.25 };
// 每种格子预备的四组基矢：惯用晶胞 / 标准原胞 / 另一组原胞 / 一个坑
const PRESETS = {
  conventional: { sc: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], bcc: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], fcc: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] },
  primitive: { sc: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], bcc: [[-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5]], fcc: [[0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]] },
  alt: { sc: [[1, -1, 0], [0, 1, -1], [0, 0, 1]], bcc: [[1, 0, 0], [0, 1, 0], [0.5, 0.5, 0.5]], fcc: [[0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5]] },
  trap: { sc: [[1, 0, 0], [0, 1, 0], [0.5, 0.5, 0.5]], bcc: [[1, 1, 0], [1, 0, 1], [0, 0.5, 0.5]], fcc: [[1, 0, 0], [0, 1, 0], [0.5, 0.5, 0]] }
};
const SHAPE_NAMES = { '8/12/6': '立方体', '6/12/8': '八面体', '24/36/14': '截角八面体', '14/24/12': '菱形十二面体' };
const SHELL_FILL = ['rgba(118,227,209,.22)', 'rgba(255,202,122,.22)', 'rgba(191,156,255,.22)'];
const SHELL_EDGE = ['#9af4e5', '#ffd79a', '#d7c5ff'];
const LATTICE_2D_BASIS = { triangular: [v(1, 0, 0), v(0.5, Math.sqrt(3) / 2, 0)], square: [v(1, 0, 0), v(0, 1, 0)], rectangular: [v(2, 0, 0), v(0, 1, 0)] };
const FOUND_KEY = 'physics-space-cell-found-v1';
const trim = (x, digits) => (Number.isInteger(x) ? String(x) : x.toFixed(digits).replace(/0+$/, '').replace(/\.$/, ''));
const fmtCount = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(2));

const state = {
  bravais: 'bcc',
  vecs: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  cam: createCamera(),
  ctx: null, ctx2: null, ctx3: null,
  found: (() => { try { return JSON.parse(localStorage.getItem(FOUND_KEY) || '{}') || {}; } catch { return {}; } })(),
  ws: { lattice: 'triangular', shells2: 1, bravais: 'bcc', shells3: 1, cam: createCamera() }
};
let showToast = () => {};

function background(ctx, w, h, title) {
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#101e2d'); bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(151,184,205,.07)'; ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui'; ctx.fillText(title, 18, 24);
}
const cubeEdges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

// ---------- 实验一：换一组基矢 ----------
const report = () => cellReport(state.bravais, state.vecs.map((c) => v(...c)));
const candidatesOf = (bravais) => (CELL_CANDIDATES[bravais] || CELL_CANDIDATES.sc).map((c) => c.slice());

function drawSurgery() {
  const ctx = state.ctx;
  if (!ctx) return;
  const rep = report(), vecs = state.vecs.map((c) => v(...c)), poly = parallelepiped(vecs);
  background(ctx, W, H, '原胞手术台 · ' + BRAVAIS_NAMES[state.bravais] + ' · 给同一块晶体换三根基矢');
  const center = poly.V.reduce((s, p) => add(s, mul(p, 1 / 8)), v());
  const rmax = Math.max(...poly.V.map((p) => norm(sub(p, center))));
  const view = { center, cx: W / 2, cy: H / 2 + 16, scale: Math.min(W, H) * 0.45 / Math.max(0.95, rmax * 1.15) };
  const P = (p) => state.cam.project(p, view);
  const reach = rmax * 1.5 + 0.7;
  // 背景格点：在半整数网格上枚举，体心、面心格点才不会漏
  for (let i = -14; i <= 14; i += 1) for (let j = -14; j <= 14; j += 1) for (let k = -14; k <= 14; k += 1) {
    const p = v(i / 2, j / 2, k / 2);
    if (Math.abs(p.x - center.x) > reach || Math.abs(p.y - center.y) > reach || Math.abs(p.z - center.z) > reach) continue;
    if (!isLatticePoint(state.bravais, p) || rep.points.some((q) => norm(sub(q.p, p)) < 1e-6)) continue;
    glowDot(ctx, P(p), 3, 'rgba(118,227,209,.36)', 'rgba(118,227,209,.04)');
  }
  // 惯用晶胞线框（以原点为一个角点），只作参照
  const c = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((q) => P(v(...q)));
  cubeEdges.forEach(([a, b]) => line(ctx, c[a], c[b], 'rgba(148,174,194,.26)', 1, [4, 4]));
  // 盒子：原胞青色、多格点琥珀色、不合法红色
  const tone = rep.degenerate || !rep.allLattice ? 'bad' : rep.isPrimitive ? 'ok' : 'cell';
  const fill = { ok: 'rgba(118,227,209,.15)', cell: 'rgba(255,202,122,.13)', bad: 'rgba(255,140,145,.12)' }[tone];
  const edge = { ok: '#9af4e5', cell: '#ffca7a', bad: '#ff8c91' }[tone];
  polyhedron(ctx, poly, state.cam, view, () => ({ fill, stroke: edge, width: 1.4 }));
  // 三根基矢
  const o = P(v());
  ['a₁', 'a₂', 'a₃'].forEach((name, i) => { const b = P(vecs[i]); arrow(ctx, o, b, AXIS[i], 2.2); label(ctx, b, name, AXIS[i], 8, 10, '12px system-ui'); });
  label(ctx, o, 'O', '#eaf2f8', -14, 12);
  // 盒子里和盒面上的格点，标出各自算几个
  rep.points.forEach((q) => {
    const p = P(q.p);
    glowDot(ctx, p, 5.5, tone === 'ok' ? '#76e3d1' : tone === 'cell' ? '#ffca7a' : '#ff8c91');
    label(ctx, p, SHARE[q.share], '#eaf2f8', 9, 5, '12px system-ui');
  });
  label(ctx, { x: 18, y: 44 }, rep.degenerate ? '三根矢量共面，围不出体积'
    : `体积 ${trim(rep.volume, 3)} a³ · 盒子里共 ${fmtCount(rep.latticePoints)} 个格点`, '#c4d3df', 0, 0, '12px system-ui');
  $('#cellOverlay').textContent = rep.degenerate ? '体积 0' : `${fmtCount(rep.latticePoints)} 个格点 · ${trim(rep.volume, 3)} a³`;
}

function verdictOf(rep) {
  if (rep.degenerate) return { tone: 'bad', title: '围不出体积', text: '三根矢量落在同一个平面里，体积为 0。换一根不共面的试试。' };
  const bad = rep.isLatticeVector.map((ok, i) => (ok ? null : i + 1)).filter((x) => x);
  if (bad.length) return { tone: 'bad', title: '端点不在格点上', text: `第 ${bad.join('、')} 根矢量的终点不是格点。格矢必须从一个格点指向另一个格点，所以这个盒子不能当晶胞。` };
  if (rep.isPrimitive) return { tone: 'ok', title: '这是一个原胞', text: '恰好 1 个格点，体积等于原胞体积。满足这两条就是原胞——基矢的选择不唯一。' };
  if (Math.abs(rep.volume - 1) < 1e-7) {
    return { tone: 'cell', title: `含 ${fmtCount(rep.latticePoints)} 个格点：惯用晶胞`, text: state.bravais === 'sc'
      ? 'SC 没有体心和面心，立方体里本来就只有 1 个格点——这时晶胞就是原胞。'
      : '这个立方体照顾了对称性，但不是最小重复单元。换一组体积更小的基矢，才能缩成只含 1 个格点的原胞。' };
  }
  return Number.isInteger(rep.latticePoints)
    ? { tone: 'cell', title: `含 ${fmtCount(rep.latticePoints)} 个格点`, text: `体积是原胞的 ${trim(rep.ratio, 3)} 倍，所以有 ${fmtCount(rep.latticePoints)} 个格点。` }
    : { tone: 'cell', title: `体积是原胞的 ${trim(rep.ratio, 3)} 倍`, text: '体积不是原胞体积的整数倍，说明有矢量端点落在了格点之外。' };
}
function breakdown(rep) {
  const n = [0, 0, 0, 0];
  rep.points.forEach((q) => { n[q.share] += 1; });
  const terms = n.map((count, k) => (count ? `${count} × ${SHARE[k]}` : '')).filter(Boolean);
  return terms.length ? `${terms.join(' + ')} = ${fmtCount(rep.latticePoints)}` : '盒子里没有格点';
}
function comparisonTable(bravais) {
  const row = (name, vecs) => {
    const r = cellReport(bravais, vecs.map((c) => v(...c)));
    return `<tr><td>${name}</td><td>${trim(r.volume, 3)} a³</td><td>${fmtCount(r.latticePoints)}</td></tr>`;
  };
  return `<table class="mini-table"><thead><tr><th></th><th>体积</th><th>格点数</th></tr></thead>
    <tbody>${row('惯用晶胞', PRESETS.conventional[bravais])}${row('标准原胞', PRESETS.primitive[bravais])}</tbody></table>`;
}
function updateSurgeryPanel() {
  const rep = report(), vd = verdictOf(rep);
  const found = state.found[state.bravais] || {};
  $('#cellVerdict').className = 'verdict ' + vd.tone;
  $('#cellVerdict').innerHTML = `<b>${vd.title}</b><p>${vd.text}</p>`;
  $('#cellReadouts').innerHTML = `
    <div class="fact-row"><span>体积 |a₁·(a₂×a₃)|</span><strong>${trim(rep.volume, 3)} a³</strong></div>
    <div class="fact-row"><span>原胞体积</span><strong>${trim(rep.primitiveVolume, 3)} a³</strong></div>
    <div class="fact-row"><span>格点份额</span><strong>${breakdown(rep)}</strong></div>
    <div class="fact-row"><span>三根矢量都是格矢？</span><strong>${rep.allLattice ? '是' : '否'}</strong></div>`;
  $('#cellCompare').innerHTML = comparisonTable(state.bravais);
  $('#cellFound').innerHTML = Object.keys(found).length
    ? `<p class="control-help">在 ${BRAVAIS_NAMES[state.bravais]} 上你已经找到 <b style="color:var(--cyan)">${Object.keys(found).length}</b> 种不同的原胞：</p>
       <div class="chip-row">${Object.values(found).map((t) => `<span class="chip">${t}</span>`).join('')}</div>`
    : '<p class="control-help">每换一组基矢，只要判定为原胞，就会收进这里的原胞收藏。试试「另一组原胞」，或者自己配一组。</p>';
  $('#cellNote').textContent = '点数读数：面上的格点算 ½，棱上算 ¼，角点算 ⅛——相邻的盒子共用它们。青色 = 原胞，琥珀色 = 含多个格点，红色 = 不合法。';
}
// 判定为原胞的基矢收进「原胞收藏」；返回是否是新收进来的
function recordFound() {
  const bag = state.found[state.bravais] || (state.found[state.bravais] = {});
  const key = cellKey(state.vecs);
  if (Object.hasOwn(bag, key)) return false;
  bag[key] = state.vecs.map(fmtVector).join('　');
  try { localStorage.setItem(FOUND_KEY, JSON.stringify(state.found)); } catch { /* 隐私模式静默 */ }
  return true;
}
function syncPickers() {
  [0, 1, 2].forEach((i) => {
    const sel = $('#cellVec' + i), cands = candidatesOf(state.bravais);
    const key = state.vecs[i].join(',');
    if (!cands.some((c) => c.join(',') === key)) cands.push(state.vecs[i]); // 当前这组不在候选表里也要能显示
    sel.innerHTML = cands.map((c) => `<option value="${c.join(',')}">${fmtVector(c)}</option>`).join('');
    sel.value = key;
  });
}
const setBravais = (bravais) => {
  state.bravais = bravais;
  state.vecs = PRESETS.conventional[bravais].map((c) => c.slice());
};
let frameQueued = false;
function requestDraw() {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => { frameQueued = false; drawSurgery(); });
}
function applySurgery({ celebrate = false } = {}) {
  syncPickers();
  if (report().isPrimitive && recordFound() && celebrate) {
    showToast(`又找到一种原胞！在 ${BRAVAIS_NAMES[state.bravais]} 上已经收集了 ${Object.keys(state.found[state.bravais]).length} 种`);
  }
  updateSurgeryPanel();
  requestDraw();
  labTouch('c1-07', 'c1-08', 'c1-09');
}

// ---------- 实验二：WS 原胞 ----------
function drawWS2D() {
  const ctx = state.ctx2;
  if (!ctx) return;
  const ws = state.ws, r = ws2D(ws.lattice, ws.shells2), shown = shells2D(ws.lattice).slice(0, ws.shells2);
  background(ctx, W2, H2, '先在平面上练手 · ' + latticeLabel2D(ws.lattice) + ' · 把邻居一个个请进来');
  const reach = (shown.length ? shown[shown.length - 1].distance : 1) * 1.25 + 0.6;
  const scale = Math.min(W2, H2) * 0.46 / reach, cx = W2 / 2, cy = H2 / 2 + 6;
  const P = (p) => ({ x: cx + p.x * scale, y: cy - p.y * scale });
  const [A1, A2] = LATTICE_2D_BASIS[ws.lattice];
  for (let i = -8; i <= 8; i += 1) for (let j = -8; j <= 8; j += 1) {
    const p = v(A1.x * i + A2.x * j, A1.y * i + A2.y * j, 0);
    if (Math.hypot(p.x, p.y) > reach * 1.05) continue;
    glowDot(ctx, P(p), 3, 'rgba(118,227,209,.34)', 'rgba(118,227,209,.04)');
  }
  shown.forEach((s, si) => s.vectors.forEach((R) => {
    const L = reach * 1.1, mid = mul(R, 0.5), dir = v(-R.y / norm(R), R.x / norm(R), 0);
    line(ctx, P(v()), P(R), AXIS[si] + 'b0', 1.4, [4, 3]); // 到邻居的连线
    line(ctx, P(sub(mid, mul(dir, L))), P(add(mid, mul(dir, L))), AXIS[si] + '66', 1, [6, 5]); // 中垂线
    glowDot(ctx, P(R), 4.5, AXIS[si], 'rgba(255,255,255,.05)');
  }));
  if (r.closed) polygon(ctx, r.pts.map(P), { fill: 'rgba(118,227,209,.15)', stroke: '#9af4e5', width: 2 });
  glowDot(ctx, P(v()), 5.5, '#eaf2f8', 'rgba(234,242,248,.16)');
  label(ctx, P(v()), 'O', '#eaf2f8', -16, 14);
  label(ctx, { x: 18, y: 44 }, r.closed ? `围成 ${r.pts.length} 边形 · 面积 ${trim(r.area, 3)} a²` : '中垂线还没围成一圈——再加一壳邻居', '#c4d3df', 0, 0, '12px system-ui');
}

function drawWS3D() {
  const ctx = state.ctx3;
  if (!ctx) return;
  const ws = state.ws, poly = wsCell(ws.bravais, ws.shells3), shells = latticeShells(ws.bravais).slice(0, ws.shells3);
  background(ctx, W2, H2, '回到三维 · ' + BRAVAIS_NAMES[ws.bravais] + ' · 中垂面切出的盒子');
  const reach = (shells.length ? shells[shells.length - 1].distance : 1) * 0.75 + 0.3;
  const view = { center: v(), cx: W2 / 2, cy: H2 / 2 + 8, scale: Math.min(W2, H2) * 0.46 / reach };
  const P = (p) => ws.cam.project(p, view);
  const span = reach * 1.05 + 0.55;
  for (let i = -10; i <= 10; i += 1) for (let j = -10; j <= 10; j += 1) for (let k = -10; k <= 10; k += 1) {
    const p = v(i / 2, j / 2, k / 2);
    if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > span || norm(p) < 1e-9 || !isLatticePoint(ws.bravais, p)) continue;
    glowDot(ctx, P(p), 3, 'rgba(118,227,209,.34)', 'rgba(118,227,209,.04)');
  }
  const o = P(v());
  shells.forEach((s, si) => s.vectors.forEach((R) => { line(ctx, o, P(R), SHELL_EDGE[si] + 'c0', 1.3, [4, 3]); glowDot(ctx, P(R), 4, SHELL_EDGE[si], 'rgba(255,255,255,.05)'); }));
  if (poly.V.length) polyhedron(ctx, poly, ws.cam, view, (f) => ({ fill: SHELL_FILL[(f.shell - 1) % 3], stroke: SHELL_EDGE[(f.shell - 1) % 3], width: 1.4 }));
  glowDot(ctx, o, 5.5, '#eaf2f8', 'rgba(234,242,248,.16)');
  label(ctx, o, 'O', '#eaf2f8', -16, 14);
}
function updateWSPanel() {
  const ws = state.ws, r = ws2D(ws.lattice, ws.shells2), shown = shells2D(ws.lattice).slice(0, ws.shells2);
  const count2 = shown.reduce((s, x) => s + x.vectors.length, 0);
  const [A1, A2] = LATTICE_2D_BASIS[ws.lattice];
  const cellArea = Math.abs(A1.x * A2.y - A1.y * A2.x);
  $('#ws2ShellsValue').textContent = `第 ${ws.shells2} 壳 · 共 ${count2} 个邻居`;
  $('#ws2Read').innerHTML = r.closed
    ? `<div class="fact-row"><span>围成</span><strong>${r.pts.length} 边形</strong></div>
       <div class="fact-row"><span>面积</span><strong>${trim(r.area, 3)} a²</strong></div>
       <div class="fact-row"><span>最小重复单元</span><strong>${trim(cellArea, 3)} a² ${Math.abs(r.area - cellArea) < 1e-7 ? '✓ 相等' : ''}</strong></div>
       <p class="control-help">${Math.abs(r.area - cellArea) < 1e-7 ? '围拢之后面积正好等于一个格点该分到的面积，再请邻居也不会再变。' : '还有角没切到：继续请下一壳邻居。'}</p>`
    : `<p class="control-help">已请入 ${count2} 个邻居，${count2 < 3 ? '至少要三条中垂线才可能围拢' : '中垂线之间还留着开口'}。加一壳试试。</p>`;

  const poly = wsCell(ws.bravais, ws.shells3), shells = latticeShells(ws.bravais).slice(0, ws.shells3);
  const count3 = shells.reduce((s, x) => s + x.vectors.length, 0);
  const key = `${poly.V.length}/${poly.E.length}/${poly.faces.length}`;
  const cellVol = CELL_VOLUME[ws.bravais];
  const done = Math.abs(poly.volume - cellVol) < 1e-7;
  $('#ws3ShellsValue').textContent = `第 ${ws.shells3} 壳 · 共 ${count3} 个邻居`;
  $('#ws3Shape').textContent = SHAPE_NAMES[key] || (poly.V.length ? '多面体' : '还没围拢');
  $('#ws3Read').innerHTML = poly.V.length ? `
    <div class="fact-row"><span>顶点 V / 棱 E / 面 F</span><strong>${poly.V.length} / ${poly.E.length} / ${poly.faces.length}</strong></div>
    <div class="fact-row"><span>V − E + F</span><strong>${poly.V.length - poly.E.length + poly.faces.length}（凸多面体恒等于 2）</strong></div>
    <div class="fact-row"><span>体积</span><strong>${trim(poly.volume, 3)} a³</strong></div>
    <div class="fact-row"><span>原胞体积</span><strong>${cellVol} a³ ${done ? '✓ 相等' : '（还偏大）'}</strong></div>
    <p class="control-help">${done ? '盒子体积 = 原胞体积，里面只有 O 一个格点，这就是 WS 原胞。再请更远的邻居，形状也不再变。' : '只请到第 ' + ws.shells3 + ' 壳邻居，盒子比原胞大，多出来的角会被更远的邻居切掉。把滑块往右拉。'}</p>`
    : '<p class="control-help">至少请一个邻居。</p>';
}
let frameQueuedWS = false;
function requestDrawWS() {
  if (frameQueuedWS) return;
  frameQueuedWS = true;
  requestAnimationFrame(() => { frameQueuedWS = false; drawWS2D(); drawWS3D(); });
}
function applyWS() {
  updateWSPanel();
  requestDrawWS();
  labTouch('c1-10');
}

// 切入页面 / 窗口变化：隐藏期间量不到容器宽，此刻按真实宽度重排
export function refreshCellLayout() {
  state.ctx = resizeCanvas($('#cellCanvas'), W, H);
  state.ctx2 = resizeCanvas($('#ws2Canvas'), W2, H2);
  state.ctx3 = resizeCanvas($('#ws3Canvas'), W2, H2);
  drawSurgery(); drawWS2D(); drawWS3D();
}
function setView(cam, name) { cam.preset(name); }

export function initCellLab({ showToast: toast } = {}) {
  showToast = toast || (() => {});
  setBravais('bcc');
  syncPickers();
  refreshCellLayout();
  updateSurgeryPanel();
  updateWSPanel();

  $('#cellBravais')?.addEventListener('change', (e) => { setBravais(e.target.value); applySurgery(); });
  [0, 1, 2].forEach((i) => $('#cellVec' + i)?.addEventListener('change', (e) => {
    state.vecs[i] = e.target.value.split(',').map(Number);
    applySurgery({ celebrate: true });
  }));
  $$('#cellPresets [data-cell-preset]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.cellPreset;
    state.vecs = PRESETS[key][state.bravais].map((c) => c.slice());
    applySurgery({ celebrate: key === 'alt' });
  }));
  $('#resetCell')?.addEventListener('click', () => {
    setBravais('bcc'); $('#cellBravais').value = 'bcc'; setView(state.cam, 'oblique');
    applySurgery(); showToast('原胞手术台已重置');
  });
  $$('#cellView [data-cell-view]').forEach((b) => b.addEventListener('click', () => { setView(state.cam, b.dataset.cellView); requestDraw(); }));
  $('#cellZoomIn')?.addEventListener('click', () => { state.cam.zoomBy(1.1); requestDraw(); });
  $('#cellZoomOut')?.addEventListener('click', () => { state.cam.zoomBy(0.9); requestDraw(); });
  attachOrbit($('#cellCanvas'), state.cam, () => requestDraw());

  $('#ws2Lattice')?.addEventListener('change', (e) => { state.ws.lattice = e.target.value; state.ws.shells2 = 1; $('#ws2Shells').value = 1; applyWS(); });
  $('#ws2Shells')?.addEventListener('input', (e) => { state.ws.shells2 = Number(e.target.value); applyWS(); });
  $('#ws3Bravais')?.addEventListener('change', (e) => { state.ws.bravais = e.target.value; state.ws.shells3 = 1; $('#ws3Shells').value = 1; applyWS(); });
  $('#ws3Shells')?.addEventListener('input', (e) => { state.ws.shells3 = Number(e.target.value); applyWS(); });
  $$('#cellView [data-ws3-view]').forEach((b) => b.addEventListener('click', () => { setView(state.ws.cam, b.dataset.ws3View); requestDrawWS(); }));
  $('#ws3ZoomIn')?.addEventListener('click', () => { state.ws.cam.zoomBy(1.1); requestDrawWS(); });
  $('#ws3ZoomOut')?.addEventListener('click', () => { state.ws.cam.zoomBy(0.9); requestDrawWS(); });
  attachOrbit($('#ws3Canvas'), state.ws.cam, () => requestDrawWS());

  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshCellLayout(); });
  });
}

// 供「→ 去验证」动线：按动作把手术台或 WS 实验调到对应状态
export function goCell(act) {
  if (act === 'cell-fcc') { setBravais('fcc'); $('#cellBravais').value = 'fcc'; state.vecs = PRESETS.primitive.fcc.map((c) => c.slice()); applySurgery(); return 'cellCanvas'; }
  if (act === 'cell-primitive') { setBravais('bcc'); $('#cellBravais').value = 'bcc'; state.vecs = PRESETS.primitive.bcc.map((c) => c.slice()); applySurgery(); return 'cellCanvas'; }
  if (act === 'cell-surgery') { setBravais('bcc'); $('#cellBravais').value = 'bcc'; applySurgery(); return 'cellCanvas'; }
  if (act === 'cell-alt') { setBravais('bcc'); $('#cellBravais').value = 'bcc'; state.vecs = PRESETS.alt.bcc.map((c) => c.slice()); applySurgery(); return 'cellCanvas'; }
  if (act === 'cell-ws-fcc') { state.ws.bravais = 'fcc'; state.ws.shells3 = 1; $('#ws3Bravais').value = 'fcc'; $('#ws3Shells').value = 1; applyWS(); return 'ws3Canvas'; }
  if (act === 'cell-ws') { applyWS(); return 'ws3Canvas'; }
  applySurgery();
  return 'cellCanvas';
}
