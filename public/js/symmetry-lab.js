// symmetry-lab.js —— 立方体对称操作收集（笔记第一章 p10）。
// 选一条轴、转一个角度：立方体转完能不能和原来完全重合？重合的就是对称操作，转动共 24 个；
// 再勾上中心反演，还有 24 个。判定、归类、清单全部由 bond-model.js 计算，这里只负责画和收集。
import { v, mul, unit } from './crystal-model.js?v=0.29.0';
import { resizeCanvas } from './canvas-util.js?v=0.29.0';
import { createCamera, attachOrbit, polygon, line, arrow, label, glowDot } from './draw3d.js?v=0.29.0';
import { rotationMatrix, cubeOp, cubeOpList, CUBE_AXES, CUBE_DECOYS, CUBE_CLASSES, axisLabel } from './bond-model.js?v=0.29.0';
import { labTouch } from './notes-map.js?v=0.29.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 760, H = 480, KEY = 'physics-sym-found-v1';
const PURPLE = '#bf9cff', CYAN = '#76e3d1';
const VERTEX = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]].map((p) => p.map((c) => c - 0.5));
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const FACES = [[0, 1, 2, 3, [0, 0, -1]], [4, 5, 6, 7, [0, 0, 1]], [0, 1, 5, 4, [0, -1, 0]], [3, 2, 6, 7, [0, 1, 0]], [0, 3, 7, 4, [-1, 0, 0]], [1, 2, 6, 5, [1, 0, 0]]]
  .map(([a, b, c, d, n]) => ({ idx: [a, b, c, d], n: v(...n), center: mul(v(VERTEX[a][0] + VERTEX[b][0] + VERTEX[c][0] + VERTEX[d][0], VERTEX[a][1] + VERTEX[b][1] + VERTEX[c][1] + VERTEX[d][1], VERTEX[a][2] + VERTEX[b][2] + VERTEX[c][2] + VERTEX[d][2]), 0.25) }));
const PROPER = cubeOpList(false), IMPROPER = cubeOpList(true), ALL_AXES = [...CUBE_AXES, ...CUBE_DECOYS];
// 笔记的四类（纯转动）；勾上反演后每一类对应的对称素
const CLASSES = {
  proper: CUBE_CLASSES.map((c) => ({ label: `${c.group}（${c.angles}）`, total: c.count, test: (o) => o.group === c.group })).reverse(),
  improper: [
    { label: '4̄ 轴（立方轴 + 反演）', total: 6, test: (o) => o.kind === 'C4' },
    { label: '2̄ 轴（= 镜面）', total: 9, test: (o) => o.kind === 'C2' || o.kind === "C2'" },
    { label: '3̄ 轴（体对角线 + 反演）', total: 8, test: (o) => o.kind === 'C3' },
    { label: '反演中心', total: 1, test: (o) => o.kind === 'E' }
  ]
};
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const state = { axis: [1, 1, 1], deg: 120, invert: false, anim: 1, ianim: 1, found: new Set(), isNew: false, flash: 0, last: null, cam: createCamera(), ctx: null };
try { JSON.parse(localStorage.getItem(KEY) || '[]').forEach((k) => state.found.add(k)); } catch { /* 隐私模式静默 */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...state.found])); } catch { /* 静默 */ } };
const sameAxis = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);

function currentOp() {
  const M = state.invert ? -1 : 1;
  return cubeOp(rotationMatrix(state.axis, state.deg).map((row) => row.map((x) => x * M)));
}
// 判定当前这一转是不是对称操作；是就收进图鉴
function evaluate() {
  const op = currentOp();
  state.isNew = op.ok && !state.found.has(op.key);
  if (state.isNew) { state.found.add(op.key); save(); state.flash = performance.now(); }
  state.last = op;
  updateUI();
}

function background(ctx) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101e2d'); bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(151,184,205,.07)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui'; ctx.fillText('对称操作 · 灰色虚线是原来的位置：转完能不能完全重合？', 18, 24);
}
function draw() {
  const ctx = state.ctx;
  if (!ctx) return;
  background(ctx);
  const mid = { x: W / 2, y: H / 2 + 8 }, view = { center: v(), cx: mid.x, cy: mid.y, scale: 205 * state.cam.zoom }, P = (p) => state.cam.project(p, view);
  // 转轴
  const n = unit(v(...state.axis));
  line(ctx, P(mul(n, -1.08)), P(mul(n, 1.08)), PURPLE, 1.6, [6, 5]);
  arrow(ctx, P(mul(n, 0.82)), P(mul(n, 1.08)), PURPLE, 1.8);
  label(ctx, P(mul(n, 1.16)), axisLabel(state.axis), '#d7c5ff', -14, -6, 'bold 13px system-ui');
  // 原位置：虚线幽灵 + 灰色编号
  const ghost = VERTEX.map((p) => P(v(...p)));
  EDGES.forEach(([a, b]) => line(ctx, ghost[a], ghost[b], 'rgba(200,220,235,.32)', 1, [4, 5]));
  ghost.forEach((p, i) => label(ctx, { x: mid.x + (p.x - mid.x) * 1.14, y: mid.y + (p.y - mid.y) * 1.14 }, String(i + 1), 'rgba(148,174,194,.6)', -4, 4, '11px system-ui'));
  // 转动（以及中心反演）之后的立方体：先转 θ，再让每个点按 (1 − 2t) 缩放——穿过中心落到对面
  const R = rotationMatrix(state.axis, state.deg * ease(state.anim)), s = state.invert ? 1 - 2 * ease(state.ianim) : 1;
  const T = (p) => mul(v(R[0][0] * p.x + R[0][1] * p.y + R[0][2] * p.z, R[1][0] * p.x + R[1][1] * p.y + R[1][2] * p.z, R[2][0] * p.x + R[2][1] * p.y + R[2][2] * p.z), s);
  const flash = state.flash && performance.now() - state.flash < 900;
  FACES.map((f) => {
    const c = T(f.center), nn = state.cam.rot(mul(v(R[0][0] * f.n.x + R[0][1] * f.n.y + R[0][2] * f.n.z, R[1][0] * f.n.x + R[1][1] * f.n.y + R[1][2] * f.n.z, R[2][0] * f.n.x + R[2][1] * f.n.y + R[2][2] * f.n.z), Math.sign(s) || 1));
    return { f, depth: state.cam.rot(c).z, facing: nn.z, shade: Math.max(0, Math.min(1, 0.5 + 0.5 * nn.z / (Math.hypot(nn.x, nn.y, nn.z) || 1))) };
  }).filter((x) => x.facing > 0).sort((a, b) => a.depth - b.depth)
    .forEach((x) => polygon(ctx, x.f.idx.map((i) => P(T(v(...VERTEX[i])))), { fill: `hsla(170, 46%, ${21 + 27 * x.shade}%, .93)`, stroke: flash ? CYAN : 'rgba(234,242,248,.5)', width: flash ? 2.2 : 1 }));
  VERTEX.forEach((p, i) => { const q = P(T(v(...p))); label(ctx, { x: mid.x + (q.x - mid.x) * 1.14, y: mid.y + (q.y - mid.y) * 1.14 }, String(i + 1), '#eaf2f8', -4, 4, 'bold 12px system-ui'); });
  if (state.invert) { glowDot(ctx, mid, 4, '#eaf2f8', 'rgba(234,242,248,.3)'); label(ctx, { x: mid.x + 10, y: mid.y + 16 }, '中心', '#eaf2f8', 0, 0, '10px system-ui'); }
  label(ctx, { x: 18, y: H - 12 }, `绕 ${axisLabel(state.axis)} 转 ${state.deg}°${state.invert ? '，再做中心反演' : ''}：每个编号都要落回灰色编号的位置（编号可以换人）`, '#c4d3df', 0, 0, '12px system-ui');
}
// 动画：先转 0.9 秒；勾了反演再用 0.5 秒把每个点穿过中心送到对面
let animating = false;
function play() {
  const t0 = performance.now();
  state.anim = 0; state.ianim = 1;
  animating = true;
  const tick = (now) => {
    const t = (now - t0) / 900;
    if (t < 1) state.anim = t;
    else if (state.invert && (now - t0) < 1400) { state.anim = 1; state.ianim = (now - t0 - 900) / 500; }
    else { state.anim = 1; state.ianim = 1; animating = false; evaluate(); glow(); return; }
    draw();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// 新收集到的时候让棱边闪一下青色
function glow() {
  if (!state.flash) return;
  const tick = () => { if (state.flash && performance.now() - state.flash < 900) { draw(); requestAnimationFrame(tick); } else { state.flash = 0; draw(); } };
  requestAnimationFrame(tick);
}

function updateUI() {
  const inv = state.invert, list = inv ? IMPROPER : PROPER, has = (o) => state.found.has(o.key), got = list.filter(has).length;
  $$('#symAxes .axis-chip').forEach((b) => {
    const axis = b.dataset.symAxis.split(',').map(Number), a = CUBE_AXES.find((x) => sameAxis(x.axis, axis));
    b.classList.toggle('active', sameAxis(axis, state.axis));
    b.classList.toggle('done', !!a && list.filter((o) => o.axis === a.axis).every(has));
    b.setAttribute('aria-pressed', String(sameAxis(axis, state.axis)));
  });
  $('#symAngleOut').textContent = `${state.deg}°`;
  $('#symAngle').value = String(state.deg);
  $('#symInvert').checked = inv;
  $('#symFound').textContent = `${got} / ${list.length}`;
  $('#symOverlay').textContent = `已收集 ${state.found.size} / 48`;
  const op = state.last, verdict = $('#symVerdict');
  if (op) {
    verdict.className = 'model-status ' + (op.ok ? 'ok' : 'bad');
    verdict.textContent = op.ok
      ? `重合 ✓ ${inv ? op.sym + '：转动之后再做中心反演，立方体还是和原来一样' : op.group === '不动' ? '什么也不做，当然是对称操作' : op.sym + '：绕' + op.group + '转 ' + state.deg + '°'}。编号换了位置，立方体占的空间没变。${state.isNew ? '新收集到一个！' : ''}`
      : `不重合 ✗ 有顶点落空（偏差 ${op.miss.toFixed(2)}）：${axisLabel(state.axis)} 转 ${state.deg}° 不是对称操作。换一条轴或角度试试。`;
  }
  $('#symList').innerHTML = `
    <table class="mini-table"><tbody>${CLASSES[inv ? 'improper' : 'proper'].map((c) => `<tr><td>${c.label}</td><td>${list.filter((o) => c.test(o) && has(o)).length} / ${c.total}</td></tr>`).join('')}</tbody></table>
    <div class="sym-axes">${CUBE_AXES.map((a) => `<div class="sym-axis"><b>${axisLabel(a.axis)}</b>${list.filter((o) => o.axis === a.axis).sort((x, y) => x.deg - y.deg).map((o) => `<i class="sym-dot${has(o) ? ' on' : ''}" title="${o.deg}°"></i>`).join('')}</div>`).join('')}</div>
    <p class="control-help">${got === list.length
      ? (inv ? '48 个全收集齐了：立方体的全部对称操作。它们构成一个闭合的群（点群）。' : '24 个转动对称操作收集齐了：9 + 6 + 8 + 1。勾上「中心反演」，还有 24 个等着你。')
      : '实心圆点是这条轴上已经收集到的操作；几个圆点就是几个还没找全的角度。'}</p>`;
}

export function refreshSymmetryLayout() {
  state.ctx = resizeCanvas($('#symCanvas'), W, H);
  draw();
}
export function initSymmetryLab() {
  const canvas = $('#symCanvas');
  $('#symAxes').innerHTML = ALL_AXES.map((a, i) => `<button class="axis-chip${i >= CUBE_AXES.length ? ' decoy' : ''}" data-sym-axis="${a.axis.join(',')}" aria-pressed="false">${axisLabel(a.axis)}${i >= CUBE_AXES.length ? ' ?' : ''}</button>`).join('');
  refreshSymmetryLayout();
  evaluate();
  // 拖动旋转也算动手（轻点不算）；这两个监听要先于 attachOrbit 注册
  let orbitFrom = null;
  canvas.addEventListener('pointerdown', (e) => { orbitFrom = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => { if (orbitFrom && Math.hypot(e.clientX - orbitFrom[0], e.clientY - orbitFrom[1]) >= 6) labTouch('c1-18'); orbitFrom = null; });
  attachOrbit(canvas, state.cam, () => draw());
  $$('#symAxes .axis-chip').forEach((b) => b.addEventListener('click', () => {
    state.axis = b.dataset.symAxis.split(',').map(Number);
    labTouch('c1-18');
    play();
  }));
  $('#symAngle').addEventListener('input', (e) => { state.deg = Number(e.target.value); state.anim = 1; state.ianim = 1; animating = false; labTouch('c1-18'); evaluate(); draw(); });
  $('#symPlay').addEventListener('click', () => { labTouch('c1-18'); play(); });
  $('#symTry').addEventListener('click', () => {
    // 一半概率挑一个真的对称操作，一半随便试
    const real = Math.random() < 0.5, a = real ? pick(CUBE_AXES) : pick(ALL_AXES);
    state.axis = a.axis.slice(); state.deg = real ? pick(a.angles) : 15 * (1 + Math.floor(Math.random() * 23));
    labTouch('c1-18'); play();
  });
  $('#symInvert').addEventListener('change', (e) => { state.invert = e.target.checked; state.anim = 1; labTouch('c1-18'); play(); });
  $('#symZoomIn')?.addEventListener('click', () => { state.cam.zoomBy(1.1); draw(); });
  $('#symZoomOut')?.addEventListener('click', () => { state.cam.zoomBy(0.9); draw(); });
  // 清空收集：点两次才生效，防误触
  let armed = 0;
  $('#resetSym').addEventListener('click', (b) => {
    if (!armed) { armed = setTimeout(() => { armed = 0; b.currentTarget.textContent = '清空收集'; }, 3000); b.currentTarget.textContent = '再点一次确认清空'; return; }
    clearTimeout(armed); armed = 0; b.currentTarget.textContent = '清空收集';
    state.found.clear(); save(); state.invert = false; state.anim = 1; state.ianim = 1; state.last = null;
    evaluate(); draw();
  });
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshSymmetryLayout(); });
  });
}
// 「→ 去验证」动线：切到晶系页后把立方体调到题目说的那一转
export function goSymmetry(act) {
  const set = { 'systems-sym': [[1, 1, 1], 120, false], 'systems-sym-111': [[1, 1, 1], 120, false], 'systems-sym-100': [[1, 0, 0], 90, false], 'systems-sym-110': [[1, 1, 0], 180, false], 'systems-sym-inv': [[1, 0, 0], 90, true] }[act] || [[1, 1, 1], 120, false];
  [state.axis, state.deg, state.invert] = set;
  play();
  return 'symCanvas';
}
