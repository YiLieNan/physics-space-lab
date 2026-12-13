// thermal-lab.js —— 声子与热学性质训练场（笔记第三章 p22–23、p30–33）。
// 声子统计：一支格波就是一种声子，声子数按玻色–爱因斯坦分布涨落——抽样和公式放在一起比；
// 模式密度：把色散曲线上的 q 点投影到 ω 轴上，数一数每个频率间隔里挤着几个模式；
// 热容：爱因斯坦、德拜和真实的一维链，在对数坐标下比高低，再对一对真实材料的德拜温度；
// 倒逆过程：两个声子相撞，合起来的波矢超出第一布里渊区，要减去一个倒格矢；
// 热传导：声子气体在冷热不同的棒里对向流动；热膨胀：势阱不对称，温度越高平均位置偏得越多。
// 所有数值由 thermal-model.js 计算。
import { resizeCanvas } from './canvas-util.js?v=0.27.0';
import { line, arrow, glowDot } from './draw3d.js?v=0.27.0';
import { monoOmega, diatomicOmega } from './latt-model.js?v=0.27.0';
import {
  oscHeat, bose, chainFrequencies, phononGas, gMono, modeHistogram, gridFrequencies, fractionBelow,
  einsteinHeat, monoChainHeat, MATERIALS, ROOM_T, DEBYE_T3, debyeFraction,
  twoStream, conductivityT, siliconExample,
  EXP, EXP_GRID, morsePotential, parabolaPotential, meanXClassical, morseLevels, expansionLevels, thermalState, thermalDensity,
  EXPANSION_MATERIALS, strain
} from './thermal-model.js?v=0.27.0';
import { labTouch } from './notes-map.js?v=0.27.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 880, H = 520, PI = Math.PI, TAU = 2 * PI;
const CYAN = '#76e3d1', AMBER = '#ffca7a', BLUE = '#8cb7ff', RED = '#ff8c91', PURPLE = '#bf9cff', INK = '#c4d3df', WHITE = '#f4f7fa', DIM = '#8fa3b3';
const AX = 'rgba(151,184,205,.3)', TICK = 'rgba(151,184,205,.5)';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const trim = (x, d = 3) => (Number.isInteger(x) ? String(x) : x.toFixed(d).replace(/0+$/, '').replace(/\.$/, '')).replace('-', '−');
const signed = (x, d = 3) => (x < 0 ? '−' : '+') + trim(Math.abs(x), d);
const qPi = (q) => `${trim(q / PI, 2)} π/a`;
const mag = (x) => (x === 0 ? '0' : x < 0.001 ? '&lt; 0.001' : trim(x, 3));
const magC = (x) => (x === 0 ? '0' : x < 0.001 ? '< 0.001' : trim(x, 3));
const pct = (x, d = 1) => `${trim(100 * x, d)}%`;
const factRow = (k, v) => `<div class="fact-row"><span>${k}</span><strong>${v}</strong></div>`;
const KIND_NAME = { mono: '一维单原子链', di: '一维双原子链（M = 2m）', '3d': '三维简立方晶格' };
// 固定种子的伪随机数：抽样每次刷新都一样，方便对照
let seed = 20261212;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const state = {
  mode: 'stat', ctx: null, active: false, paused: false, t: 0,
  stat: { T: 1, q: 0.35 * PI, samples: [] },
  modes: { kind: 'mono', N: 24, w: 1.6 },
  heat: { ratio: 0.5, T: 0.3, mat: 'si' },
  umk: { q1: 0.9 * PI, q2: 0.9 * PI },
  cond: { l: 0.5, L: 1, on: { boundary: true, defect: true, umklapp: true }, parts: [] },
  exp: { T: 1.5, parabola: false, mat: 'al', dT: 100, hist: new Array(80).fill(0), sum: 0, count: 0 }
};

// ---------- 画图小工具 ----------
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
// 画布虚拟宽 880，在 1366 宽的笔记本上只显示到约 680px：说明文字 13px、读数 15px 才看得清
function txt(ctx, text, x, y, color = INK, size = 12, align = 'left', weight = 400) {
  const px = size <= 12 ? 13 : size === 13 ? 15 : size;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${px}px system-ui, "Microsoft YaHei", sans-serif`;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}
function curve(ctx, x0, x1, f, color, width = 2, dash = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  let pen = false;
  for (let x = x0; x <= x1 + 1e-6; x += 2) {
    const y = f(x);
    if (!Number.isFinite(y)) { pen = false; continue; }
    if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.restore();
}
function frame(ctx, box, color = AX) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.restore();
}
// 两套坐标：线性和对数。X/Y 把数据换成像素，inv 把横坐标的像素换回数据，inY 越界时给 NaN（曲线画到边就断）
function linBox(box, x0, x1, y0, y1) {
  return {
    X: (v) => box.x + ((v - x0) / (x1 - x0)) * box.w,
    Y: (v) => box.y + box.h - ((v - y0) / (y1 - y0)) * box.h,
    inv: (sx) => x0 + ((sx - box.x) / box.w) * (x1 - x0),
    inY: (v) => (v < y0 || v > y1 ? NaN : box.y + box.h - ((v - y0) / (y1 - y0)) * box.h)
  };
}
const lg = Math.log10;
function logBox(box, x0, x1, y0, y1) {
  return {
    X: (v) => box.x + ((lg(Math.max(v, x0)) - lg(x0)) / (lg(x1) - lg(x0))) * box.w,
    Y: (v) => box.y + box.h - ((lg(Math.max(v, y0)) - lg(y0)) / (lg(y1) - lg(y0))) * box.h,
    inv: (sx) => 10 ** (lg(x0) + ((sx - box.x) / box.w) * (lg(x1) - lg(x0))),
    inY: (v) => (v < y0 || v > y1 ? NaN : box.y + box.h - ((lg(v) - lg(y0)) / (lg(y1) - lg(y0))) * box.h)
  };
}
// 沿横轴逐点画一条曲线（越界的点不画）
function plot(ctx, box, B, f, color, width = 2, dash = []) {
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  let pen = false;
  for (let sx = box.x; sx <= box.x + box.w + 1e-6; sx += 2) {
    const y = B.inY(f(B.inv(sx)));
    if (!Number.isFinite(y)) { pen = false; continue; }
    if (!pen) { ctx.moveTo(sx, y); pen = true; } else ctx.lineTo(sx, y);
  }
  ctx.stroke(); ctx.restore();
}
function xTicks(ctx, box, B, list, fmt = (v) => String(v)) {
  list.forEach((v) => { line(ctx, { x: B.X(v), y: box.y + box.h }, { x: B.X(v), y: box.y + box.h + 5 }, TICK, 1); txt(ctx, fmt(v), B.X(v), box.y + box.h + 22, DIM, 12, 'center'); });
}
function yTicks(ctx, box, B, list, fmt = (v) => String(v)) {
  list.forEach((v) => { line(ctx, { x: box.x - 5, y: B.Y(v) }, { x: box.x, y: B.Y(v) }, TICK, 1); txt(ctx, fmt(v), box.x - 10, B.Y(v) + 4, DIM, 12, 'right'); });
}
function spring(ctx, a, b, color = 'rgba(196,211,223,.45)') {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a.x, a.y);
  for (let i = 1; i < 12; i += 1) { const s = i / 12, off = (i % 2 ? 1 : -1) * 4 * Math.sin(PI * s); ctx.lineTo(a.x + dx * s + nx * off, a.y + dy * s + ny * off); }
  ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
}
function marker(ctx, box, sx, color = 'rgba(244,247,250,.6)') {
  line(ctx, { x: sx, y: box.y }, { x: sx, y: box.y + box.h }, color, 1.2, [5, 4]);
}
const sup = (n) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
const pow10 = (n) => `10${sup(n)}`;
// 把一个数抬高成 1、1.5、2、3、5 开头的「整数」，当坐标轴的上限
function niceMax(v) {
  const e = Math.floor(lg(v)), b = v / 10 ** e;
  return (b <= 1 ? 1 : b <= 1.5 ? 1.5 : b <= 2 ? 2 : b <= 3 ? 3 : b <= 5 ? 5 : 10) * 10 ** e;
}
function tri(ctx, x, y, col) {
  ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 10); ctx.lineTo(x + 6, y + 10); ctx.closePath(); ctx.fill(); ctx.restore();
}
// 压在曲线、格线上面的短标签：先垫一块深色底，字才不会被线穿过去
function tag(ctx, text, x, y, color) {
  ctx.save(); ctx.font = '600 15px system-ui, "Microsoft YaHei", sans-serif';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(9,20,32,.9)'; ctx.fillRect(x - 5, y - 15, w + 10, 21);
  ctx.restore();
  txt(ctx, text, x, y, color, 13, 'left', 600);
}

// ---------- 声子统计 ----------
const STAT_T_BOX = { x: 500, y: 214, w: 348, h: 168 }, STAT_T_MAX = 3;
function drawSamples(k) {
  const S = state.stat, x = monoOmega(S.q) / S.T;
  for (let i = 0; i < k && S.samples.length < 600; i += 1) S.samples.push({ n: Math.floor(Math.log(1 - rnd()) / -x), rx: rnd(), ry: rnd() });
}
function drawStat(ctx) {
  const S = state.stat, T = S.T, q = S.q, om = monoOmega(q), x = om / T, nbar = bose(x), c = oscHeat(x), t = state.t * 1.4;
  const gas = phononGas(chainFrequencies(40, 'mono'), T);
  background(ctx, '声子统计 · 一支格波就是一种声子，声子数随温度涨落');
  // 上：链上的一个振动模式。振幅正比于 √(n̄ + ½)：温度越高声子越多，振得越厉害
  const x0 = 46, sp = 15.5, n = 26, y0 = 106, amp = 38 * Math.min(1, Math.sqrt((nbar + 0.5) / 6));
  const pts = Array.from({ length: n }, (_, j) => ({ x: x0 + sp * j, y: y0 - amp * Math.cos(q * j - om * t) }));
  line(ctx, { x: x0 - 20, y: y0 }, { x: x0 + sp * (n - 1) + 20, y: y0 }, 'rgba(151,184,205,.25)', 1, [4, 6]);
  for (let j = 0; j < n - 1; j += 1) spring(ctx, pts[j], pts[j + 1]);
  pts.forEach((p) => glowDot(ctx, p, 5.5, WHITE, 'rgba(244,247,250,.13)'));
  txt(ctx, `q = ${qPi(q)}　　ħω = ${trim(om, 2)}　　x = ħω/k_BT = ${trim(x, 2)}`, 46, 156, INK, 12);
  txt(ctx, `平均声子数 n̄ = ${magC(nbar)}`, 46, 178, CYAN, 13, 'left', 600);
  // 左下：声子数的分布。青色柱是公式，琥珀框是抽样数出来的
  const nMax = clamp(Math.ceil(5 / x) + 1, 8, 24), pb = { x: 70, y: 262, w: 340, h: 126 }, cw = pb.w / nMax, keep = Math.exp(-x);
  let cdf = 0;
  for (let k = 0; k < nMax; k += 1) cdf += (1 - keep) * keep ** k;
  const count = new Array(nMax).fill(0);
  let inRange = 0, sum = 0;
  S.samples.forEach((s) => { sum += s.n; if (s.n < nMax) { count[s.n] += 1; inRange += 1; } });
  txt(ctx, '这个模式里有 k 个声子的概率 P(k)：抽样和公式', 46, 208, INK, 12, 'left', 600);
  txt(ctx, 'P(k) = (1 − e⁻ˣ)·e⁻ᵏˣ', 46, 228, DIM, 12);
  const bottom = pb.y + pb.h;
  for (let k = 0; k < nMax; k += 1) {
    const px = pb.x + k * cw, hb = (((1 - keep) * keep ** k) / cdf) * pb.h;
    ctx.fillStyle = 'rgba(118,227,209,.24)'; ctx.fillRect(px + 3, bottom - hb, cw - 6, hb);
    if (inRange) {
      const hs = (count[k] / inRange) * pb.h;
      ctx.save(); ctx.strokeStyle = 'rgba(255,202,122,.9)'; ctx.lineWidth = 1.2; ctx.strokeRect(px + 6, bottom - hs, cw - 12, hs); ctx.restore();
      S.samples.forEach((s) => { if (s.n === k) glowDot(ctx, { x: px + 6 + s.rx * (cw - 12), y: bottom - s.ry * Math.max(hs, 6) }, 1.7, AMBER, 'rgba(255,202,122,.2)'); });
    }
    txt(ctx, String(k), px + cw / 2, bottom + 38, DIM, 12, 'center');
  }
  line(ctx, { x: pb.x, y: pb.y }, { x: pb.x, y: bottom }, AX, 1);
  line(ctx, { x: pb.x, y: bottom }, { x: pb.x + pb.w, y: bottom }, 'rgba(151,184,205,.4)', 1);
  tri(ctx, pb.x + (Math.min(nbar, nMax - 0.5) + 0.5) * cw, bottom + 1, CYAN);
  if (inRange) tri(ctx, pb.x + (Math.min(sum / S.samples.length, nMax - 0.5) + 0.5) * cw, bottom + 12, AMBER);
  txt(ctx, `声子数 k　　${S.samples.length ? `青▲ 公式的平均 ${magC(nbar)}　琥珀▲ 抽样的平均 ${trim(sum / S.samples.length, 3)}` : '点「抽 100 次」：每次抽样相当于数一遍这支格波里有几个声子'}`, 46, bottom + 60, S.samples.length ? INK : DIM, 12);
  txt(ctx, x > 4 ? 'x ≫ 1：几乎总是没有声子，这个模式被「冻结」了' : x < 0.5 ? 'x ≪ 1：分布摊得很宽，平均声子数 n̄ ≈ 1/x = k_BT/ħω' : '升高温度：分布整体向右挪，平均声子数变多', 46, bottom + 82, x > 4 || x < 0.5 ? AMBER : INK, 12);
  txt(ctx, '上面那条链的振幅 ∝ √(n̄ + ½)：声子越多，振得越厉害', 46, bottom + 104, DIM, 12);
  // 右：升温时平均声子数和这个模式的热容怎么变
  txt(ctx, '升温会怎样：平均声子数 n̄（青）和这个模式的热容 c（琥珀）', 500, 156, INK, 12, 'left', 600);
  txt(ctx, '高温 n̄ ≈ k_BT/ħω，c → 1　　低温 n̄ ≈ e⁻ˣ，c → 0', 500, 178, DIM, 12);
  const tb = STAT_T_BOX, B = linBox(tb, 0, STAT_T_MAX, 0, 4);
  frame(ctx, tb);
  xTicks(ctx, tb, B, [0, 1, 2, 3], (v) => `${v} ħω`);
  yTicks(ctx, tb, B, [0, 1, 2, 3, 4]);
  plot(ctx, tb, B, (T) => (T > 0 ? bose(om / T) : 0), CYAN, 2.6);
  plot(ctx, tb, { ...B, inY: (v) => (v < 0 || v > 1 ? NaN : tb.y + tb.h - v * tb.h) }, (T) => (T > 0 ? oscHeat(om / T) : 0), AMBER, 2, [7, 5]);
  marker(ctx, tb, B.X(T));
  glowDot(ctx, { x: B.X(T), y: B.inY(Math.min(nbar, 4)) }, 6.5, CYAN, 'rgba(118,227,209,.3)');
  glowDot(ctx, { x: B.X(T), y: tb.y + tb.h - c * tb.h }, 5.5, AMBER, 'rgba(255,202,122,.3)');
  txt(ctx, 'n̄', tb.x + 8, tb.y + 18, CYAN, 12, 'left', 600);
  txt(ctx, 'c', tb.x + tb.w - 8, tb.y + 18, AMBER, 12, 'right', 600);
  txt(ctx, '1', tb.x + tb.w - 6, tb.y + 36, AMBER, 12, 'right');
  txt(ctx, '0', tb.x + tb.w - 6, tb.y + tb.h - 6, AMBER, 12, 'right');
  txt(ctx, 'k_BT', tb.x + tb.w, tb.y + tb.h + 40, DIM, 12, 'right');
  // 整条链：每支格波各装各的声子，加起来
  txt(ctx, '整条链：40 支格波，每支按自己的频率装声子', 500, 432, INK, 12, 'left', 600);
  txt(ctx, `声子数 / 原子 = ${magC(gas.phonons / 40)}　　能量 / 原子 = ${trim(gas.energy / 40, 3)}`, 500, 454, CYAN, 12);
  txt(ctx, `热容 / 原子 = ${magC(gas.heat / 40)}（以 k_B 计，高温趋于 1）`, 500, 476, CYAN, 12);
  txt(ctx, `T → 0 时还剩零点能：每个原子 ${trim(2 / PI, 3)}（单位 ħ√(β/m)）`, 500, 498, DIM, 12);
}

// ---------- 模式密度 ----------
const MODES_DW = 0.1, MODES_L = { x: 64, y: 76, w: 392, h: 318 }, MODES_R = { x: 548, y: 76, w: 300, h: 318 };
let gridCache = null;
function grid3() {
  if (!gridCache) { const freqs = gridFrequencies(48, 3); gridCache = { freqs, hist: modeHistogram(freqs, 3.6, 36) }; }
  return gridCache;
}
const modesTop = (kind) => (kind === '3d' ? 3.6 : 2.25);
// (q, ω) 点：和 chainFrequencies 用的是同一组公式，这里把 q 也带上
function modePairs(kind, N) {
  const out = [];
  if (kind === 'mono') for (let l = -N / 2; l < N / 2; l += 1) { const q = (TAU * l) / N; out.push({ q, w: monoOmega(q) }); }
  else for (let l = -N / 2; l < N / 2; l += 1) { const q = (PI * l) / N; out.push({ q, w: diatomicOmega(q, 'acoustic', 1, 2) }, { q, w: diatomicOmega(q, 'optical', 1, 2) }); }
  return out;
}
function modesData() {
  const M = state.modes, three = M.kind === '3d', wTop = modesTop(M.kind), pairs = three ? null : modePairs(M.kind, M.N);
  const total = three ? grid3().freqs.length : pairs.length, hist = three ? grid3().hist : modeHistogram(pairs.map((p) => p.w), wTop, three ? 36 : 23);
  return { three, wTop, pairs, total, hist, bi: Math.min(hist.length - 1, Math.floor(M.w / MODES_DW)), below: three ? fractionBelow(grid3().freqs, M.w) : 0 };
}
// 等能线 ω(k) = level：在 kz = 0 的切面上把 k 网格逐格走一遍（marching squares）
function contour(ctx, f, level, X, Y, color, width = 2) {
  const n = 96, step = TAU / n, ks = Array.from({ length: n + 1 }, (_, i) => -PI + step * i), v = ks.map((ky) => ks.map((kx) => f(kx, ky) - level));
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    const a = v[j][i], b = v[j][i + 1], c = v[j + 1][i + 1], d = v[j + 1][i], p = [];          // 左上、右上、右下、左下
    if (a * b < 0) p.push([ks[i] + (step * a) / (a - b), ks[j]]);
    if (b * c < 0) p.push([ks[i + 1], ks[j] + (step * b) / (b - c)]);
    if (d * c < 0) p.push([ks[i] + (step * d) / (d - c), ks[j + 1]]);
    if (a * d < 0) p.push([ks[i], ks[j] + (step * a) / (a - d)]);
    for (let k = 0; k + 1 < p.length; k += 2) { ctx.moveTo(X(p[k][0]), Y(p[k][1])); ctx.lineTo(X(p[k + 1][0]), Y(p[k + 1][1])); }
  }
  ctx.stroke(); ctx.restore();
}
function drawModes(ctx) {
  const M = state.modes, kind = M.kind, { three, wTop, pairs, total, hist, bi, below } = modesData();
  background(ctx, three ? '模式密度 · 三维简立方晶格：每个频率间隔里挤着多少个模式' : '模式密度 · 把色散曲线上的 q 点投影到 ω 轴上数一数');
  const L = three ? { x: 105, y: 76, w: 318, h: 318 } : MODES_L, R = MODES_R, qMax = kind === 'di' ? PI / 2 : PI, by = L.y + L.h;
  const Y = (v) => L.y + L.h - (v / wTop) * L.h;
  // 当前频率窗口：一条横贯两张图的琥珀色带
  ctx.save(); ctx.fillStyle = 'rgba(255,202,122,.13)'; ctx.fillRect(L.x, Y(M.w + MODES_DW), R.x + R.w + 20 - L.x, Y(M.w) - Y(M.w + MODES_DW)); ctx.restore();
  line(ctx, { x: L.x, y: L.y }, { x: L.x, y: by }, AX, 1);
  line(ctx, { x: L.x, y: by }, { x: L.x + L.w, y: by }, 'rgba(151,184,205,.4)', 1);
  if (!three) {
    const Xq = (qq) => L.x + L.w / 2 + (qq / qMax) * (L.w / 2), inv = (sx) => ((sx - L.x - L.w / 2) / (L.w / 2)) * qMax;
    const branch = kind === 'mono' ? monoOmega : (qq) => diatomicOmega(qq, 'acoustic', 1, 2);
    curve(ctx, L.x, L.x + L.w, (sx) => Y(branch(inv(sx))), CYAN, 2.6);
    if (kind === 'di') curve(ctx, L.x, L.x + L.w, (sx) => Y(diatomicOmega(inv(sx), 'optical', 1, 2)), AMBER, 2.6);
    if (M.N <= 30) pairs.forEach((p) => line(ctx, { x: Xq(p.q), y: Y(p.w) }, { x: R.x, y: Y(p.w) }, 'rgba(151,184,205,.16)', 1, [2, 5]));
    pairs.forEach((p) => {
      const inBand = p.w >= M.w && p.w < M.w + MODES_DW, optical = kind === 'di' && p.w > 1.2;
      if (inBand) glowDot(ctx, { x: Xq(p.q), y: Y(p.w) }, 7.5, AMBER, 'rgba(255,202,122,.4)');
      glowDot(ctx, { x: Xq(p.q), y: Y(p.w) }, 4, inBand ? WHITE : optical ? AMBER : CYAN, optical ? 'rgba(255,202,122,.2)' : 'rgba(118,227,209,.2)');
    });
    txt(ctx, kind === 'di' ? '−π/2a' : '−π/a', L.x, by + 22, DIM, 12, 'center'); txt(ctx, kind === 'di' ? 'π/2a' : 'π/a', L.x + L.w, by + 22, DIM, 12, 'center');
    txt(ctx, kind === 'di' ? '每个 q 点：一支声学支（青）+ 一支光学支（琥珀）' : `单原子链：${M.N} 个分立的 q 点，每个点一支格波`, L.x + L.w / 2, by + 22, INK, 12, 'center');
    txt(ctx, 'q →', L.x + L.w, L.y - 12, DIM, 12, 'right');
  } else {
    const KX = (k) => L.x + L.w / 2 + (k / PI) * (L.w / 2), KY = (k) => L.y + L.h / 2 + (k / PI) * (L.h / 2);
    frame(ctx, L, 'rgba(151,184,205,.38)');
    for (let i = 1; i < 12; i += 1) for (let j = 1; j < 12; j += 1) glowDot(ctx, { x: KX(-PI + (TAU * i) / 12), y: KY(-PI + (TAU * j) / 12) }, 1.6, 'rgba(196,211,223,.55)', 'rgba(196,211,223,.06)');
    contour(ctx, (kx, ky) => 2 * Math.sqrt(Math.sin(kx / 2) ** 2 + Math.sin(ky / 2) ** 2), M.w, KX, KY, AMBER, 2.4);
    contour(ctx, (kx, ky) => 2 * Math.sqrt(Math.sin(kx / 2) ** 2 + Math.sin(ky / 2) ** 2), M.w + MODES_DW, KX, KY, 'rgba(255,202,122,.5)', 1.2);
    txt(ctx, `k 空间的一个切面（kz = 0），琥珀线围出 ω < ${trim(M.w, 2)} 的模式`, L.x + L.w / 2, by + 22, INK, 12, 'center');
    txt(ctx, 'kx →', L.x + L.w, L.y - 12, DIM, 12, 'right');
  }
  txt(ctx, 'ω', L.x - 10, L.y - 12, DIM, 12, 'right');
  for (const w of three ? [1, 2, 3] : [1, 2]) { line(ctx, { x: L.x - 5, y: Y(w) }, { x: L.x, y: Y(w) }, TICK, 1); txt(ctx, String(w), L.x - 10, Y(w) + 4, DIM, 12, 'right'); }
  // 右：直方图。横轴是「落在这一格里的模式占全部模式的比例」
  const frac = hist.map((v) => v / total), axisMax = niceMax(Math.max(...frac) * 1.12), XR = (v) => R.x + (v / axisMax) * R.w;
  line(ctx, { x: R.x, y: R.y }, { x: R.x, y: R.y + R.h }, AX, 1);
  line(ctx, { x: R.x, y: R.y + R.h }, { x: R.x + R.w + 20, y: R.y + R.h }, 'rgba(151,184,205,.4)', 1);
  hist.forEach((v, i) => {
    if (!v) return;
    const y1 = Y((i + 1) * MODES_DW), y0 = Y(i * MODES_DW);
    ctx.fillStyle = i === bi ? 'rgba(255,202,122,.85)' : 'rgba(118,227,209,.5)';
    ctx.fillRect(R.x, y1 + 0.5, Math.max(1.5, XR(frac[i]) - R.x), y0 - y1 - 1);
  });
  for (const w of three ? [1, 2, 3] : [1, 2]) txt(ctx, String(w), R.x - 10, Y(w) + 4, DIM, 12, 'right');
  txt(ctx, 'ω', R.x - 10, R.y - 12, DIM, 12, 'right');
  const half = axisMax / 2;
  line(ctx, { x: XR(half), y: R.y + R.h }, { x: XR(half), y: R.y + R.h + 5 }, TICK, 1); txt(ctx, trim(half, 2), XR(half), R.y + R.h + 22, DIM, 12, 'center');
  txt(ctx, trim(axisMax, 2), XR(axisMax), R.y + R.h + 22, DIM, 12, 'center');
  txt(ctx, 'g(ω)·dω / 全部模式数 →', R.x + R.w + 20, R.y + R.h + 44, DIM, 12, 'right');
  if (kind === 'mono') {                                   // 闭式结果：每个原子在 ω → ω + Δω 里的模式数
    ctx.save(); ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.beginPath();
    let pen = false;
    for (let w = 0; w < 1.999; w += 0.004) { const sx = XR(gMono(w, 1, 2) * MODES_DW); if (sx > R.x + R.w + 20) { pen = false; continue; } if (!pen) { ctx.moveTo(sx, Y(w)); pen = true; } else ctx.lineTo(sx, Y(w)); }
    ctx.stroke(); ctx.restore();
    txt(ctx, '白线：闭式结果', R.x + 12, R.y + 20, WHITE, 12);
  } else if (three) {
    ctx.save(); ctx.strokeStyle = WHITE; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]); ctx.beginPath();
    ctx.moveTo(XR(0), Y(0));
    for (let w = 0.05; w < wTop; w += 0.05) ctx.lineTo(XR((w ** 3) / (6 * PI * PI)), Y(w));
    ctx.stroke(); ctx.restore();
    txt(ctx, '白色虚线：低频极限 g(ω) ∝ ω²', R.x + R.w - 6, R.y + R.h - 22, WHITE, 12, 'right');   // 右下角是空的：不压住柱子
  }
  // 读数
  txt(ctx, `ω 从 ${trim(M.w, 2)} 到 ${trim(M.w + MODES_DW, 2)}：${hist[bi]} 个模式，共 ${total} 个模式 → g(ω)·dω 占 ${pct(frac[bi], 2)}`, L.x, 446, AMBER, 13, 'left', 600);
  if (three) txt(ctx, `频率低于 ${trim(M.w, 2)} 的模式占 ${pct(below, 2)}；低频时这个比例 ∝ ω³，连续介质的公式 ω³/(6π²) 给出 ${pct(M.w ** 3 / (6 * PI * PI), 2)}`, L.x, 470, INK, 12);
  else txt(ctx, kind === 'mono' ? `闭式结果 g(ω) = 2N/(π√(ωm² − ω²)) 在这里是 ${trim(gMono(Math.min(M.w + MODES_DW / 2, 1.9999), 1, 2), 3)}：越靠近 ωm = 2，挤在同一频率上的模式越多` : `声学支 0 ~ 1，光学支 √2 ~ √3；中间 1 ~ 1.414 这一段（频率隙）一个模式也没有`, L.x, 470, INK, 12);
  txt(ctx, three ? '等能面是一个球，半径 ∝ ω、体积 ∝ ω³——所以三维的模式密度 g(ω) ∝ ω²' : 'q 空间里 q 点的分布密度是 L/(2π)：dn = (L/2π)dq，g(ω) = dn/dω。色散曲线越平，挤在同一频率上的模式越多', L.x, 494, DIM, 12);
}

// ---------- 热容 ----------
const HEAT_BOX = { x: 84, y: 68, w: 456, h: 340 }, HEAT_ROWS = MATERIALS.map((m, i) => ({ m, y: 110 + i * 46 }));
function drawHeat(ctx) {
  const Hh = state.heat, r = Hh.ratio, t = Hh.T, mat = MATERIALS.find((m) => m.id === Hh.mat) || MATERIALS[0];
  const d = debyeFraction(t), e = einsteinHeat(t, r), c = monoChainHeat(2 * t), t3 = (DEBYE_T3 * t ** 3) / 3, room = ROOM_T / mat.theta;
  background(ctx, '热容 · 爱因斯坦模型、德拜模型，和一条真实的一维链');
  const box = HEAT_BOX, B = logBox(box, 0.01, 10, 0.001, 3);
  frame(ctx, box);
  xTicks(ctx, box, B, [0.01, 0.1, 1, 10], (v) => trim(v, 2));
  yTicks(ctx, box, B, [0.001, 0.01, 0.1, 1], (v) => (v < 0.01 ? pow10(-3) : v < 0.1 ? '0.01' : v < 1 ? '0.1' : '1'));
  txt(ctx, 'T / Θ_D', box.x + box.w, box.y + box.h + 40, DIM, 12, 'right');
  txt(ctx, '每个原子的热容（以 k_B 计）', box.x, box.y - 12, DIM, 12);
  plot(ctx, box, B, () => 1, 'rgba(244,247,250,.55)', 1.2, [6, 5]);                              // 杜隆–珀蒂
  plot(ctx, box, B, (tt) => (DEBYE_T3 * tt ** 3) / 3, 'rgba(118,227,209,.42)', 1.2, [3, 5]);   // T³ 律
  plot(ctx, box, B, (tt) => (2 * PI * tt) / 3, 'rgba(140,183,255,.42)', 1.2, [3, 5]);          // 一维：C ∝ T
  plot(ctx, box, B, (tt) => monoChainHeat(2 * tt), BLUE, 2.2);
  plot(ctx, box, B, (tt) => einsteinHeat(tt, r), AMBER, 2.2);
  plot(ctx, box, B, (tt) => debyeFraction(tt), CYAN, 2.8);
  txt(ctx, '杜隆–珀蒂 3Nk_B', box.x + box.w - 10, B.Y(1) - 9, WHITE, 12, 'right');
  txt(ctx, 'T³', box.x + 12, B.Y(0.0046) + 4, CYAN, 12);
  // 所选材料的室温位置，和当前温度
  line(ctx, { x: B.X(room), y: box.y }, { x: B.X(room), y: box.y + box.h }, 'rgba(255,202,122,.6)', 1.2, [2, 4]);
  txt(ctx, '室温', B.X(room), box.y + 20, AMBER, 12, 'center', 600);
  marker(ctx, box, B.X(t));
  [[d, CYAN], [e, AMBER], [c, BLUE]].forEach(([v, col]) => { if (v >= 0.001) glowDot(ctx, { x: B.X(t), y: B.inY(v) }, 6, col, 'rgba(255,255,255,.08)'); });
  txt(ctx, '青色 德拜模型　琥珀 爱因斯坦模型（Θ_E 可调）　蓝色 一维单原子链（逐个模式求和）', 84, 446, INK, 12);
  txt(ctx, '白色虚线 杜隆–珀蒂　青色点线 T³ 律　蓝色点线 ∝ T（一维）　琥珀点线 所选材料的室温', 84, 468, DIM, 12);
  txt(ctx, '同样是从 0 涨到 1，路径完全不同：低温下德拜 ∝ T³，一维链 ∝ T，爱因斯坦模型按指数掉得最快', 84, 490, DIM, 12);
  // 右：真实材料的德拜温度，以及室温下达到了杜隆–珀蒂值的几分之几
  txt(ctx, '室温下达到了杜隆–珀蒂值的几分之几？', 572, 68, INK, 12, 'left', 600);
  txt(ctx, '横条的长度是德拜模型算出来的，点一行换一种材料', 572, 88, DIM, 12);
  HEAT_ROWS.forEach(({ m, y }) => {
    const on = m.id === Hh.mat, f = debyeFraction(ROOM_T, m.theta);
    txt(ctx, m.name, 572, y + 4, on ? AMBER : INK, 12, 'left', on ? 600 : 400);
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(644, y - 8, 76, 10);
    ctx.fillStyle = on ? AMBER : CYAN; ctx.fillRect(644, y - 8, 76 * f, 10);
    txt(ctx, pct(f), 732, y + 4, on ? AMBER : DIM, 12);
    txt(ctx, `Θ_D = ${m.theta} K`, 862, y + 4, DIM, 12, 'right');
  });
  const yy = 110 + MATERIALS.length * 46 + 16;
  txt(ctx, `在 T = ${trim(t, 3)} Θ_D：`, 572, yy, INK, 12, 'left', 600);
  txt(ctx, `德拜 ${trim(d, 3)}　爱因斯坦 ${magC(e)}　一维链 ${magC(c)}`, 572, yy + 24, CYAN, 13, 'left', 600);
  txt(ctx, `T³ 律给出 ${magC(t3)}：只在低温段和德拜曲线重合`, 572, yy + 48, DIM, 12);
  txt(ctx, `${mat.name}：室温相当于 T/Θ_D = ${trim(room, 3)}`, 572, yy + 74, AMBER, 12);
  // 「怎么拖、怎么点」已经在画布下方的说明里，这里不再重复（会和左边的图例撞在一起）
}

// ---------- 倒逆过程 ----------
const UMK_BOX = { x: 60, y: 96, w: 790, h: 292 };
const umkOmega = (q) => 2 * Math.abs(Math.sin(q / 2)), umkVg = (q) => (q === 0 ? 1 : Math.sign(q) * Math.cos(q / 2));
function umkState() {
  const U = state.umk, q3 = U.q1 + U.q2, out = Math.abs(q3) > PI;
  return { q1: U.q1, q2: U.q2, q3, out, q3p: out ? q3 - Math.sign(q3) * TAU : q3 };
}
function drawUmk(ctx) {
  const { q1, q2, q3, out, q3p } = umkState(), v1 = umkVg(q1), v2 = umkVg(q2), v3 = umkVg(q3p);
  background(ctx, '倒逆过程 · 两个声子相撞：合起来的波矢还在第一布里渊区里吗？');
  txt(ctx, out ? '倒逆过程：q₁ + q₂ 落到了第一布里渊区外面，合成声子要减去一个倒格矢' : '正常过程：q₁ + q₂ 还在第一布里渊区里，合成声子的动量基本没变', 60, 66, out ? RED : CYAN, 14, 'left', 700);
  const box = UMK_BOX, qMax = 2 * PI, wTop = 2.5, base = box.y + box.h;
  const X = (q) => box.x + box.w / 2 + (q / qMax) * (box.w / 2), Y = (w) => base - (w / wTop) * box.h;
  ctx.save(); ctx.fillStyle = 'rgba(118,227,209,.06)'; ctx.fillRect(X(-PI), box.y, X(PI) - X(-PI), box.h); ctx.restore();
  frame(ctx, box);
  for (const q of [-PI, PI]) line(ctx, { x: X(q), y: box.y }, { x: X(q), y: base }, 'rgba(244,247,250,.45)', 1.2, [5, 5]);
  [[-2 * PI, '−2π/a'], [-PI, '−π/a'], [0, '0'], [PI, 'π/a'], [2 * PI, '2π/a']].forEach(([q, name]) => txt(ctx, name, X(q), base + 22, DIM, 12, 'center'));
  txt(ctx, '第一布里渊区', X(0), box.y + 22, CYAN, 12, 'center');
  txt(ctx, 'ω', box.x, box.y - 12, DIM, 12);
  curve(ctx, X(-qMax), X(qMax), (sx) => Y(umkOmega(((sx - box.x - box.w / 2) / (box.w / 2)) * qMax)), CYAN, 2.6);
  // 两个声子各自的动量 ħq₁、ħq₂（画在色散曲线下方）
  if (Math.abs(q1) > 0.02) arrow(ctx, { x: X(0), y: base - 30 }, { x: X(q1), y: base - 30 }, CYAN, 2.4);
  if (Math.abs(q2) > 0.02) arrow(ctx, { x: X(0), y: base - 12 }, { x: X(q2), y: base - 12 }, AMBER, 2.4);
  txt(ctx, 'ħq₁', X(0), base - 40, CYAN, 12, 'center', 600);
  txt(ctx, 'ħq₂', X(0) + (q2 < 0 ? 16 : -16), base + 2, AMBER, 12, q2 < 0 ? 'left' : 'right', 600);
  // 两个声子（可以拖动的把手）
  glowDot(ctx, { x: X(q1), y: Y(umkOmega(q1)) }, 8, CYAN, 'rgba(118,227,209,.35)');
  glowDot(ctx, { x: X(q2), y: Y(umkOmega(q2)) }, 8, AMBER, 'rgba(255,202,122,.35)');
  txt(ctx, '声子 1', X(q1), Y(umkOmega(q1)) - 16, CYAN, 12, 'center', 600);
  txt(ctx, '声子 2', X(q2), Y(umkOmega(q2)) + 28, AMBER, 12, 'center', 600);
  // 合成声子：落在区外时画一个空心圈，再用箭头拉回第一布里渊区
  const py = Y(umkOmega(q3p)), px = X(q3p), raw = X(q3);
  if (out) {
    ctx.save(); ctx.strokeStyle = PURPLE; ctx.lineWidth = 1.6; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(raw, py, 7, 0, TAU); ctx.stroke(); ctx.restore();
    arrow(ctx, { x: raw, y: py }, { x: px + Math.sign(raw - px) * 14, y: py }, PURPLE, 2.2);
    txt(ctx, `q₁ + q₂ = ${qPi(q3)}，超出布里渊区：减去 G = 2π/a`, (raw + px) / 2, py - 14, PURPLE, 12, 'center', 600);
  } else txt(ctx, `q₃ = q₁ + q₂ = ${qPi(q3)}`, px, py - 16, PURPLE, 12, 'center', 600);
  glowDot(ctx, { x: px, y: py }, 8, PURPLE, 'rgba(191,156,255,.35)');
  txt(ctx, out ? '合成声子 q₃′' : '合成声子 q₃', px, py + 28, PURPLE, 12, 'center', 600);
  // 群速度：箭头的方向就是声子带走热量的方向
  const vy = base + 54;
  [[X(q1), v1, CYAN], [X(q2), v2, AMBER], [px, v3, PURPLE]].forEach(([cx, v, col]) => { if (Math.abs(v) > 0.03) arrow(ctx, { x: cx - 46 * v, y: vy }, { x: cx + 46 * v, y: vy }, col, 2.4); });
  txt(ctx, '箭头是群速度 dω/dq：声子往哪边带热量', box.x, vy + 4, DIM, 12);
  const flipped = v1 + v2 !== 0 && Math.sign(v3) !== Math.sign(v1 + v2);
  txt(ctx, `群速度：v₁ = ${signed(v1, 2)}　v₂ = ${signed(v2, 2)}　v₃′ = ${signed(v3, 2)}　${flipped ? '热流的方向被拉回来了' : '热流方向没有反过来'}`, box.x, vy + 30, flipped ? RED : INK, 13, 'left', 600);
  txt(ctx, `能量：ħω₁ + ħω₂ = ${trim(umkOmega(q1) + umkOmega(q2), 2)}，合成声子 ħω₃ = ${trim(umkOmega(q3p), 2)} —— 这里只看动量；真实的三声子过程还要同时满足能量守恒`, box.x, vy + 54, DIM, 12);
}

// ---------- 热传导 ----------
const COND_BOX = { x: 84, y: 268, w: 456, h: 196 }, COND_TS = Array.from({ length: 110 }, (_, i) => 0.02 * 250 ** (i / 109));
const condCache = new Map();
function condCurve(on) {
  const key = `${!!on.boundary}${!!on.defect}${!!on.umklapp}`;
  if (!condCache.has(key)) condCache.set(key, COND_TS.map((t) => conductivityT(t, on)));
  return condCache.get(key);
}
// 在对数坐标上线性插值
function condAt(arr, t) {
  const f = (lg(t) - lg(0.02)) / lg(250) * 109, i = Math.floor(f);
  if (i < 0 || i >= 109) return arr[Math.max(0, Math.min(109, i))];
  const a = arr[i], b = arr[i + 1], g = f - i;
  return a <= 0 || b <= 0 ? Math.max(a, b) : 10 ** (lg(a) * (1 - g) + lg(b) * g);
}
function newPart(s, dir) {
  let x = 0;
  for (let i = 0; i < 80; i += 1) { x = rnd() * s.L; if (rnd() < (dir > 0 ? s.plus(x) : s.minus(x))) break; }
  return { dir, x, left: -s.l * Math.log(1 - rnd()), dy: (rnd() - 0.5) * 36 };
}
function resetParts() {
  const C = state.cond, s = twoStream(C.l, C.L);
  C.parts = Array.from({ length: 110 }, (_, i) => newPart(s, i % 2 ? -1 : 1));
}
function stepParts(dt) {
  const C = state.cond, s = twoStream(C.l, C.L), d = (150 / 760) * s.L * dt;       // 屏幕上每秒走 150 像素
  for (const p of C.parts) {
    p.x += p.dir * d; p.left -= d;
    if (p.left <= 0) Object.assign(p, newPart(s, rnd() < 0.5 ? 1 : -1));            // 撞了一下：就地重新出发
    else if (p.x < 0 || p.x > s.L) { p.x = clamp(p.x, 0, s.L); p.dir = p.x === 0 ? 1 : -1; }   // 飞出端口：被那一端重新发出
  }
}
function drawConduct(ctx) {
  const C = state.cond, s = twoStream(C.l, C.L), on = C.on, any = on.boundary || on.defect || on.umklapp, si = siliconExample();
  background(ctx, '热传导 · 声子气体在冷热不同的棒里对向流动');
  const rx0 = 70, rw = 760, ry = 170, RX = (x) => rx0 + (x / s.L) * rw, TY = (T) => 70 + (1 - T) * 58;
  txt(ctx, '温度 T(x)', rx0, 48, DIM, 12);
  line(ctx, { x: rx0, y: TY(1) }, { x: rx0 + rw, y: TY(1) }, 'rgba(255,202,122,.35)', 1, [4, 5]);
  line(ctx, { x: rx0, y: TY(0) }, { x: rx0 + rw, y: TY(0) }, 'rgba(140,183,255,.35)', 1, [4, 5]);
  line(ctx, { x: RX(0), y: TY(s.temp(0)) }, { x: RX(s.L), y: TY(s.temp(s.L)) }, WHITE, 2.4);
  line(ctx, { x: RX(0), y: TY(1) }, { x: RX(0), y: TY(s.temp(0)) }, AMBER, 2.6);       // 两端的温度跳跃
  line(ctx, { x: RX(s.L), y: TY(0) }, { x: RX(s.L), y: TY(s.temp(s.L)) }, BLUE, 2.6);
  txt(ctx, `热端一侧 ${trim(s.temp(0), 2)}`, RX(0) + 10, TY(s.temp(0)) + 18, AMBER, 12);
  txt(ctx, `冷端一侧 ${trim(s.temp(s.L), 2)}`, RX(s.L) - 10, TY(s.temp(s.L)) + 18, BLUE, 12, 'right');
  // 棒
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.beginPath();
  ctx.moveTo(rx0 + 8, ry - 27); ctx.lineTo(rx0 + rw - 8, ry - 27); ctx.quadraticCurveTo(rx0 + rw, ry - 27, rx0 + rw, ry - 19);
  ctx.lineTo(rx0 + rw, ry + 19); ctx.quadraticCurveTo(rx0 + rw, ry + 27, rx0 + rw - 8, ry + 27); ctx.lineTo(rx0 + 8, ry + 27);
  ctx.quadraticCurveTo(rx0, ry + 27, rx0, ry + 19); ctx.lineTo(rx0, ry - 19); ctx.quadraticCurveTo(rx0, ry - 27, rx0 + 8, ry - 27);
  ctx.closePath(); ctx.fill(); ctx.restore();
  C.parts.forEach((p) => glowDot(ctx, { x: RX(p.x), y: ry + p.dy }, 3.6, p.dir > 0 ? AMBER : BLUE, p.dir > 0 ? 'rgba(255,202,122,.2)' : 'rgba(140,183,255,.2)'));
  txt(ctx, '热端 T = 1', rx0, ry + 52, AMBER, 13, 'left', 600);
  txt(ctx, '琥珀点：从热端出发向右跑的声子　蓝色点：从冷端出发向左跑的声子', rx0 + rw / 2, ry + 52, INK, 12, 'center');
  txt(ctx, '冷端 T = 0', rx0 + rw, ry + 52, BLUE, 13, 'right', 600);
  // 左下：热导率随温度的变化（相对值）
  txt(ctx, '热导率 κ 随温度怎么变（弛豫时间模型，相对值）', COND_BOX.x, COND_BOX.y - 12, INK, 12, 'left', 600);
  const box = COND_BOX, B = logBox(box, 0.02, 5, 0.001, 1e4);
  frame(ctx, box);
  xTicks(ctx, box, B, [0.02, 0.1, 0.5, 2, 5], (v) => trim(v, 2));
  yTicks(ctx, box, B, [0.001, 0.1, 10, 1e4], (v) => (v === 0.001 ? pow10(-3) : v === 0.1 ? '0.1' : v === 10 ? '10' : pow10(4)));
  txt(ctx, 'T / Θ_D', box.x + box.w, box.y + box.h + 40, DIM, 12, 'right');
  plot(ctx, box, B, (tt) => (tt > 0.2 ? NaN : 0.00325 * (tt / 0.05) ** 3), 'rgba(244,247,250,.45)', 1.2, [3, 5]);   // 低温端 ∝ T³
  plot(ctx, box, B, (tt) => (tt < 0.6 ? NaN : 0.0181 / tt), 'rgba(244,247,250,.45)', 1.2, [3, 5]);               // 高温端 ∝ 1/T
  plot(ctx, box, B, (tt) => condAt(condCurve({ boundary: true }), tt), 'rgba(140,183,255,.6)', 1.2);             // 只开一种散射
  plot(ctx, box, B, (tt) => condAt(condCurve({ defect: true }), tt), 'rgba(191,156,255,.6)', 1.2);
  plot(ctx, box, B, (tt) => condAt(condCurve({ umklapp: true }), tt), 'rgba(255,140,145,.6)', 1.2);
  if (any) plot(ctx, box, B, (tt) => condAt(condCurve(on), tt), CYAN, 2.8);
  marker(ctx, box, B.X(0.3));
  txt(ctx, 'T³', box.x + 12, B.Y(0.0025) - 8, WHITE, 12);
  txt(ctx, '1/T', B.X(3.5), B.Y(0.014) - 8, WHITE, 12, 'center');
  // 右：拿一条真实的数据算一遍
  txt(ctx, '拿一条真实的数据算一算：硅（室温）', 572, 258, INK, 13, 'left', 600);
  txt(ctx, `C_v = ${sci(si.C)} J/(m³·K)　摩尔热容 ÷ 摩尔体积`, 572, 286, INK, 12);
  txt(ctx, `v̄ = ${Math.round(si.v)} m/s　由 Θ_D = 645 K 反推`, 572, 308, INK, 12);
  txt(ctx, `κ = ${si.kappa} W/(m·K)　实测`, 572, 330, INK, 12);
  txt(ctx, `l̄ = 3κ/(C_v v̄) = ${trim(si.l * 1e9, 1)} nm`, 572, 362, CYAN, 13, 'left', 600);
  txt(ctx, `大约 ${Math.round(si.atoms)} 个原子间距`, 572, 384, CYAN, 12);
  txt(ctx, '细线：只开一种散射　粗线：勾选的几种一起作用', 572, 420, DIM, 12);
  txt(ctx, any ? `T = 0.3 Θ_D 处 κ = ${trim(condAt(condCurve(on), 0.3), 3)}（竖线）` : '一种散射都没开：热导率是无穷大', 572, 442, any ? INK : RED, 12);
  txt(ctx, '低温看边界和缺陷，高温看声子间的碰撞', 572, 464, DIM, 12);
}
function sci(x, d = 2) {
  const e = Math.floor(lg(Math.abs(x)));
  return `${(x / 10 ** e).toFixed(d)}×10${sup(e)}`;
}

// ---------- 热膨胀 ----------
const EXP_TS = Array.from({ length: 61 }, (_, i) => i * 0.05), expCache = new Map(), expCdfCache = new Map();
const expWell = () => (state.exp.parabola ? 'parabola' : 'morse');
function expCurves(well) {
  if (!expCache.has(well)) expCache.set(well, EXP_TS.map((T) => thermalState(T, EXP, well)));
  return expCache.get(well);
}
function expCdfs(well) {
  if (!expCdfCache.has(well)) expCdfCache.set(well, expansionLevels(EXP, well).map((l) => { const c = new Float64Array(l.pdf.length); l.pdf.reduce((a, v, i) => { c[i] = a + v; return a + v; }, 0); return c; }));
  return expCdfCache.get(well);
}
function resetExpSamples() { Object.assign(state.exp, { hist: new Array(80).fill(0), sum: 0, count: 0 }); }
// 抽样：先按占据概率挑一个能级，再按这个能级的 |ψₙ|² 挑一个位置
function stepExpSamples(k) {
  const E = state.exp, well = expWell(), st = thermalState(E.T * EXP.hw, EXP, well), cdfs = expCdfs(well), g = EXP_GRID, dx = (g.x1 - g.x0) / g.bins;
  for (let i = 0; i < k && E.count < 1200; i += 1) {
    let u = rnd(), n = 0;
    while (n < st.probs.length - 1 && u > st.probs[n]) { u -= st.probs[n]; n += 1; }
    const c = cdfs[n], v = rnd() * c[c.length - 1];
    let lo = 0, hi = c.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (c[mid] < v) lo = mid + 1; else hi = mid; }
    const x = g.x0 + (lo + rnd()) * dx;
    E.hist[Math.min(79, Math.max(0, Math.floor(((x - g.x0) / (g.x1 - g.x0)) * 80)))] += 1;
    E.sum += x; E.count += 1;
  }
}
function drawExpand(ctx) {
  const E = state.exp, Tk = E.T, T = Tk * EXP.hw, well = expWell(), lv = expansionLevels(EXP, well), st = thermalState(T, EXP, well), curves = expCurves(well);
  const g = EXP_GRID, dxBin = (g.x1 - g.x0) / g.bins, span = g.x1 - g.x0, bw = span / 80;
  if (E.count < 1200) stepExpSamples(4);
  const den = thermalDensity(T, EXP, well), denMax = Math.max(...den);
  background(ctx, E.parabola ? '热膨胀 · 换成左右对称的抛物线：平均位置不动了' : '热膨胀 · 势阱不对称：温度越高，原子的平均位置偏得越多');
  const box = { x: 66, y: 52, w: 396, h: 368 }, eMax = 1.08;
  const X = (x) => box.x + ((x - g.x0) / span) * box.w, Y = (e) => box.y + box.h - (e / eMax) * box.h, toX = (sx) => g.x0 + ((sx - box.x) / box.w) * span;
  frame(ctx, box);
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  if (E.parabola) {
    curve(ctx, box.x, box.x + box.w, (sx) => Y(morsePotential(toX(sx))), CYAN, 1.6, [6, 5]);
    curve(ctx, box.x, box.x + box.w, (sx) => Y(parabolaPotential(toX(sx))), AMBER, 2.6);
  } else curve(ctx, box.x, box.x + box.w, (sx) => Y(morsePotential(toX(sx))), CYAN, 2.6);
  ctx.restore();
  line(ctx, { x: box.x, y: Y(1) }, { x: box.x + box.w, y: Y(1) }, 'rgba(151,184,205,.3)', 1, [4, 5]);
  txt(ctx, '离解限 D', box.x + box.w - 6, Y(1) - 7, DIM, 12, 'right');
  txt(ctx, '能量', box.x, box.y - 10, DIM, 12);
  txt(ctx, '位移 x →', box.x + box.w, box.y - 10, DIM, 12, 'right');
  // 能级，和每个能级上原子的「云」|ψₙ|²：云越亮，这个能级被占据的概率越大；白色亮点是这个能级上的平均位置
  const pMax = Math.max(...st.probs);
  lv.filter((l) => l.e <= eMax).forEach((l) => {
    const p = st.probs[l.n] / pMax, y = Y(l.e);
    if (p < 0.012) { line(ctx, { x: X(l.x1), y }, { x: X(l.x2), y }, 'rgba(196,211,223,.22)', 1); return; }
    ctx.save(); ctx.beginPath(); ctx.moveTo(X(g.x0), y);
    l.pdf.forEach((v, i) => ctx.lineTo(X(g.x0 + (i + 0.5) * dxBin), y - v * 6.5));
    ctx.lineTo(X(g.x1), y); ctx.closePath();
    ctx.fillStyle = `rgba(118,227,209,${(0.1 + 0.5 * p).toFixed(3)})`; ctx.fill();
    ctx.strokeStyle = `rgba(118,227,209,${(0.35 + 0.6 * p).toFixed(3)})`; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    glowDot(ctx, { x: X(l.x), y }, 3, WHITE, 'rgba(244,247,250,.3)');
  });
  line(ctx, { x: X(0), y: box.y }, { x: X(0), y: box.y + box.h }, 'rgba(244,247,250,.4)', 1, [4, 5]);
  txt(ctx, '平衡位置', X(0), box.y + box.h + 20, DIM, 12, 'center');
  if (st.meanX > 1e-4) {
    line(ctx, { x: X(st.meanX), y: box.y }, { x: X(st.meanX), y: box.y + box.h }, AMBER, 1.6);
    txt(ctx, '⟨x⟩', X(st.meanX) + 8, box.y + 18, AMBER, 12, 'left', 600);
    arrow(ctx, { x: X(0), y: box.y + box.h - 12 }, { x: X(st.meanX), y: box.y + box.h - 12 }, AMBER, 2);
    tag(ctx, `Δx = ${trim(st.meanX, 3)}`, X(st.meanX) + 8, box.y + box.h - 20, AMBER);
  } else tag(ctx, '平均位置停在平衡位置上，没有膨胀', box.x + 10, box.y + box.h - 20, CYAN);
  // 下：原子位置的概率密度。琥珀是抽样数出来的直方图，青线是各能级的 |ψₙ|² 按占据概率叠加
  const sb = { y: 468, h: 32 };
  txt(ctx, `原子位置的概率密度：青线是公式，琥珀是抽样（已抽 ${E.count} 次）`, box.x, sb.y - 8, INK, 12);
  line(ctx, { x: box.x, y: sb.y + sb.h }, { x: box.x + box.w, y: sb.y + sb.h }, 'rgba(151,184,205,.3)', 1);
  if (E.count) {
    E.hist.forEach((c, i) => { const hgt = Math.min(1, (c / E.count / bw) / denMax) * sb.h; ctx.fillStyle = 'rgba(255,202,122,.5)'; ctx.fillRect(box.x + i * bw, sb.y + sb.h - hgt, bw + 0.5, hgt); });
    line(ctx, { x: X(E.sum / E.count), y: sb.y + sb.h - 4 }, { x: X(E.sum / E.count), y: sb.y + sb.h + 4 }, AMBER, 2);
  }
  ctx.save(); ctx.strokeStyle = CYAN; ctx.lineWidth = 1.8; ctx.beginPath();
  den.forEach((v, i) => { const sx = X(g.x0 + (i + 0.5) * dxBin), sy = sb.y + sb.h - (v / denMax) * sb.h; if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); });
  ctx.stroke(); ctx.restore();
  line(ctx, { x: X(st.meanX), y: sb.y + sb.h - 7 }, { x: X(st.meanX), y: sb.y + sb.h + 7 }, CYAN, 2.4);
  // 右：两个量随温度的变化。横轴只画到滑块能调到的 1.5 ħω 为止
  const B1 = EXP_B1, b1 = linBox(B1, 0, 1.6, 0, 0.5), B2 = EXP_B2, b2 = linBox(B2, 0, 1.6, 0, 2);
  const at = (T, f) => { const i = Math.min(59, Math.floor(T / 0.05)), k = T / 0.05 - i; return f(curves[i]) * (1 - k) + f(curves[i + 1]) * k; };
  txt(ctx, '平均位置 ⟨x⟩ 随温度', B1.x, B1.y - 10, INK, 12, 'left', 600);
  frame(ctx, B1); xTicks(ctx, B1, b1, [0, 0.5, 1, 1.5]); yTicks(ctx, B1, b1, [0, 0.25, 0.5]);
  plot(ctx, B1, b1, (T) => at(T, (s) => s.meanX), CYAN, 2.6);
  marker(ctx, B1, b1.X(Tk));
  if (st.meanX <= 0.5) glowDot(ctx, { x: b1.X(Tk), y: b1.inY(st.meanX) }, 6, AMBER, 'rgba(255,202,122,.3)');
  txt(ctx, 'k_BT / ħω', B1.x + B1.w, B1.y + B1.h + 40, DIM, 12, 'right');
  txt(ctx, E.parabola ? '热容 C（白）与线膨胀系数 α（琥珀）：抛物线的 α 恒为 0' : '热容 C（白）与线膨胀系数 α（琥珀）随温度', B2.x, B2.y - 14, INK, 12, 'left', 600);
  frame(ctx, B2); xTicks(ctx, B2, b2, [0, 0.5, 1, 1.5]); yTicks(ctx, B2, b2, [0, 1, 2]);
  plot(ctx, B2, b2, (T) => at(T, (s) => s.C), WHITE, 2.4);
  plot(ctx, B2, b2, (T) => at(T, (s) => s.alpha), AMBER, 2.4);
  marker(ctx, B2, b2.X(Tk));
  txt(ctx, 'k_BT / ħω', B2.x + B2.w, B2.y + B2.h + 40, DIM, 12, 'right');
  txt(ctx, E.count ? `抽样平均 ${trim(E.sum / E.count, 3)}　公式 ${trim(st.meanX, 3)}　T → 0 时 C 和 α 一起趋于 0` : '', B2.x, B2.y + B2.h + 62, INK, 12);
}

// ---------- 右侧读数 ----------
function updateStatPanel() {
  const S = state.stat, om = monoOmega(S.q), x = om / S.T, nbar = bose(x), n = S.samples.length;
  $('#thStatT').value = String(S.T); $('#thStatTOut').textContent = `${trim(S.T, 2)} ħω`;
  $('#thStatQ').value = String(+(S.q / PI).toFixed(3)); $('#thStatQOut').textContent = qPi(S.q);
  $('#thStatFacts').innerHTML = [
    factRow('这支格波的频率 ħω', `${trim(om, 2)}（以 ħ√(β/m) 计）`),
    factRow('x = ħω/k_BT', trim(x, 2)),
    factRow('平均声子数 n̄ = 1/(eˣ − 1)', mag(nbar)),
    factRow('一个声子也没有的概率 P(0) = 1 − e⁻ˣ', mag(1 - Math.exp(-x))),
    factRow('这个模式的能量 ⟨ε⟩ = ħω(n̄ + ½)', trim(om * (nbar + 0.5), 3)),
    factRow('其中的零点能 ½ħω', trim(om * 0.5, 3)),
    factRow('高温极限 k_BT/ħω', mag(S.T / om)),
    factRow('低温极限 e⁻ˣ', mag(Math.exp(-x))),
    n ? factRow(`${n} 次抽样的平均声子数`, trim(S.samples.reduce((a, s) => a + s.n, 0) / n, 3)) : ''
  ].join('');
}
function updateModesPanel() {
  const M = state.modes, { three, wTop, total, hist, bi, below } = modesData(), dW = MODES_DW, wEl = $('#thModesW');
  $('#thModesKind').value = M.kind;
  wEl.max = String(wTop - dW); wEl.value = String(Math.min(M.w, wTop - dW));
  $('#thModesWOut').textContent = `${trim(M.w, 2)} → ${trim(M.w + dW, 2)}`;
  $('#thModesNGroup').classList.toggle('hidden', three);
  if (!three) { $('#thModesN').value = String(M.N); $('#thModesNOut').textContent = `${M.N} 个 q 点`; }
  const rows = [
    factRow('哪一种链', KIND_NAME[M.kind]),
    factRow('振动模总数', three ? `${total} 个（48 × 48 × 48 个 k 点）` : `${total} 个（${M.N} 个 q 点${M.kind === 'di' ? ' × 2 支' : ''}）`),
    factRow('当前频率窗口 ω → ω + dω', `${trim(M.w, 2)} → ${trim(M.w + dW, 2)}`),
    factRow('窗口里的模式数 = g(ω)·dω', `${hist[bi]} 个`),
    factRow('g(ω)（平均到每个原子 / 原胞）', mag(hist[bi] / total / dW))
  ];
  if (M.kind === 'mono') rows.push(factRow('闭式结果 2N/(π√(ωm² − ω²)) ÷ N', trim(gMono(Math.min(M.w + dW / 2, 1.9999), 1, 2), 3)), factRow('区边界 ωm = 2 处', 'g(ω) → ∞'));
  else if (M.kind === 'di') rows.push(factRow('声学支 / 光学支', '0 ~ 1　√2 ~ √3'), factRow('频率隙 1 ~ √2', '一个模式也没有'));
  else rows.push(factRow(`频率低于 ${trim(M.w, 2)} 的模式占比`, pct(below, 2)), factRow('连续介质的 ω³/(6π²)', pct(M.w ** 3 / (6 * PI * PI), 2)));
  $('#thModesFacts').innerHTML = rows.join('');
}
function updateHeatPanel() {
  const Hh = state.heat, r = Hh.ratio, t = Hh.T, mat = MATERIALS.find((m) => m.id === Hh.mat) || MATERIALS[0];
  $('#thHeatRatio').value = String(r); $('#thHeatRatioOut').textContent = `${trim(r, 2)} Θ_D`;
  $('#thHeatT').value = String(+lg(t).toFixed(3)); $('#thHeatTOut').textContent = `${trim(t, 3)} Θ_D`;
  $$('#thermalView [data-th-mat]').forEach((b) => b.classList.toggle('active', b.dataset.thMat === Hh.mat));
  $('#thHeatFacts').innerHTML = [
    factRow('温度 T / Θ_D', trim(t, 3)),
    factRow('德拜模型 C / 3Nk_B', mag(debyeFraction(t))),
    factRow('爱因斯坦模型 C / 3Nk_B', mag(einsteinHeat(t, r))),
    factRow('一维单原子链（逐个模式求和）', mag(monoChainHeat(2 * t))),
    factRow('T³ 律 (12π⁴/5)(T/Θ_D)³ ÷ 3', mag((DEBYE_T3 * t ** 3) / 3)),
    factRow(`${mat.name}：德拜温度`, `${mat.theta} K`),
    factRow('室温 295 K 时占杜隆–珀蒂的比例', pct(debyeFraction(ROOM_T, mat.theta)))
  ].join('');
}
function updateUmkPanel() {
  const { q1, q2, q3, out, q3p } = umkState(), v1 = umkVg(q1), v2 = umkVg(q2), v3 = umkVg(q3p);
  const flipped = v1 + v2 !== 0 && Math.sign(v3) !== Math.sign(v1 + v2);
  $('#thUmkQ1').value = String(+(q1 / PI).toFixed(3)); $('#thUmkQ1Out').textContent = qPi(q1);
  $('#thUmkQ2').value = String(+(q2 / PI).toFixed(3)); $('#thUmkQ2Out').textContent = qPi(q2);
  $('#thUmkFacts').innerHTML = [
    `<div class="verdict ${out ? 'bad' : 'ok'}"><b>${out ? '倒逆过程（U 过程）' : '正常过程（N 过程）'}</b><p>${out ? 'q₁ + q₂ 超出了第一布里渊区，要减去一个倒格矢 G = 2π/a 才落得回来' : 'q₁ + q₂ 还在第一布里渊区里，声子的动量基本不变'}</p></div>`,
    factRow('声子 1 的波矢 q₁', qPi(q1)), factRow('声子 2 的波矢 q₂', qPi(q2)), factRow('q₁ + q₂', qPi(q3)),
    factRow('合成声子的波矢', out ? `${qPi(q3p)}（= q₁ + q₂ − G）` : qPi(q3)),
    factRow('群速度 v₁、v₂', `${signed(v1, 2)}、${signed(v2, 2)}`),
    factRow('合成声子的群速度 v₃', signed(v3, 2)),
    factRow('热流方向', flipped ? '反过来了' : '没有反过来'),
    factRow('能量 ħω₁ + ħω₂　对　ħω₃', `${trim(umkOmega(q1) + umkOmega(q2), 2)}　对　${trim(umkOmega(q3p), 2)}`),
    '<p class="control-help">这里只看动量。真实的三声子过程还要同时满足能量守恒，上式一般并不相等。</p>'
  ].join('');
}
function updateCondPanel() {
  const C = state.cond, s = twoStream(C.l, C.L), on = C.on, any = on.boundary || on.defect || on.umklapp, si = siliconExample();
  const diff = C.l < C.L / 3, ball = C.l > 3 * C.L;
  $('#thCondL').value = String(+lg(C.l).toFixed(3)); $('#thCondLOut').textContent = trim(C.l, 3);
  $('#thCondLen').value = String(C.L); $('#thCondLenOut').textContent = trim(C.L, 2);
  for (const k of ['Boundary', 'Defect', 'Umklapp']) $('#thCond' + k).checked = !!on[k.toLowerCase()];
  $('#thCondFacts').innerHTML = [
    `<div class="verdict ${diff ? 'ok' : ball ? 'cell' : ''}"><b>${diff ? '扩散：碰撞频繁' : ball ? '弹道：一路飞到底' : '介于两者之间'}</b><p>${diff ? '声子走一小段就撞一次，温度沿棒线性下降：Fourier 定律 j = −κ dT/dx 成立' : ball ? '声子几乎不碰撞，从一端直接飞到另一端：热流只取决于两端的温度差，与棒的长短无关' : '一部分声子飞到了头，另一部分半路撞上'}</p></div>`,
    factRow('平均自由程 l', trim(C.l, 3)), factRow('棒长 L', trim(C.L, 2)), factRow('l / L', trim(C.l / C.L, 3)),
    factRow('热流密度 j', trim(s.j, 3)),
    factRow('按 Fourier 定律折合的 κ = jL/ΔT', trim(s.kappa, 3)),
    factRow('棒两端的温度', `${trim(s.temp(0), 3)} → ${trim(s.temp(s.L), 3)}`),
    factRow('T = 0.3 Θ_D 处的 κ（相对值）', any ? trim(condAt(condCurve(on), 0.3), 3) : '∞'),
    `<p class="control-help">硅（室温实测）：C_v = ${sci(si.C)} J/(m³·K)，v̄ = ${Math.round(si.v)} m/s，κ = ${si.kappa} W/(m·K)。由 κ = (1/3)C_v v̄ l̄ 反推 l̄ = ${trim(si.l * 1e9, 1)} nm，约 ${Math.round(si.atoms)} 个原子间距。</p>`
  ].join('');
}
function updateExpandPanel() {
  const E = state.exp, well = expWell(), st = thermalState(E.T * EXP.hw, EXP, well), m = EXPANSION_MATERIALS.find((x) => x.id === E.mat) || EXPANSION_MATERIALS[0];
  const occupied = st.probs.reduce((a, p, i) => (p > 0.01 ? i : a), 0), q0 = expansionLevels(EXP, 'morse')[0];
  $('#thExpT').value = String(E.T); $('#thExpTOut').textContent = `${trim(E.T, 2)} ħω`;
  $('#thExpParabola').checked = E.parabola;
  $('#thExpMat').value = E.mat;
  $('#thExpDT').value = String(E.dT); $('#thExpDTOut').textContent = `+${E.dT} K`;
  $('#thExpFacts').innerHTML = [
    factRow('温度 k_BT / ħω', trim(E.T, 2)),
    factRow('原子的平均位置 ⟨x⟩', `${signed(st.meanX, 3)}（以 1/α 为单位）`),
    factRow('热膨胀系数 α = d⟨x⟩/dT', mag(st.alpha)),
    factRow('热容 C = d⟨ε⟩/dT', mag(st.C)),
    factRow('占据概率超过 1% 的最高能级', `n = ${occupied}`),
    E.count ? factRow(`${E.count} 次抽样的平均位置`, trim(E.sum / E.count, 3)) : '',
    E.parabola
      ? '<p class="control-help">抛物线左右对称：不管能量多高，每个能级上的平均位置都在平衡位置，α = 0。简谐近似下没有热膨胀。</p>'
      : `<p class="control-help">两种算法互相对照：经典小球（能量为 ε₀ 时一个周期里的平均位置）给出基态 ${trim(meanXClassical(q0.e), 4)}，数值解薛定谔方程得到的波函数给出 ${trim(q0.x, 4)}——只差万分之一的量级。</p>`,
    factRow(`${m.name}的线膨胀系数（20 °C）`, `${m.alpha}×10⁻⁶ /K`),
    factRow(`升温 ${E.dT} K 的相对伸长 ΔL/L`, `${trim(strain(m.alpha, E.dT) * 100, 3)}%`),
    factRow('一根 1 m 长的这种材料', `伸长 ${trim(strain(m.alpha, E.dT) * 1000, 2)} mm`)
  ].join('');
}

// ---------- 总调度 ----------
const MODES = { stat: drawStat, modes: drawModes, heat: drawHeat, umklapp: drawUmk, conduct: drawConduct, expand: drawExpand };
const TITLES = {
  stat: ['声子统计 · 一支格波就是一种声子', '声子数不是固定的：每次去看，这支格波里的声子数都可能不同，但平均值由温度决定——n̄ = 1/(e^{ħω/k_BT} − 1)。抽几次样，和公式比一比。'],
  modes: ['模式密度 · 每个频率上挤着多少个模式', '把色散曲线上的 q 点横着投影到 ω 轴上。上下拖动琥珀色窗口：窗口里落进几个模式，g(ω)·dω 就是几。'],
  heat: ['热容 · 三个模型和一条真实的链', '同样是从 0 涨到杜隆–珀蒂值，路径完全不同。左右拖动温度线，看低温下谁掉得最快；点一种材料，看室温落在曲线的哪里。'],
  umklapp: ['倒逆过程 · 合波矢跑出了布里渊区', '两个声子相撞，合成一个新声子。拖动声子 1 和声子 2：只要 q₁ + q₂ 跑出第一布里渊区，就得减去一个倒格矢——声子的动量变了，热流的方向也可能反过来。'],
  conduct: ['热传导 · 声子气体把热量从热端送到冷端', '调长平均自由程：短的时候碰撞频繁，温度沿棒线性下降；长的时候声子一路飞到底，热流只取决于两端的温度差。'],
  expand: ['热膨胀 · 势阱不对称才是根源', '原子在势阱里振动，温度越高爬得越高。势阱右边缓、左边陡，爬得越高平均位置偏得越多。换成对称的抛物线试试——膨胀消失了。']
};
const ANIMATED = new Set(['stat', 'conduct']);                        // 这两个模式一直有东西在动，其余的改了参数才重画
const EXP_B1 = { x: 520, y: 76, w: 326, h: 150 }, EXP_B2 = { x: 520, y: 304, w: 326, h: 150 };
// 「已动手」按模式记到笔记登记表对应的知识点
const notesOf = (mode) => ({ stat: ['c3-08'], modes: ['c3-15'], heat: ['c3-14'], umklapp: ['c3-16'], conduct: ['c3-16'], expand: ['c3-17'] }[mode] || []);
function draw() { if (state.ctx) MODES[state.mode](state.ctx); }
let frameQueued = false;
function requestDraw() {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => { frameQueued = false; draw(); });
}
function overlayText() {
  if (state.mode === 'stat') return `n̄ = ${magC(bose(monoOmega(state.stat.q) / state.stat.T))}`;
  if (state.mode === 'modes') { const d = modesData(); return `${d.hist[d.bi]} 个模式`; }
  if (state.mode === 'heat') return `T = ${trim(state.heat.T, 3)} Θ_D`;
  if (state.mode === 'umklapp') return umkState().out ? '倒逆过程' : '正常过程';
  if (state.mode === 'conduct') return `l = ${trim(state.cond.l, 2)}　j = ${trim(twoStream(state.cond.l, state.cond.L).j, 3)}`;
  return `⟨x⟩ = ${trim(thermalState(state.exp.T * EXP.hw, EXP, expWell()).meanX, 3)}`;
}
function updateModeUI() {
  const m = state.mode;
  $$('#thermalView [data-th-mode]').forEach((b) => { b.classList.toggle('active', b.dataset.thMode === m); b.setAttribute('aria-pressed', String(b.dataset.thMode === m)); });
  $$('#thermalView [data-th-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.thPanel !== m));
  $$('#thermalView [data-th-ctrl]').forEach((c) => c.classList.toggle('hidden', !c.dataset.thCtrl.split(' ').includes(m)));
  $('#thStageTitle').textContent = TITLES[m][0];
  $('#thNote').textContent = TITLES[m][1];
  $('#thOverlay').textContent = overlayText();
}
function apply(touch = false) {
  updateStatPanel(); updateModesPanel(); updateHeatPanel(); updateUmkPanel(); updateCondPanel(); updateExpandPanel();
  updateModeUI();
  requestDraw();
  if (touch) labTouch(...notesOf(state.mode));
}
export function setThermalMode(mode) {
  if (!MODES[mode]) return;
  state.mode = mode;
  apply();
}
export function refreshThermalLayout() {
  state.ctx = resizeCanvas($('#thermalCanvas'), W, H);
  draw();
}
// 只在本页可见时跑动画；按真实时间推进，帧率高低快慢一致
let rafId = 0, lastTs = 0;
function loop(ts) {
  rafId = 0;
  if (!state.active) return;
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  if (!state.paused) {
    state.t += dt;
    if (state.mode === 'conduct') stepParts(dt);
    if (ANIMATED.has(state.mode) || (state.mode === 'expand' && state.exp.count < 1200)) draw();
  }
  rafId = requestAnimationFrame(loop);
}
export function setThermalActive(on) {
  state.active = on;
  lastTs = 0;
  if (on) { refreshThermalLayout(); if (!rafId) rafId = requestAnimationFrame(loop); }
  else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
}

export function initThermalLab() {
  const canvas = $('#thermalCanvas');
  resetParts(); resetExpSamples();
  apply();
  // 画布上的拖动：声子统计（拖温度）、模式密度（拖频率窗口）、热容（拖温度线 / 点材料）、倒逆过程（拖两个声子）、热膨胀（拖温度）
  let drag = null;
  const local = (e) => { const rect = canvas.getBoundingClientRect(), k = rect.width / W; return { x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k }; };
  const moveDrag = (pt) => {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(pt.x - drag.from.x, pt.y - drag.from.y));
    if (drag.kind === 'statT') state.stat.T = clamp(+(((pt.x - STAT_T_BOX.x) / STAT_T_BOX.w) * STAT_T_MAX).toFixed(2), 0.1, STAT_T_MAX);
    else if (drag.kind === 'modesW') {
      const top = modesTop(state.modes.kind);
      state.modes.w = clamp(+(top * (1 - (pt.y - MODES_L.y) / MODES_L.h) - MODES_DW / 2).toFixed(2), 0, top - MODES_DW);
    } else if (drag.kind === 'heatT') state.heat.T = clamp(+(10 ** (lg(0.01) + ((pt.x - HEAT_BOX.x) / HEAT_BOX.w) * 3)).toFixed(4), 0.01, 10);
    else if (drag.kind === 'expT') { state.exp.T = clamp(+(((pt.x - EXP_B1.x) / EXP_B1.w) * 1.6).toFixed(2), 0, 1.5); resetExpSamples(); }
    else if (drag.kind === 'umk1' || drag.kind === 'umk2') {
      const box = UMK_BOX, q = clamp(+(((pt.x - box.x - box.w / 2) / (box.w / 2)) * TAU).toFixed(3), -1.98 * PI, 1.98 * PI);
      if (drag.kind === 'umk1') state.umk.q1 = q; else state.umk.q2 = q;
    } else return;
    apply();
  };
  canvas.addEventListener('pointerdown', (e) => {
    const pt = local(e), m = state.mode, inside = (b, pad) => pt.x > b.x - pad && pt.x < b.x + b.w + pad && pt.y > b.y - pad && pt.y < b.y + b.h + pad;
    if (m === 'stat' && inside(STAT_T_BOX, 22)) drag = { kind: 'statT', from: pt, moved: 0 };
    else if (m === 'modes' && pt.y > MODES_L.y - 14 && pt.y < MODES_L.y + MODES_L.h + 14 && pt.x > MODES_L.x - 20 && pt.x < MODES_R.x + MODES_R.w + 44) drag = { kind: 'modesW', from: pt, moved: 0 };
    else if (m === 'heat') {
      const B = logBox(HEAT_BOX, 0.01, 10, 0.001, 3);
      if (Math.abs(pt.x - B.X(state.heat.T)) < 26 && inside(HEAT_BOX, 26)) drag = { kind: 'heatT', from: pt, moved: 0 };
      else {
        const row = HEAT_ROWS.find((r) => pt.x > 560 && Math.abs(pt.y - r.y) < 23);
        if (row) { state.heat.mat = row.m.id; apply(true); }
      }
    } else if (m === 'umklapp') {
      const box = UMK_BOX, U = state.umk, X = (q) => box.x + box.w / 2 + (q / TAU) * (box.w / 2), Y = (w) => box.y + box.h - (w / 2.5) * box.h;
      const d1 = Math.hypot(pt.x - X(U.q1), pt.y - Y(umkOmega(U.q1))), d2 = Math.hypot(pt.x - X(U.q2), pt.y - Y(umkOmega(U.q2)));
      if (Math.min(d1, d2) < 30) drag = { kind: d1 <= d2 ? 'umk1' : 'umk2', from: pt, moved: 0 };
    } else if (m === 'expand' && pt.x > EXP_B1.x - 14 && pt.x < EXP_B1.x + EXP_B1.w + 14 && pt.y > EXP_B1.y - 14 && pt.y < EXP_B2.y + EXP_B2.h + 14) drag = { kind: 'expT', from: pt, moved: 0 };
    if (!drag) return;
    canvas.setPointerCapture(e.pointerId);
    moveDrag(pt);
  });
  canvas.addEventListener('pointermove', (e) => { if (drag) moveDrag(local(e)); });
  const endDrag = () => {
    const moved = drag && drag.moved >= 8;
    drag = null;
    if (moved) labTouch(...notesOf(state.mode));          // 在画布上拖动也算动手
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  $$('#thermalView [data-th-mode]').forEach((b) => b.addEventListener('click', () => setThermalMode(b.dataset.thMode)));
  $('#thPause').addEventListener('click', () => { state.paused = !state.paused; $('#thPause').textContent = state.paused ? '▶ 播放' : '❚❚ 暂停'; });
  // 声子统计
  $('#thStatT').addEventListener('input', (e) => { state.stat.T = Number(e.target.value); state.stat.samples = []; apply(true); });
  $('#thStatQ').addEventListener('input', (e) => { state.stat.q = Number(e.target.value) * PI; state.stat.samples = []; apply(true); });
  $('#thStatDraw').addEventListener('click', () => { drawSamples(100); apply(true); });
  $('#thStatClear').addEventListener('click', () => { state.stat.samples = []; apply(true); });
  // 模式密度
  $('#thModesKind').addEventListener('change', (e) => { const kind = e.target.value; Object.assign(state.modes, { kind, w: { mono: 1.6, di: 0.5, '3d': 0.6 }[kind] }); apply(true); });
  $('#thModesN').addEventListener('input', (e) => { state.modes.N = Number(e.target.value); apply(true); });
  $('#thModesW').addEventListener('input', (e) => { state.modes.w = Number(e.target.value); apply(true); });
  // 热容
  $('#thHeatRatio').addEventListener('input', (e) => { state.heat.ratio = Number(e.target.value); apply(true); });
  $('#thHeatT').addEventListener('input', (e) => { state.heat.T = 10 ** Number(e.target.value); apply(true); });
  $$('#thermalView [data-th-mat]').forEach((b) => b.addEventListener('click', () => { state.heat.mat = b.dataset.thMat; apply(true); }));
  // 倒逆过程
  $('#thUmkQ1').addEventListener('input', (e) => { state.umk.q1 = Number(e.target.value) * PI; apply(true); });
  $('#thUmkQ2').addEventListener('input', (e) => { state.umk.q2 = Number(e.target.value) * PI; apply(true); });
  $('#thUmkU').addEventListener('click', () => { Object.assign(state.umk, { q1: 0.8 * PI, q2: 0.8 * PI }); apply(true); });
  $('#thUmkN').addEventListener('click', () => { Object.assign(state.umk, { q1: 0.3 * PI, q2: 0.3 * PI }); apply(true); });
  $('#thUmkOpp').addEventListener('click', () => { Object.assign(state.umk, { q1: 0.9 * PI, q2: -0.9 * PI }); apply(true); });
  // 热传导
  $('#thCondL').addEventListener('input', (e) => { state.cond.l = 10 ** Number(e.target.value); resetParts(); apply(true); });
  $('#thCondLen').addEventListener('input', (e) => { state.cond.L = Number(e.target.value); resetParts(); apply(true); });
  for (const k of ['Boundary', 'Defect', 'Umklapp']) $('#thCond' + k).addEventListener('change', (e) => { state.cond.on[k.toLowerCase()] = e.target.checked; apply(true); });
  // 热膨胀
  $('#thExpT').addEventListener('input', (e) => { state.exp.T = Number(e.target.value); resetExpSamples(); apply(true); });
  $('#thExpParabola').addEventListener('change', (e) => { state.exp.parabola = e.target.checked; resetExpSamples(); apply(true); });
  $('#thExpMat').addEventListener('change', (e) => { state.exp.mat = e.target.value; apply(true); });
  $('#thExpDT').addEventListener('input', (e) => { state.exp.dT = Number(e.target.value); apply(true); });
  $('#resetThermal').addEventListener('click', () => {
    Object.assign(state.stat, { T: 1, q: 0.35 * PI, samples: [] });
    Object.assign(state.modes, { kind: 'mono', N: 24, w: 1.6 });
    Object.assign(state.heat, { ratio: 0.5, T: 0.3, mat: 'si' });
    Object.assign(state.umk, { q1: 0.9 * PI, q2: 0.9 * PI });
    Object.assign(state.cond, { l: 0.5, L: 1, on: { boundary: true, defect: true, umklapp: true } }); resetParts();
    Object.assign(state.exp, { T: 1.5, parabola: false, mat: 'al', dT: 100 }); resetExpSamples();
    state.paused = false; $('#thPause').textContent = '❚❚ 暂停';
    setThermalMode('stat');
  });
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshThermalLayout(); });
  });
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goThermal(act) {
  if (act === 'thermal-stat') { Object.assign(state.stat, { q: 0.35 * PI, T: 1, samples: [] }); setThermalMode('stat'); }
  else if (act === 'thermal-stat-hot') { Object.assign(state.stat, { q: 0.15 * PI, T: 3, samples: [] }); setThermalMode('stat'); }
  else if (act === 'thermal-modes') { Object.assign(state.modes, { kind: 'mono', N: 24, w: 1.6 }); setThermalMode('modes'); }
  else if (act === 'thermal-modes-di') { Object.assign(state.modes, { kind: 'di', w: 0.5 }); setThermalMode('modes'); }
  else if (act === 'thermal-modes-3d') { Object.assign(state.modes, { kind: '3d', w: 0.6 }); setThermalMode('modes'); }
  else if (act === 'thermal-modes-edge') { Object.assign(state.modes, { kind: 'mono', N: 60, w: 1.8 }); setThermalMode('modes'); }
  else if (act === 'thermal-heat') { Object.assign(state.heat, { T: 0.3 }); setThermalMode('heat'); }
  else if (act === 'thermal-heat-low') { Object.assign(state.heat, { T: 0.05 }); setThermalMode('heat'); }
  else if (act === 'thermal-heat-einstein') { Object.assign(state.heat, { T: 0.15, ratio: 0.5 }); setThermalMode('heat'); }
  else if (act === 'thermal-heat-room') { Object.assign(state.heat, { mat: 'c', T: ROOM_T / 2230 }); setThermalMode('heat'); }
  else if (act === 'thermal-umklapp') { Object.assign(state.umk, { q1: 0.8 * PI, q2: 0.8 * PI }); setThermalMode('umklapp'); }
  else if (act === 'thermal-normal') { Object.assign(state.umk, { q1: 0.3 * PI, q2: 0.3 * PI }); setThermalMode('umklapp'); }
  else if (act === 'thermal-conduct') { Object.assign(state.cond, { l: 0.5, L: 1 }); resetParts(); setThermalMode('conduct'); }
  else if (act === 'thermal-ballistic') { Object.assign(state.cond, { l: 8, L: 1 }); resetParts(); setThermalMode('conduct'); }
  else if (act === 'thermal-expand-sym') { Object.assign(state.exp, { T: 1.5, parabola: true }); resetExpSamples(); setThermalMode('expand'); }
  else if (act === 'thermal-expand') { Object.assign(state.exp, { T: 1.5, parabola: false }); resetExpSamples(); setThermalMode('expand'); }
  return 'thermalCanvas';
}
