// latt-lab.js —— 晶格振动训练场（笔记第三章 p17–29）。
// 两种波长：q 与 q+2π/a 在原子上完全一样，所以只取第一布里渊区；
// 周期边界：把链弯成环，亲手把 N 个分立的 q 一个个收集齐；
// 滤波器：左端按一定频率驱动，真解稳态方程，看哪些频率传得过去（单原子链低通、双原子链带通）；
// 双原子链：声学支与光学支，两种原子各自动多少；3n 支：数一数原胞里的原子，再数支数；
// 简谐近似：势阱底部换成抛物线，能级 (n+½)ħω；推导闯关：把两条色散关系一步一步推出来。
// 所有数值由 latt-model.js 计算。
import { resizeCanvas } from './canvas-util.js?v=0.27.0';
import { line, arrow, glowDot } from './draw3d.js?v=0.27.0';
import {
  monoOmega, monoLimits, aliasPair, bornKarman, ringCloses,
  diatomicOmega, diatomicLimits, diatomicMode,
  passBands, bandIndex, waveInfo, drivenChain, monoMasses, diMasses, measureDecay, cabs,
  CELL_ATOMS, branchCount,
  MORSE, morseU, harmonicBeta, harmonicU, turningPoints, harmonicTurning, levelEnergy,
  reciprocalCell, bzVolume, HUANG, NACL, lstPredictLO, reducedMass, huangSummary, opticalDirect, ionicPolarization, depolarizationField,
  chainQMax, chainG, chainPhonon, PROBES, probeEnergy, probeWavevector, bestScatter, reachableFraction
} from './latt-model.js?v=0.27.0';
import { primitiveVectors, cellVolume } from './crystal-model.js?v=0.27.0';
import { addQuizRecord } from './quiz.js?v=0.27.0';
import { labTouch } from './notes-map.js?v=0.27.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 880, H = 520, PI = Math.PI, TAU = 2 * PI;
const CYAN = '#76e3d1', AMBER = '#ffca7a', BLUE = '#8cb7ff', RED = '#ff8c91', PURPLE = '#bf9cff', INK = '#c4d3df', WHITE = '#f4f7fa', DIM = '#8fa3b3';
const HW = 0.1;                                                   // ħω，以离解能 D 为单位
const OMEGA_H = Math.sqrt(2 * 1.4 ** 2), OMEGA_VIS = 2;           // 小球的真实频率 / 屏幕上看得清的快慢（rad/s）
const BOX_FILTER = { x: 64, y: 44, w: 776, h: 172 }, BOX_DI = { x: 70, y: 44, w: 770, h: 206 };
const BOX_CELL = { x: 52, y: 78, w: 268, h: 318 }, LADDER = { x0: 490, x1: 720, top: 70, bottom: 388 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const trim = (x, d = 3) => (Number.isInteger(x) ? String(x) : x.toFixed(d).replace(/0+$/, '').replace(/\.$/, '')).replace('-', '−');
const signed = (x, d = 3) => (x < 0 ? '−' : '') + trim(Math.abs(x), d);
const qPi = (q) => `${trim(q / PI, 3)} π/a`;                      // 波数以 π/a 为单位显示
const circ = (i) => '①②③④⑤⑥⑦⑧⑨'[i] ?? `(${i + 1})`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const factRow = (k, v) => `<div class="fact-row"><span>${k}</span><strong>${v}</strong></div>`;
const mag = (x) => (x === 0 ? '0' : x < 0.001 ? '&lt; 0.001' : trim(x, 3));

const state = {
  mode: 'alias', ctx: null, active: false, paused: false, t: 0,
  alias: { q: PI / 2, only: false },
  ring: { N: 8, l: 2.4, got: {} },
  filter: { kind: 'mono', M: 2, w: 1.0, amp: [], sweep: false },
  di: { branch: 'acoustic', M: 2, q: 0.5 * PI / 2 },
  br: { idx: 0, N: 8, tapped: {}, reveal: false, pol: 'long' },
  harm: { n: 1, x: 0, v: 0, parabola: false },
  dv: { track: 'mono', step: 0, solved: false, dirty: false, bad: null, explain: '', finished: {} },
  bz: { type: 'bcc', counted: {}, reveal: false },
  huang: { W: 0.6, pol: 'long', Z: 1, eps: 2.5 },
  probe: { kind: 'neutron', E: 40, q: 0.6, branch: 'acoustic' }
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
  for (let x = x0; x <= x1; x += 2) { const y = f(x); if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function dot(ctx, p, r, color) {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); ctx.restore();
}
function frame(ctx, b) { ctx.save(); ctx.strokeStyle = 'rgba(151,184,205,.28)'; ctx.lineWidth = 1; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore(); }
// 相邻原子之间的弹簧：跟着两端的原子一起拉伸、压缩
function spring(ctx, a, b, color) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a.x, a.y);
  for (let i = 1; i < 12; i += 1) { const s = i / 12, off = (i % 2 ? 1 : -1) * 4 * Math.sin(PI * s); ctx.lineTo(a.x + dx * s + nx * off, a.y + dy * s + ny * off); }
  ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
}
// 一小段链：u(j) 给出第 j 个原子的位移（以 amp 为单位），heavy 时奇数号画成重原子
function miniChain(ctx, o) {
  const { x0, y, sp, n, amp, u } = o;
  line(ctx, { x: x0 - 22, y }, { x: x0 + sp * (n - 1) + 22, y }, 'rgba(151,184,205,.25)', 1, [4, 6]);
  const pts = Array.from({ length: n }, (_, j) => ({ x: x0 + sp * j, y: y - amp * u(j) }));
  for (let j = 0; j < n - 1; j += 1) spring(ctx, pts[j], pts[j + 1], 'rgba(196,211,223,.45)');
  pts.forEach((p, j) => {
    const heavy = !!o.heavy && j % 2 === 1;
    glowDot(ctx, p, heavy ? 9 : 6.5, heavy ? AMBER : WHITE, heavy ? 'rgba(255,202,122,.18)' : 'rgba(244,247,250,.13)');
  });
  return pts;
}
// 一张小的 ω–q 图：单原子链一支，双原子链两支
function miniBands(ctx, box, kind, M = 2, opt = {}) {
  const qMax = kind === 'mono' ? PI : PI / 2, wMax = 2.2, mono = kind === 'mono';
  const X = (q) => box.x + box.w / 2 + (q / qMax) * (box.w / 2);
  const Y = (w) => box.y + box.h - (w / wMax) * box.h;
  if (!mono && M > 1) {
    const L = diatomicLimits(1, M);
    ctx.save(); ctx.fillStyle = opt.gap ? 'rgba(255,140,145,.16)' : 'rgba(255,140,145,.07)';
    ctx.fillRect(box.x, Y(L.wOMin), box.w, Y(L.wAMax) - Y(L.wOMin)); ctx.restore();
  }
  line(ctx, { x: box.x, y: box.y }, { x: box.x, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  line(ctx, { x: box.x, y: box.y + box.h }, { x: box.x + box.w, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  const inv = (x) => ((x - box.x - box.w / 2) / (box.w / 2)) * qMax;
  if (mono) curve(ctx, box.x, box.x + box.w, (x) => Y(monoOmega(inv(x))), CYAN, 2.4);
  else {
    curve(ctx, box.x, box.x + box.w, (x) => Y(diatomicOmega(inv(x), 'acoustic', 1, M)), CYAN, 2.4);
    curve(ctx, box.x, box.x + box.w, (x) => Y(diatomicOmega(inv(x), 'optical', 1, M)), AMBER, 2.4);
  }
  const ends = mono ? ['−π/a', 'π/a'] : ['−π/2a', 'π/2a'];
  txt(ctx, ends[0], box.x, box.y + box.h + 18, DIM, 12, 'center');
  txt(ctx, ends[1], box.x + box.w, box.y + box.h + 18, DIM, 12, 'center');
  txt(ctx, 'ω', box.x - 8, box.y + 10, DIM, 12, 'right');
  return { X, Y, qMax };
}

// ---------- 两种波长 ----------
function drawAlias(ctx) {
  const A = state.alias, q = A.q, p = aliasPair(q), om = p.omega, t = state.t * 1.2;
  const y0 = 326, sp = 56, x0 = 48, n = 15, amp = 72, xEnd = x0 + sp * (n - 1) + 10;
  background(ctx, '两种波长 · 同一组原子位移，对应两个不同的波数');
  line(ctx, { x: x0 - 22, y: y0 }, { x: xEnd, y: y0 }, 'rgba(151,184,205,.28)', 1, [4, 6]);
  const pts = Array.from({ length: n }, (_, k) => ({ x: x0 + sp * k, y: y0 - amp * Math.cos(q * k - om * t) }));
  if (A.only) for (let k = 0; k < n - 1; k += 1) spring(ctx, pts[k], pts[k + 1], 'rgba(196,211,223,.6)');
  else {
    curve(ctx, x0 - 10, xEnd, (x) => y0 - amp * Math.cos(q * ((x - x0) / sp) - om * t), CYAN, 2.4);
    curve(ctx, x0 - 10, xEnd, (x) => y0 - amp * Math.cos(p.q2 * ((x - x0) / sp) - om * t), AMBER, 2.4);
    // 波长标注：从峰到相邻的峰（两条曲线频率相同，峰却跑得不一样快）
    for (const [qq, col, name, yy] of [[q, CYAN, 'λ₁', y0 - amp - 24], [p.q2, AMBER, 'λ₂', y0 + amp + 30]]) {
      const lam = (sp * TAU) / qq, lead = x0 + (sp * om * t) / qq;
      let xa = x0 - 10 + ((((lead - (x0 - 10)) % lam) + lam) % lam);
      if (xa + lam > xEnd) xa -= lam;
      if (xa < x0 - 10 || xa + lam > xEnd) continue;
      line(ctx, { x: xa, y: yy }, { x: xa + lam, y: yy }, col, 1.2);
      line(ctx, { x: xa, y: yy - 5 }, { x: xa, y: yy + 5 }, col, 1.2);
      line(ctx, { x: xa + lam, y: yy - 5 }, { x: xa + lam, y: yy + 5 }, col, 1.2);
      txt(ctx, name, (xa + xa + lam) / 2, yy - 6, col, 12, 'center', 600);
    }
  }
  pts.forEach((pt) => glowDot(ctx, pt, 7.5, WHITE, 'rgba(244,247,250,.14)'));
  txt(ctx, `q = ${qPi(q)}　λ₁ = ${trim(p.lambda1, 3)} a`, 18, 56, CYAN, 13, 'left', 600);
  txt(ctx, `q′ = q + 2π/a = ${qPi(p.q2)}　λ₂ = ${trim(p.lambda2, 3)} a`, 18, 79, AMBER, 13, 'left', 600);
  txt(ctx, A.only ? '曲线藏起来了：只看原子，你说得出这是哪个波长吗？' : '两条曲线在每一个原子上重合——原子只「看得见」自己位置上的位移', 18, 102, INK, 12);
  txt(ctx, '在画布上左右拖动：改变 q', W / 2, 508, DIM, 12, 'center');
}

// ---------- 周期边界条件 ----------
function drawRing(ctx) {
  const R = state.ring, N = R.N, l = R.l, q = TAU * l / N, om = monoOmega(q), t = state.t * 1.3;
  const cx = 226, cy = 300, rad = 132, amp = 36;
  const at = (th, u = 0) => ({ x: cx + (rad + u) * Math.sin(th), y: cy - (rad + u) * Math.cos(th) });   // th = 0 在正上方（接缝），顺时针
  const wave = (th) => amp * Math.cos(l * th - om * t);
  background(ctx, '周期性边界条件 · 把链首尾相接，弯成一个环');
  ctx.save(); ctx.strokeStyle = 'rgba(151,184,205,.22)'; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke(); ctx.restore();
  // 连续的波：从接缝出发绕一圈
  ctx.save(); ctx.strokeStyle = 'rgba(118,227,209,.85)'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let k = 0; k <= 240; k += 1) { const th = (TAU * k) / 240, p = at(th, wave(th)); if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); }
  ctx.stroke(); ctx.restore();
  const pts = Array.from({ length: N }, (_, j) => at((TAU * j) / N, wave((TAU * j) / N)));
  for (let j = 0; j < N; j += 1) spring(ctx, pts[j], pts[(j + 1) % N], 'rgba(196,211,223,.4)');
  pts.forEach((p, j) => glowDot(ctx, p, j === 0 ? 8 : 6.5, j === 0 ? CYAN : WHITE, j === 0 ? 'rgba(118,227,209,.3)' : 'rgba(244,247,250,.13)'));
  // 接缝：第 1 个原子和「第 N+1 个原子」是同一个
  const rc = ringCloses(l), a = at(0, wave(0)), b = at(TAU, wave(TAU)), topY = cy - rad - amp;
  if (rc.ok) txt(ctx, `l = ${trim(l)} 是整数：首尾正好接上`, cx, topY - 30, CYAN, 13, 'center', 600);
  else {
    line(ctx, a, b, RED, 2.5);
    glowDot(ctx, a, 6, RED, 'rgba(255,140,145,.3)'); glowDot(ctx, b, 6, RED, 'rgba(255,140,145,.3)');
    txt(ctx, `l = ${trim(l, 2)} 不是整数：首尾接不上`, cx, topY - 50, RED, 13, 'center', 600);
    txt(ctx, `接缝处差了 ${trim(rc.seam / PI, 2)} π 的相位`, cx, topY - 30, INK, 12, 'center');
  }
  txt(ctx, `${N} 个原子围成一圈`, cx, cy - 6, INK, 12, 'center');
  txt(ctx, '青色是第 1 个原子', cx, cy + 12, DIM, 12, 'center');
  txt(ctx, '也是「第 ' + (N + 1) + ' 个」', cx, cy + 30, DIM, 12, 'center');
  // 右侧：第一布里渊区里的 q 轴
  const ax = 448, aw = 412, ay = 296, half = N / 2, XL = (k) => ax + aw / 2 + (k / half) * (aw / 2);
  const allowed = bornKarman(N), count = allowed.filter((k) => R.got[k]).length;
  txt(ctx, '收集分立的 q：波绕一圈回到起点，必须刚好接上', ax, 56, INK, 12);
  txt(ctx, `${count} / ${N}`, 862, 152, count === N ? CYAN : WHITE, 44, 'right', 700);
  txt(ctx, '已收集的波数 q', 862, 174, DIM, 12, 'right');
  line(ctx, { x: ax, y: ay }, { x: ax + aw, y: ay }, 'rgba(151,184,205,.4)', 1);
  txt(ctx, '−π/a', ax, ay + 22, DIM, 12, 'center'); txt(ctx, 'π/a', ax + aw, ay + 22, DIM, 12, 'center'); txt(ctx, '0', ax + aw / 2, ay + 22, DIM, 12, 'center');
  for (const k of allowed) {
    const x = XL(k), has = !!R.got[k], cur = Math.abs(k - l) < 1e-6;
    line(ctx, { x, y: ay - (has || cur ? 10 : 5) }, { x, y: ay }, has || cur ? CYAN : 'rgba(151,184,205,.5)', has || cur ? 2 : 1);
    if (has || cur) glowDot(ctx, { x, y: ay }, cur ? 6 : 4.5, cur ? AMBER : CYAN, 'rgba(118,227,209,.2)');
  }
  const mx = XL(clamp(l, -half, half));
  ctx.save(); ctx.fillStyle = AMBER; ctx.beginPath(); ctx.moveTo(mx, ay - 16); ctx.lineTo(mx - 6, ay - 27); ctx.lineTo(mx + 6, ay - 27); ctx.closePath(); ctx.fill(); ctx.restore();
  txt(ctx, `此刻 l = ${trim(l, 2)}，q = 2πl/(Na) = ${qPi(q)}`, ax, ay + 54, AMBER, 12, 'left', 600);
  txt(ctx, `相邻两个 q 的间隔是 2π/(Na)：N 个原子，正好 ${N} 个不同的 q`, ax, ay + 78, INK, 12);
  txt(ctx, `${N} 个原子有 ${N} 个自由度，也有 ${N} 支独立的格波——格波数等于自由度数`, ax, ay + 100, INK, 12);
  txt(ctx, '两端固定时只能有驻波；首尾相接的环上，行波也能存在，数学上最简单', ax, ay + 128, DIM, 12);
}

// ---------- 滤波器：受驱链的稳态解 ----------
function solveFilter() {
  const F = state.filter;
  F.amp = drivenChain(F.kind === 'mono' ? monoMasses(44) : diMasses(44, 1, F.M), F.w, { absorb: 0.3 });
}
function drawFilter(ctx) {
  const F = state.filter, mono = F.kind === 'mono', M = F.M, bi = bandIndex(F.w, F.kind, M), info = waveInfo(F.w, F.kind, M);
  const box = BOX_FILTER, qMax = mono ? PI : PI / 2, wMax = 2.2;
  const X = (q) => box.x + (q / qMax) * box.w, Y = (w) => box.y + box.h - (w / wMax) * box.h;
  background(ctx, mono ? '低通滤波器 · 一维单原子链' : '带通滤波器 · 一维双原子链');
  // 上：ω–q 图，青色区域是能通过的频段
  const band = (q) => (mono ? monoOmega(q) : diatomicOmega(q, 'acoustic', 1, M));
  ctx.save(); ctx.beginPath(); ctx.moveTo(X(0), Y(0));
  for (let i = 0; i <= 120; i += 1) ctx.lineTo(X((qMax * i) / 120), Y(band((qMax * i) / 120)));
  ctx.lineTo(X(qMax), Y(0)); ctx.closePath(); ctx.fillStyle = 'rgba(118,227,209,.13)'; ctx.fill(); ctx.restore();
  if (!mono) {
    ctx.save(); ctx.beginPath();
    for (let i = 0; i <= 120; i += 1) ctx.lineTo(X((qMax * i) / 120), Y(diatomicOmega((qMax * i) / 120, 'optical', 1, M)));
    for (let i = 120; i >= 0; i -= 1) ctx.lineTo(X((qMax * i) / 120), Y(diatomicOmega((qMax * i) / 120, 'acoustic', 1, M)));
    ctx.closePath(); ctx.fillStyle = 'rgba(118,227,209,.13)'; ctx.fill(); ctx.restore();
    curve(ctx, box.x, box.x + box.w, (x) => Y(diatomicOmega(((x - box.x) / box.w) * qMax, 'optical', 1, M)), AMBER, 2.4);
  }
  curve(ctx, box.x, box.x + box.w, (x) => Y(band(((x - box.x) / box.w) * qMax)), CYAN, 2.4);
  line(ctx, { x: box.x, y: box.y }, { x: box.x, y: box.y + box.h + 14 }, 'rgba(151,184,205,.3)', 1);
  line(ctx, { x: box.x - 14, y: box.y + box.h }, { x: box.x + box.w, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  for (const w of [1, 2]) { line(ctx, { x: box.x - 5, y: Y(w) }, { x: box.x, y: Y(w) }, 'rgba(151,184,205,.4)', 1); txt(ctx, String(w), box.x - 10, Y(w) + 4, DIM, 12, 'right'); }
  txt(ctx, 'q', box.x + box.w, box.y + box.h + 26, DIM, 12, 'right'); txt(ctx, 'ω', box.x - 14, box.y - 10, DIM, 12, 'left');
  if (mono) txt(ctx, 'ωmax', box.x - 10, Y(2) - 16, CYAN, 12, 'right');
  const wy = Y(F.w);
  line(ctx, { x: box.x, y: wy }, { x: box.x + box.w, y: wy }, AMBER, 2, [6, 4]);
  txt(ctx, `驱动频率 ω = ${trim(F.w, 2)} √(β/m)`, box.x + 12, clamp(wy + 18, box.y + 18, box.y + box.h - 6), AMBER, 12, 'left', 600);
  // 下：链上每个原子的振幅包络（解方程得到的）和此刻的位移
  const N = F.amp.length - 1, x0 = 84, sp = (836 - x0) / (N - 1), base = 420, scale = 68, n0 = Math.floor(N * 0.7);
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(x0 + sp * (n0 - 0.5), base - scale - 20, sp * (N - n0 + 0.5), 2 * scale + 40); ctx.restore();
  txt(ctx, '吸收段：相当于接到一根很长的链上', x0 + sp * (n0 + (N - n0) / 2 - 0.25), base - scale - 30, DIM, 12, 'center');
  const mag = F.amp.map(cabs);
  ctx.save(); ctx.beginPath();
  for (let k = 0; k <= N; k += 1) ctx.lineTo(x0 + sp * k, base - scale * Math.min(mag[k], 1.6));
  for (let k = N; k >= 0; k -= 1) ctx.lineTo(x0 + sp * k, base + scale * Math.min(mag[k], 1.6));
  ctx.closePath(); ctx.fillStyle = 'rgba(118,227,209,.13)'; ctx.fill(); ctx.strokeStyle = 'rgba(118,227,209,.6)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
  const vis = Math.max(0.5, 1.3 * F.w) * state.t, sn = Math.sin(vis), cs = Math.cos(vis);
  for (let k = 0; k <= N; k += 1) {
    const A = F.amp[k], u = A.re * cs + A.im * sn;                  // Re[A·e^{−iωt}]
    const heavy = !mono && k > 0 && k % 2 === 0, p = { x: x0 + sp * k, y: base + scale * u };
    if (k === 0) glowDot(ctx, p, 7, AMBER, 'rgba(255,202,122,.3)');
    else glowDot(ctx, p, heavy ? 6 : 4.5, heavy ? AMBER : WHITE, heavy ? 'rgba(255,202,122,.18)' : 'rgba(244,247,250,.12)');
  }
  txt(ctx, '左端被外界按住做简谐振动', x0, 514, AMBER, 12, 'left');
  if (bi >= 0) txt(ctx, `通带：λ = ${info.lambda > 44 ? '比整条链还长' : trim(info.lambda, 2) + ' a'}，振动一路传到了吸收段`, box.x, 266, CYAN, 13, 'left', 600);
  else txt(ctx, `阻带：传不动，每过一个原子振幅只剩 ${trim(info.decay, 3)} 倍`, box.x, 266, RED, 13, 'left', 600);
  txt(ctx, '在图里上下拖动驱动线', W - 24, 262, DIM, 12, 'right');
}

// ---------- 双原子链 ----------
function drawDiatomic(ctx) {
  const D = state.di, M = D.M, q = D.q, L = diatomicLimits(1, M), md = diatomicMode(q, D.branch, 1, M), t = state.t * 1.6;
  const box = BOX_DI, qMax = PI / 2, wMax = 2.15, on = D.branch === 'acoustic';
  const X = (qq) => box.x + box.w / 2 + (qq / qMax) * (box.w / 2), Y = (w) => box.y + box.h - (w / wMax) * box.h;
  const inv = (x) => ((x - box.x - box.w / 2) / (box.w / 2)) * qMax;
  background(ctx, '一维双原子链 · 声学支与光学支');
  if (M > 1) {
    ctx.save(); ctx.fillStyle = 'rgba(255,140,145,.1)'; ctx.fillRect(box.x, Y(L.wOMin), box.w, Y(L.wAMax) - Y(L.wOMin)); ctx.restore();
    txt(ctx, `频率隙 ${trim(L.wAMax)} ~ ${trim(L.wOMin)}`, box.x + box.w - 12, (Y(L.wAMax) + Y(L.wOMin)) / 2 + 4, RED, 12, 'right', 600);
  } else txt(ctx, 'M = m：频率隙闭合，退化成单原子链', box.x + box.w - 12, Y(1) + 22, AMBER, 12, 'right', 600);
  for (const qq of [-qMax, qMax]) line(ctx, { x: X(qq), y: box.y }, { x: X(qq), y: box.y + box.h }, 'rgba(151,184,205,.35)', 1, [4, 5]);
  line(ctx, { x: box.x - 14, y: box.y + box.h }, { x: box.x + box.w, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  txt(ctx, '−π/2a', X(-qMax), box.y + box.h + 18, DIM, 12, 'center'); txt(ctx, 'π/2a', X(qMax), box.y + box.h + 18, DIM, 12, 'center'); txt(ctx, '0', X(0), box.y + box.h + 18, DIM, 12, 'center');
  txt(ctx, 'q', box.x + box.w, box.y + box.h - 8, DIM, 12, 'right'); txt(ctx, 'ω', box.x - 14, box.y - 10, DIM, 12, 'left');
  curve(ctx, box.x, box.x + box.w, (x) => Y(diatomicOmega(inv(x), 'acoustic', 1, M)), CYAN, 2.6);
  curve(ctx, box.x, box.x + box.w, (x) => Y(diatomicOmega(inv(x), 'optical', 1, M)), AMBER, 2.6);
  txt(ctx, '声学支', box.x + 14, Y(L.wAMax) + 24, CYAN, 12, 'left', 600);
  txt(ctx, '光学支', box.x + 14, Y(2) - 12, AMBER, 12, 'left', 600);
  // 当前 q：两支上各一个点，选中的那一支更大
  line(ctx, { x: X(q), y: box.y }, { x: X(q), y: box.y + box.h }, 'rgba(244,247,250,.5)', 1);
  const off = diatomicMode(q, on ? 'optical' : 'acoustic', 1, M);
  glowDot(ctx, { x: X(q), y: Y(off.omega) }, 5, 'rgba(244,247,250,.8)', 'rgba(244,247,250,.1)');
  glowDot(ctx, { x: X(q), y: Y(md.omega) }, 7.5, on ? CYAN : AMBER, on ? 'rgba(118,227,209,.3)' : 'rgba(255,202,122,.3)');
  // 下：链。轻原子在偶数号位置 2c，重原子在 2c+1（最近邻间距 a = 1）
  const cells = 11, cw = 74, left = 62, base = 410, scale = 54, lx = (c) => left + cw * c + 18, hx = (c) => lx(c) + cw / 2;
  const light = [], heavy = [];
  for (let c = 0; c < cells; c += 1) {
    light.push({ x: lx(c), y: base - scale * md.A * Math.cos(q * 2 * c - t) });
    heavy.push({ x: hx(c), y: base - scale * md.B * Math.cos(q * (2 * c + 1) - t) });
  }
  line(ctx, { x: left - 8, y: base }, { x: hx(cells - 1) + 30, y: base }, 'rgba(151,184,205,.25)', 1, [4, 6]);
  const right = hx(cells - 1) + 24;
  if (Math.abs(md.A) > 1e-6) for (const s of [-1, 1]) line(ctx, { x: lx(0) - 26, y: base - s * scale * Math.abs(md.A) }, { x: lx(cells - 1) + 26, y: base - s * scale * Math.abs(md.A) }, 'rgba(118,227,209,.4)', 1, [5, 5]);
  if (Math.abs(md.B) > 1e-6) for (const s of [-1, 1]) line(ctx, { x: left - 6, y: base - s * scale * Math.abs(md.B) }, { x: right, y: base - s * scale * Math.abs(md.B) }, 'rgba(255,202,122,.45)', 1, [5, 5]);
  if (Math.abs(md.A) > 1e-6) curve(ctx, lx(0) - 26, lx(cells - 1) + 26, (x) => base - scale * md.A * Math.cos(q * ((x - lx(0)) / (cw / 2)) - t), 'rgba(118,227,209,.5)', 1.2);
  if (Math.abs(md.B) > 1e-6) curve(ctx, left - 6, right, (x) => base - scale * md.B * Math.cos(q * ((x - hx(0)) / (cw / 2)) - t), 'rgba(255,202,122,.55)', 1.2);
  for (let c = 0; c < cells; c += 1) { spring(ctx, light[c], heavy[c], 'rgba(196,211,223,.4)'); if (c < cells - 1) spring(ctx, heavy[c], light[c + 1], 'rgba(196,211,223,.4)'); }
  light.forEach((p) => glowDot(ctx, p, 7, CYAN, 'rgba(118,227,209,.2)'));
  heavy.forEach((p) => glowDot(ctx, p, 11, AMBER, 'rgba(255,202,122,.2)'));
  txt(ctx, '轻原子 m', left, base + scale + 44, CYAN, 12, 'left', 600);
  txt(ctx, '重原子 M', left + 130, base + scale + 44, AMBER, 12, 'left', 600);
  if (Math.abs(md.A) < 1e-6) txt(ctx, '轻原子静止', left + 270, base + scale + 44, CYAN, 12, 'left', 600);
  if (Math.abs(md.B) < 1e-6) txt(ctx, '重原子静止', left + 270, base + scale + 44, AMBER, 12, 'left', 600);
  txt(ctx, '在色散图里拖动：横着改 q，靠近哪一支就选哪一支', W - 24, base + scale + 44, DIM, 12, 'right');
}

// ---------- 3n 支 ----------
const atomPos = (a) => ({ x: BOX_CELL.x + a.at[0] * BOX_CELL.w, y: BOX_CELL.y + a.at[1] * BOX_CELL.h });
function drawBranches(ctx) {
  const B = state.br, entry = CELL_ATOMS[B.idx], n = entry.atoms.length, N = B.N, cnt = branchCount(n, N);
  const tapped = Object.keys(B.tapped).length, shown = B.reveal || tapped === n, r = n >= 6 ? 11 : 15;
  background(ctx, '三维晶格的振动 · 原胞里有 n 个原子，就有 3n 支格波');
  // 左：一个原胞里实际分到的原子，逐个点过去数
  ctx.save(); ctx.strokeStyle = 'rgba(151,184,205,.38)'; ctx.lineWidth = 1.2; ctx.strokeRect(BOX_CELL.x, BOX_CELL.y, BOX_CELL.w, BOX_CELL.h); ctx.restore();
  txt(ctx, entry.name, BOX_CELL.x, BOX_CELL.y - 34, WHITE, 14, 'left', 600);
  txt(ctx, shown ? `一个原胞里有 ${n} 个原子：n = ${n}` : `数一数这个原胞里有几个原子：已点 ${tapped} 个`, BOX_CELL.x, BOX_CELL.y - 14, shown ? CYAN : INK, 12, 'left', shown ? 600 : 400);
  entry.atoms.forEach((a, i) => {
    const p = atomPos(a), on = !!B.tapped[i];
    const col = a.tone === 'amber' ? AMBER : a.tone === 'purple' ? PURPLE : CYAN;
    const glow = a.tone === 'amber' ? 'rgba(255,202,122,.16)' : a.tone === 'purple' ? 'rgba(191,156,255,.16)' : 'rgba(118,227,209,.16)';
    if (on || shown) glowDot(ctx, p, r, col, glow);
    else { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (on || shown) txt(ctx, a.el, p.x, p.y + r + 15, INK, 12, 'center');
  });
  txt(ctx, shown ? `3n = ${cnt.total} 支 = 声学 ${cnt.acoustic} 支 + 光学 ${cnt.optical} 支` : '数对了，右边的 3n 支就数得出来了', BOX_CELL.x, 440, shown ? CYAN : INK, 12, 'left', 600);
  txt(ctx, `${shown ? n : '？'} 个原子 × 3 个方向 × N = ${N} 个原胞`, BOX_CELL.x, 462, INK, 12);
  txt(ctx, `振动模总数 3nN = ${shown ? cnt.modes : '？'}，等于原子的总自由度 ${shown ? 3 * n * N : '？'}`, BOX_CELL.x, 484, INK, 12);
  // 右：每支里的 N 个点 = 周期边界条件下 N 个分立的 q
  const px = { x: 448, y: 84, w: 392, h: 286 }, bottom = px.y + px.h;
  const X = (qq) => px.x + px.w / 2 + (qq / PI) * (px.w / 2);
  const qs = bornKarman(N).map((k) => (TAU * k) / N);
  line(ctx, { x: px.x, y: bottom }, { x: px.x + px.w, y: bottom }, 'rgba(151,184,205,.38)', 1);
  txt(ctx, '−π/a', px.x, bottom + 18, DIM, 12, 'center'); txt(ctx, 'π/a', px.x + px.w, bottom + 18, DIM, 12, 'center'); txt(ctx, 'q', px.x + px.w, bottom - 8, DIM, 12, 'right');
  // 声学支 3 支：从原点出发（1 支纵波 + 2 支横波）
  const acou = [232, 170, 154], bend = (qq) => Math.sin(Math.abs(qq / PI) * (PI / 2));
  acou.forEach((hgt, i) => {
    const lit = B.pol === 'long' ? i === 0 : i > 0, col = lit ? CYAN : 'rgba(118,227,209,.28)';
    curve(ctx, X(-PI), X(PI), (x) => bottom - hgt * bend(((x - px.x - px.w / 2) / (px.w / 2)) * PI), col, lit ? 2.2 : 1.3);
    qs.forEach((qq) => dot(ctx, { x: X(qq), y: bottom - hgt * bend(qq) }, lit ? 3.2 : 2, col));
  });
  // 光学支 3n−3 支：频率高、随 q 变化很小（高度是示意的，支数是真的）
  const no = cnt.optical;
  for (let k = 0; k < no; k += 1) {
    const yk = px.y + 4 + (no > 1 ? (k * 210) / (no - 1) : 0), sgn = k % 2 ? 1 : -1;
    curve(ctx, X(-PI), X(PI), (x) => yk + sgn * 5 * Math.cos(((x - px.x - px.w / 2) / (px.w / 2)) * PI), 'rgba(191,156,255,.7)', 1.2);
    qs.forEach((qq) => dot(ctx, { x: X(qq), y: yk + sgn * 5 * Math.cos(qq) }, 1.8, 'rgba(191,156,255,.85)'));
  }
  txt(ctx, `光学支 ${shown ? no : '？'} 支（高度是示意的，支数是真的）`, px.x + px.w, px.y - 16, PURPLE, 12, 'right', 600);
  txt(ctx, `声学支 3 支从原点出发：1 支纵波 + 2 支横波，每支 ${N} 个振动模`, px.x + px.w / 2, bottom + 40, CYAN, 12, 'center');
  // 下：纵波与横波的差别——位移沿着还是垂直于传播方向
  const t = state.t * 2, my = 482, ms = 40, mx = 470, mn = 10, long = B.pol === 'long';
  line(ctx, { x: mx - 16, y: my }, { x: mx + ms * (mn - 1) + 16, y: my }, 'rgba(151,184,205,.22)', 1, [4, 6]);
  for (let j = 0; j < mn; j += 1) {
    const u = Math.cos((TAU / 8) * j - t);
    glowDot(ctx, long ? { x: mx + ms * j + 9 * u, y: my } : { x: mx + ms * j, y: my - 11 * u }, 5.5, WHITE, 'rgba(244,247,250,.13)');
  }
  txt(ctx, long ? '纵波：位移沿着传播方向，只有 1 种' : '横波：位移垂直于传播方向，有 2 种', 448, 458, INK, 12);
}

// ---------- 简谐近似 ----------
const LY = (k) => LADDER.bottom - (levelEnergy(k) / levelEnergy(8)) * (LADDER.bottom - LADDER.top);
function resetBall() {
  const Hh = state.harm, E = levelEnergy(Hh.n);
  Hh.x = Hh.parabola ? -harmonicTurning(E) : turningPoints(E)[0];
  Hh.v = 0;
}
function stepBall(dt) {
  const Hh = state.harm, tau = dt * (OMEGA_VIS / OMEGA_H);       // 把真实频率缩放到看得清的快慢
  const acc = (x) => (Hh.parabola ? -harmonicBeta() * x : -2 * MORSE.D * MORSE.alpha * (Math.exp(-MORSE.alpha * x) - Math.exp(-2 * MORSE.alpha * x)));
  for (let left = tau; left > 1e-9;) {
    const h = Math.min(1 / 240, left), vHalf = Hh.v + (acc(Hh.x) * h) / 2;
    Hh.x += vHalf * h; Hh.v = vHalf + (acc(Hh.x) * h) / 2; left -= h;
  }
  if (!Number.isFinite(Hh.x) || Math.abs(Hh.x) > 3) resetBall();
}
function drawHarmonic(ctx) {
  const Hh = state.harm, E = levelEnergy(Hh.n), U = Hh.parabola ? harmonicU : morseU;
  const box = { x: 66, y: 48, w: 366, h: 404 }, xMin = -0.8, xMax = 1.3, eMax = 1.08;
  const X = (x) => box.x + ((x - xMin) / (xMax - xMin)) * box.w, Y = (e) => box.y + box.h - (e / eMax) * box.h;
  background(ctx, '简谐近似 · 势阱底部换成抛物线，能量只能一级一级地变');
  line(ctx, { x: box.x, y: box.y }, { x: box.x, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  line(ctx, { x: box.x, y: box.y + box.h }, { x: box.x + box.w, y: box.y + box.h }, 'rgba(151,184,205,.3)', 1);
  line(ctx, { x: box.x, y: Y(MORSE.D) }, { x: box.x + box.w, y: Y(MORSE.D) }, 'rgba(151,184,205,.3)', 1, [4, 5]);
  txt(ctx, '离解能 D', box.x + box.w, Y(MORSE.D) - 6, DIM, 12, 'right');
  txt(ctx, '位移 x', box.x + box.w, box.y + box.h + 18, DIM, 12, 'right');
  txt(ctx, '势能 U', box.x, box.y - 8, DIM, 12, 'left');
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y - 30, box.w, box.h + 30); ctx.clip();
  const toX = (x) => xMin + ((x - box.x) / box.w) * (xMax - xMin);
  curve(ctx, X(xMin), X(0.74), (x) => Y(harmonicU(toX(x))), AMBER, Hh.parabola ? 2.6 : 2, Hh.parabola ? [] : [7, 6]);
  curve(ctx, X(-0.72), X(xMax), (x) => Y(morseU(toX(x))), CYAN, Hh.parabola ? 1.6 : 2.6, Hh.parabola ? [5, 5] : []);
  ctx.restore();
  // 当前能级、转折点、小球
  const tp = Hh.parabola ? [-harmonicTurning(E), harmonicTurning(E)] : turningPoints(E), ey = Y(E);
  line(ctx, { x: box.x, y: ey }, { x: box.x + box.w, y: ey }, WHITE, 1.4, [6, 5]);
  txt(ctx, `E${'₀₁₂₃₄₅₆₇₈'[Hh.n]} = (${Hh.n} + ½) ħω = ${trim(E, 2)} D`, box.x + 8, ey - 8, WHITE, 12, 'left', 600);
  tp.forEach((x) => glowDot(ctx, { x: X(x), y: Y(U(x)) }, 4.5, AMBER, 'rgba(255,202,122,.2)'));
  const bx = clamp(Hh.x, xMin, xMax), by = Y(U(bx));
  line(ctx, { x: X(bx), y: by }, { x: X(bx), y: box.y + box.h }, 'rgba(244,247,250,.22)', 1, [2, 4]);
  glowDot(ctx, { x: X(bx), y: by }, 9, WHITE, 'rgba(244,247,250,.24)');
  txt(ctx, Hh.parabola ? '青色虚线：真实的原子间势能（Morse）' : '青色：真实的原子间势能（Morse）', box.x, box.y + box.h + 38, INK, 12);
  txt(ctx, Hh.parabola ? '琥珀：简谐近似 U ≈ ½βx²，小球在抛物线里运动' : '琥珀虚线：简谐近似 U ≈ ½βx²，β = U″(0)', box.x, box.y + box.h + 56, INK, 12);
  // 右：能级梯 εₙ = (n + ½)ħω，相邻能级间隔都是 ħω
  const { x0, x1 } = LADDER;
  for (let k = 0; k <= 8; k += 1) {
    const cur = k === Hh.n, col = cur ? CYAN : 'rgba(196,211,223,.35)';
    line(ctx, { x: x0, y: LY(k) }, { x: x1, y: LY(k) }, col, cur ? 3 : 1.2);
    txt(ctx, `n = ${k}`, x0 - 14, LY(k) + 4, cur ? CYAN : DIM, 12, 'right');
    txt(ctx, `${trim(levelEnergy(k), 2)} D`, x1 + 14, LY(k) + 4, cur ? CYAN : DIM, 12, 'left');
  }
  txt(ctx, '声子数 n', x0 - 14, LADDER.top - 24, DIM, 12, 'right'); txt(ctx, '能量 εₙ', x1 + 14, LADDER.top - 24, DIM, 12, 'left');
  glowDot(ctx, { x: (x0 + x1) / 2, y: LY(Hh.n) }, 8, CYAN, 'rgba(118,227,209,.3)');
  txt(ctx, '零点能 ½ħω', x0 + 12, LY(0) + 22, INK, 12);
  if (Hh.n < 8) { arrow(ctx, { x: 800, y: LY(Hh.n) }, { x: 800, y: LY(Hh.n + 1) }, AMBER, 2); txt(ctx, 'ħω', 810, (LY(Hh.n) + LY(Hh.n + 1)) / 2 + 4, AMBER, 12); }
  txt(ctx, '点一条能级，或者加减声子', x0, LADDER.bottom + 20, DIM, 12);
  // 下：一个简正模——所有原子同一个频率，整体相当于一个简谐振子
  const my = 466, ms = 44, mx = 500, t = state.t * OMEGA_VIS;
  line(ctx, { x: mx - 22, y: my }, { x: mx + ms * 7 + 22, y: my }, 'rgba(151,184,205,.22)', 1, [4, 6]);
  const mp = Array.from({ length: 8 }, (_, j) => ({ x: mx + ms * j, y: my - 16 * Math.cos((TAU / 8) * j - t) }));
  for (let j = 0; j < 7; j += 1) spring(ctx, mp[j], mp[j + 1], 'rgba(196,211,223,.45)');
  mp.forEach((p, j) => glowDot(ctx, p, j === 0 ? 6.5 : 5, j === 0 ? AMBER : WHITE, j === 0 ? 'rgba(255,202,122,.25)' : 'rgba(244,247,250,.13)'));
  txt(ctx, '一个简正模 = 一支格波 = 一个简谐振子：所有原子同一个频率', 490, 510, INK, 12);
}

// ---------- 推导闯关 ----------
const DERIVE = {
  mono: {
    title: '一维单原子链的色散关系', qid: 'latt-derive-mono', concept: '单原子链推导', pic: picMono,
    lines: [
      'm·d²uₙ/dt² = β(uₙ₊₁ + uₙ₋₁ − 2uₙ)',
      'uₙ = A·exp[i(qna − ωt)]',
      'mω² = β(2 − e^(−iqa) − e^(iqa)) = 2β(1 − cos qa)',
      'ω² = (4β/m)·sin²(qa/2)',
      '−π/a < q ≤ π/a',
      'q → 0：ω ≈ a√(β/m)·q',
      'q = π/a：ω = ωmax = 2√(β/m)'
    ],
    steps: [
      { prompt: '第 n 个原子（质量 m）只和左右两个最近邻相互作用，力常数 β。它的运动方程是：', options: [
        { t: 'm·d²uₙ/dt² = β(uₙ₊₁ + uₙ₋₁ − 2uₙ)', ok: true, why: '对。左边弹簧的形变是 uₙ₋₁ − uₙ，右边是 uₙ₊₁ − uₙ，两根弹簧的力加起来正好是这一项。' },
        { t: 'm·d²uₙ/dt² = β(uₙ₊₁ − uₙ₋₁)', why: '两根弹簧的形变分别是 uₙ₋₁ − uₙ 和 uₙ₊₁ − uₙ，相加是 uₙ₊₁ + uₙ₋₁ − 2uₙ，中间的 −2uₙ 不能丢。' },
        { t: 'm·d²uₙ/dt² = −βuₙ', why: '这是一端固定在墙上的弹簧。链上的原子连的是会动的邻居，不是墙。' }
      ] },
      { prompt: '所有原子以相同的频率振动，相邻原子依次差一个相位。代入什么样的试探解？', options: [
        { t: 'uₙ = A·exp[i(qna − ωt)]', ok: true, why: '对。第 n 个原子的平衡位置在 na，相位是 qna − ωt：相邻原子相差 qa，这就是一支格波。' },
        { t: 'uₙ = A·cos(ωt)，所有原子同步振动', why: '所有原子同步是 q = 0 的特例。一般情况相邻原子要差一个相位 qa。' },
        { t: 'uₙ = A·e⁻ⁿ·cos(ωt)', why: '振幅随 n 指数衰减不是链的自由振动解；它出现在频率超过 ωmax 的受迫振动里。' }
      ] },
      { prompt: '把试探解代入运动方程，整理后得到：', options: [
        { t: 'mω² = 2β(1 − cos qa)', ok: true, why: '对。e^(iqa) 与 e^(−iqa) 合并成 2cos qa。ω² 与 q 有关——这就是色散关系。' },
        { t: 'mω² = 2β·cos qa', why: '代进去是 mω² = β(2 − e^(−iqa) − e^(iqa))：先把两个指数合并成 2cos qa，再提出公因子 2。' },
        { t: 'mω = 2β(1 − cos qa)', why: '对时间求两次导数给出的是 −ω²，左边应当是 ω 的平方。' }
      ] },
      { prompt: '用 1 − cos θ = 2sin²(θ/2) 化简，得到：', options: [
        { t: 'ω² = (4β/m)·sin²(qa/2)', ok: true, why: '对。写成这个形式，最大值一眼就能看出来：sin² 最大是 1。' },
        { t: 'ω² = (2β/m)·cos²(qa/2)', why: '1 − cos qa = 2sin²(qa/2)，是正弦的平方，不是余弦。' },
        { t: 'ω = (4β/m)·sin²(qa/2)', why: '左边是 ω²，别把平方漏掉。' }
      ] },
      { prompt: 'q 取哪些值才有意义？第一布里渊区怎么定：', options: [
        { t: '−π/a < q ≤ π/a：q 与 q + 2π/a 给出同一组原子位移', ok: true, why: '对。原子只处在 na 这些位置上，q 换成 q + 2π/a 后相位多走 2π 的整数倍，位移完全一样（就是「两种波长」那个实验）。' },
        { t: 'q 可以取任意实数，不需要限制', why: 'q 和 q + 2π/a 描述的是同一个振动，不限制的话同一个振动会被重复计数。' },
        { t: '−2π/a < q ≤ 2π/a', why: 'q 的周期是 2π/a，取连续的一段就够了：从 −π/a 到 π/a，宽度正好是 2π/a。' }
      ] },
      { prompt: '长波极限 q → 0（波长比晶格常数大得多）：', options: [
        { t: 'ω ≈ a√(β/m)·q，ω 与 q 成正比，斜率是声速', ok: true, why: '对。qa/2 很小时 sin(qa/2) ≈ qa/2，ω² ≈ βa²q²/m。这时看不出原子的离散性，和连续介质里的声波一样。' },
        { t: 'ω ≈ 2√(β/m)，与 q 无关', why: '那是 q = π/a 的短波极限。' },
        { t: 'ω ∝ q²', why: 'ω = 2√(β/m)·|sin(qa/2)| ≈ 2√(β/m)·(qa/2) = a√(β/m)·q，是线性的。' }
      ] },
      { prompt: '短波极限 q = π/a（布里渊区边界）：', options: [
        { t: 'ω = ωmax = 2√(β/m)；相邻原子反相，群速度为 0', ok: true, why: '对。sin(π/2) = 1 给出最高频率；qa = π 说明相邻原子相位差 180°，形成驻波，能量不再往前传。' },
        { t: 'ω = 0；相邻原子同相', why: '同相（q = 0）是长波极限，那里 ω = 0。' },
        { t: 'ω = √(β/m)；波长 λ = 4a', why: 'λ = 2a 才是区边界。把 q = π/a 代入 ω = 2√(β/m)·|sin(qa/2)|，得 2√(β/m)。' }
      ] }
    ]
  },
  di: {
    title: '一维双原子链的色散关系', qid: 'latt-derive-di', concept: '双原子链推导', pic: picDi,
    lines: [
      'm·d²u₂ₙ/dt² = β(u₂ₙ₊₁ + u₂ₙ₋₁ − 2u₂ₙ)，M·d²u₂ₙ₊₁/dt² = β(u₂ₙ₊₂ + u₂ₙ − 2u₂ₙ₊₁)',
      'u₂ₙ = A·e^{i(2nqa − ωt)}，u₂ₙ₊₁ = B·e^{i[(2n+1)qa − ωt]}',
      '(2β − mω²)A − 2β·cos(qa)·B = 0，(2β − Mω²)B − 2β·cos(qa)·A = 0',
      'ω² = β(m+M)/(mM)·[1 ± √(1 − 4mM·sin²(qa)/(m+M)²)]',
      '−π/2a < q ≤ π/2a',
      'q = ±π/2a：ω₊ = √(2β/m)（B = 0），ω₋ = √(2β/M)（A = 0）',
      '√(2β/M) ~ √(2β/m)：频率隙，带通滤波器'
    ],
    steps: [
      { prompt: '两种原子交替排列（最近邻间距 a，质量分别为 m 和 M）。运动方程是：', options: [
        { t: '两套方程：m·d²u₂ₙ/dt² = β(u₂ₙ₊₁ + u₂ₙ₋₁ − 2u₂ₙ)，M·d²u₂ₙ₊₁/dt² = β(u₂ₙ₊₂ + u₂ₙ − 2u₂ₙ₊₁)', ok: true, why: '对。偶数号是质量 m 的原子、奇数号是质量 M 的原子。每个原子同样只受左右两个邻居的作用，但两套方程里的惯性不同。' },
        { t: '和单原子链完全一样，只有一套方程', why: '两种原子的质量不同，惯性不同，必须各写一套方程。' },
        { t: '把两个原子当成一个整体，只写一个方程', why: '两种原子可以各自动（振幅不同，甚至反相），不能当成一个刚性的整体。' }
      ] },
      { prompt: '试探解怎么设？', options: [
        { t: 'u₂ₙ = A·exp[i(2nqa − ωt)]，u₂ₙ₊₁ = B·exp[i((2n+1)qa − ωt)]', ok: true, why: '对。同一个 q、同一个 ω，但两种原子各有自己的振幅 A 和 B。' },
        { t: '两种原子的振幅、相位都相同：u₂ₙ = u₂ₙ₊₁ = A·exp[i(2nqa − ωt)]', why: '这是 B = A、同相的特例（长波声学支）。一般情况两种原子的振幅并不相等。' },
        { t: '两种原子各用一个新的频率：ω₁ 和 ω₂', why: '一支格波里所有原子以同一个频率振动，不同的只是振幅和相位。' }
      ] },
      { prompt: '代入后得到两个关于 A、B 的线性方程：', options: [
        { t: '(2β − mω²)A − 2β·cos(qa)·B = 0，(2β − Mω²)B − 2β·cos(qa)·A = 0', ok: true, why: '对。两式相除得 B/A = (2β − mω²)/(2β cos qa)：两种原子的振幅比由此确定。' },
        { t: 'A − B = 0，A + B = 0', why: '那是区边界上两种极限情形的特例，不是一般方程。' },
        { t: 'mω²A = βB，Mω²B = βA', why: '每个原子有两个邻居，耦合项带的是 2cos(qa) 因子，并且每个方程里都有 −2βA 或 −2βB 这一项。' }
      ] },
      { prompt: 'A、B 要有非零解，系数行列式必须等于零。解出 ω²：', options: [
        { t: 'ω² = β(m+M)/(mM)·[1 ± √(1 − 4mM·sin²(qa)/(m+M)²)]', ok: true, why: '对。正负号给出两支：声学支和光学支。' },
        { t: 'ω² = (4β/m)·sin²(qa/2)，和单原子链一样', why: '这是单原子链的结果。行列式里出现 m 和 M 两个质量，结果一定同时含 m 和 M。' },
        { t: 'ω² = β(m+M)/(mM)·[1 ± √(1 + 4mM·sin²(qa)/(m+M)²)]', why: '根号里是 1 减去这一项，所以根号里的值不超过 1。' }
      ] },
      { prompt: '双原子链的第一布里渊区是：', options: [
        { t: '−π/2a < q ≤ π/2a，因为链的周期是 2a', ok: true, why: '对。周期从 a 变成 2a，布里渊区缩小一半；作为补偿，每个 q 对应两支格波，独立的格波总数不变。' },
        { t: '−π/a < q ≤ π/a，和单原子链一样', why: '一个原胞里有两个原子，周期是 2a，布里渊区的宽度是 2π/(2a) = π/a。' },
        { t: '−2π/a < q ≤ 2π/a', why: '双原子链的周期是 2a，布里渊区宽度 2π/(2a) = π/a，从 −π/2a 到 π/2a。' }
      ] },
      { prompt: '区边界 q = ±π/2a 处，两支的频率和原子的运动是：', options: [
        { t: '光学支 ω₊ = √(2β/m)：重原子静止；声学支 ω₋ = √(2β/M)：轻原子静止', ok: true, why: '对。cos(qa) = 0 让一种原子的振幅变成 0：光学支频率高，是轻原子在动；声学支频率低，是重原子在动。' },
        { t: '两支在这里合并，频率相等', why: '只有 M = m 时两支才接上；质量不同时中间隔着一个频率隙。' },
        { t: '光学支是重原子在动，声学支是轻原子在动', why: '反了：频率高的那一支由轻原子贡献（√(2β/m) 里是 m）。' }
      ] },
      { prompt: '√(2β/M) 与 √(2β/m) 之间是一段频率隙。这对链的振动意味着什么？', options: [
        { t: '隙内的频率不能在链中传播：这种链是一个带通滤波器', ok: true, why: '对。只有两段频率能通过，中间被隔开——上面的「滤波器」实验可以亲手验证。M = m 时隙闭合，退化成单原子链。' },
        { t: '隙内的频率传得最快', why: '正好相反：隙内的振动传不动，振幅按指数衰减。' },
        { t: '隙内原子完全不动', why: '靠近驱动源的地方仍在振动，只是传不远：波数是复数，振幅指数衰减。' }
      ] }
    ]
  }
};
function drawDerive(ctx) {
  const d = state.dv, spec = DERIVE[d.track], last = spec.lines.length - 1, done = !!d.finished[d.track];
  const doneLine = done ? last : d.solved ? Math.min(d.step, last) : d.step - 1;
  background(ctx, `推导闯关 · ${spec.title}`);
  for (let i = 0; i <= doneLine && i <= last; i += 1) {
    const newest = i === doneLine;
    txt(ctx, `${circ(i)}  ${spec.lines[i]}`, 40, 62 + i * 25, newest ? CYAN : INK, 14, 'left', newest ? 600 : 400);
  }
  if (doneLine < 0) txt(ctx, '第一步：在右边的三个选项里选一个，推对了就记在这里', 40, 62, DIM, 12);
  spec.pic(ctx, clamp(d.step, 0, last));
}
function picMono(ctx, step) {
  const t = state.t * 1.6, y = 404, sp = 76, x0 = 128, n = 9, box = { x: 270, y: 268, w: 440, h: 186 };
  const cap = (s) => txt(ctx, s, 60, 508, INK, 12);
  if (step === 0) {
    const u = [0, 0.45, 1, 0.45, -0.6, -1, -0.45, 0.7, 0.2], k = 4;
    const pts = miniChain(ctx, { x0, y: y - 32, sp, n, amp: 64, u: (j) => u[j] }), yc = y - 32;
    arrow(ctx, { x: pts[k].x - 12, y: pts[k].y }, { x: pts[k].x - 12, y: pts[k].y - (u[k - 1] - u[k]) * 46 }, BLUE, 2.5);
    arrow(ctx, { x: pts[k].x + 12, y: pts[k].y }, { x: pts[k].x + 12, y: pts[k].y - (u[k + 1] - u[k]) * 46 }, AMBER, 2.5);
    [k - 1, k, k + 1].forEach((j, i) => txt(ctx, ['n − 1', 'n', 'n + 1'][i], pts[j].x, yc + 84, INK, 12, 'center'));
    txt(ctx, '左边弹簧的力', 760, 300, BLUE, 12); txt(ctx, '右边弹簧的力', 760, 322, AMBER, 12);
    cap('第 n 个原子受两根弹簧：左边的力 ∝ uₙ₋₁ − uₙ，右边的力 ∝ uₙ₊₁ − uₙ，合起来就是 β(uₙ₊₁ + uₙ₋₁ − 2uₙ)');
  } else if (step === 1) {
    const q = TAU / 6;
    const pts = miniChain(ctx, { x0, y: y - 32, sp, n, amp: 68, u: (j) => Math.cos(q * j - t) }), yc = y - 32;
    arrow(ctx, { x: pts[0].x - 18, y: yc }, { x: pts[0].x - 18, y: pts[0].y }, CYAN, 2);
    txt(ctx, 'A', pts[0].x - 30, yc - 26, CYAN, 13, 'right', 600);
    cap('uₙ = A·exp[i(qna − ωt)]：所有原子同一个 ω，相邻原子的相位差是 qa');
  } else if (step === 2 || step === 3) {
    const b = miniBands(ctx, box, 'mono');
    if (step === 3) { glowDot(ctx, { x: b.X(-PI), y: b.Y(2) }, 6, AMBER, 'rgba(255,202,122,.25)'); glowDot(ctx, { x: b.X(PI), y: b.Y(2) }, 6, AMBER, 'rgba(255,202,122,.25)'); }
    cap(step === 2 ? '代进去以后 ω 和 q 联系在一起了：mω² = 2β(1 − cos qa)' : 'q = ±π/a 时最高：ωmax = 2√(β/m)；曲线关于 q = 0 对称，而且是周期性的');
  } else if (step === 4) {
    const q = TAU / 6, q2 = q + TAU, om = monoOmega(q), amp = 44;
    curve(ctx, x0 - 30, x0 + sp * (n - 1) + 30, (x) => y - amp * Math.cos(q2 * ((x - x0) / sp) - om * t), AMBER, 1.8);
    curve(ctx, x0 - 30, x0 + sp * (n - 1) + 30, (x) => y - amp * Math.cos(q * ((x - x0) / sp) - om * t), CYAN, 1.8);
    for (let j = 0; j < n; j += 1) glowDot(ctx, { x: x0 + sp * j, y: y - amp * Math.cos(q * j - om * t) }, 6.5, WHITE, 'rgba(244,247,250,.13)');
    txt(ctx, '青色：q', 760, 300, CYAN, 12); txt(ctx, '琥珀：q + 2π/a', 760, 322, AMBER, 12);
    cap('q 与 q + 2π/a 描述同一组原子位移，所以只取 −π/a < q ≤ π/a（第一布里渊区）');
  } else if (step === 5) {
    miniChain(ctx, { x0: 72, y: 380, sp: 44, n: 8, amp: 34, u: (j) => Math.cos((TAU / 30) * j - t) });
    const b = miniBands(ctx, { x: 470, y: 262, w: 370, h: 186 }, 'mono');
    for (const s of [-1, 1]) line(ctx, { x: b.X(0), y: b.Y(0) }, { x: b.X(s * 0.9), y: b.Y(0.9) }, AMBER, 2, [5, 4]);
    cap('q → 0：所有原子几乎同相，像连续介质里的声波，ω ≈ a√(β/m)·q（琥珀虚线）');
  } else {
    miniChain(ctx, { x0: 72, y: 380, sp: 44, n: 8, amp: 38, u: (j) => (j % 2 ? -1 : 1) * Math.cos(t) });
    const b = miniBands(ctx, { x: 470, y: 262, w: 370, h: 186 }, 'mono');
    glowDot(ctx, { x: b.X(-PI), y: b.Y(2) }, 6, AMBER, 'rgba(255,202,122,.25)'); glowDot(ctx, { x: b.X(PI), y: b.Y(2) }, 6, AMBER, 'rgba(255,202,122,.25)');
    cap('q = π/a：相邻原子反相（λ = 2a），ω = ωmax = 2√(β/m)，是一支驻波');
  }
}
function picDi(ctx, step) {
  const t = state.t * 1.6, y = 404, sp = 62, x0 = 120, n = 12, box = { x: 270, y: 268, w: 440, h: 186 };
  const cap = (s) => txt(ctx, s, 60, 508, INK, 12);
  if (step === 0) {
    const u = [0.2, 0.9, 0.3, -0.5, -1, -0.2, 0.8, 0.1, -0.7, -0.3, 0.6, 0];
    const pts = miniChain(ctx, { x0, y: y - 32, sp, n, amp: 60, heavy: true, u: (j) => u[j] });
    for (const k of [4, 5]) {
      arrow(ctx, { x: pts[k].x - 10, y: pts[k].y }, { x: pts[k].x - 10, y: pts[k].y - (u[k - 1] - u[k]) * 38 }, BLUE, 2.2);
      arrow(ctx, { x: pts[k].x + 10, y: pts[k].y }, { x: pts[k].x + 10, y: pts[k].y - (u[k + 1] - u[k]) * 38 }, AMBER, 2.2);
    }
    txt(ctx, 'm', pts[4].x, pts[4].y - 54, CYAN, 13, 'center', 600);
    txt(ctx, 'M', pts[5].x, pts[5].y + 60, AMBER, 13, 'center', 600);
    cap('偶数号原子质量 m、奇数号质量 M：各写一套方程，每个原子都只受左右两个邻居的作用');
  } else if (step === 1) {
    const q = TAU / 10, pts = miniChain(ctx, { x0, y: y - 32, sp, n, amp: 68, heavy: true, u: (j) => (j % 2 ? 0.6 : 1) * Math.cos(q * j - t) }), yc = y - 32;
    txt(ctx, 'A', pts[0].x, yc - 84, CYAN, 13, 'center', 600);
    txt(ctx, 'B', pts[1].x, yc + 84, AMBER, 13, 'center', 600);
    cap('同一个 q、同一个 ω，两种原子各有一个振幅：A（轻原子）和 B（重原子）');
  } else if (step === 2 || step === 3) {
    miniBands(ctx, box, 'di', 2, { gap: step === 3 });
    cap(step === 2 ? '两个方程里有 A 和 B 两个未知量，它们要有非零解，系数行列式必须等于 0' : '行列式 = 0 解出两支：青色声学支、琥珀光学支，中间是频率隙');
  } else if (step === 4) {
    const b = miniBands(ctx, box, 'di', 2);
    for (const s of [-1, 1]) line(ctx, { x: b.X(s * b.qMax), y: box.y }, { x: b.X(s * b.qMax), y: box.y + box.h }, 'rgba(244,247,250,.5)', 1, [4, 4]);
    cap('周期是 2a：第一布里渊区缩小到 −π/2a ~ π/2a；作为补偿，每个 q 对应两支格波');
  } else if (step === 5) {
    miniChain(ctx, { x0: 92, y, sp: 36, n: 8, amp: 40, heavy: true, u: (j) => (j % 2 ? 0 : 1) * Math.cos(t) });
    miniChain(ctx, { x0: 500, y, sp: 36, n: 8, amp: 40, heavy: true, u: (j) => (j % 2 ? 1 : 0) * Math.cos(t) });
    txt(ctx, '光学支 ω₊ = √(2β/m)', 92, 300, AMBER, 12); txt(ctx, '轻原子在动，重原子静止', 92, 322, INK, 12);
    txt(ctx, '声学支 ω₋ = √(2β/M)', 500, 300, CYAN, 12); txt(ctx, '重原子在动，轻原子静止', 500, 322, INK, 12);
    cap('cos(qa) = 0 让一种原子的振幅变成 0：频率高的一支由轻原子贡献');
  } else {
    miniBands(ctx, box, 'di', 2, { gap: true });
    txt(ctx, '通带', 760, 300, CYAN, 12); txt(ctx, '阻带（频率隙）', 760, 322, RED, 12);
    cap('频率隙 √(2β/M) ~ √(2β/m)：这段频率的振动传不动，所以双原子链是带通滤波器');
  }
}

// ---------- 布里渊区：数一数常规立方胞里有几个倒格点 ----------
const BZ_NAMES = { sc: '简单立方', bcc: '体心立方', fcc: '面心立方' }, BZ_RECIP = { sc: '简单立方', bcc: '面心立方', fcc: '体心立方' };
const BZ_KIND = { corner: ['角上的点', '8 个 × ⅛ = 1', 1], face: ['面心的点', '6 个 × ½ = 3', 3], body: ['体心的点', '1 个 × 1 = 1', 1] };
const BZ_V = { cx: 240, top: 104, ex: 150, dy: 48, h: 156 };
const bzPoint = (u, v, w) => ({ x: BZ_V.cx + u * BZ_V.ex - v * BZ_V.ex, y: BZ_V.top + (u + v) * BZ_V.dy + w * BZ_V.h });
// 三类点的位置：角上 8 个、面心 6 个、体心 1 个。back = true 的点被立方体挡住，只画虚线圈
function bzSites(kinds) {
  const out = [], P = (u, v, w) => bzPoint(u, v, w), mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  if (kinds.includes('corner')) for (let u = 0; u < 2; u += 1) for (let v = 0; v < 2; v += 1) for (let w = 0; w < 2; w += 1) out.push({ kind: 'corner', p: P(u, v, w), back: u === 0 && v === 0 && w === 1 });
  if (kinds.includes('face')) {
    out.push({ kind: 'face', p: mid(P(0, 0, 0), P(1, 1, 0)), back: false });            // 顶面
    out.push({ kind: 'face', p: mid(P(0, 0, 1), P(1, 1, 1)), back: true });             // 底面
    out.push({ kind: 'face', p: mid(P(1, 0, 0), P(1, 1, 1)), back: false });            // 前右面
    out.push({ kind: 'face', p: mid(P(0, 1, 0), P(1, 1, 1)), back: false });            // 前左面
    out.push({ kind: 'face', p: mid(P(0, 0, 0), P(0, 1, 1)), back: true });             // 后面
    out.push({ kind: 'face', p: mid(P(0, 0, 0), P(1, 0, 1)), back: true });             // 另一个后面
  }
  if (kinds.includes('body')) out.push({ kind: 'body', p: P(0.5, 0.5, 0.5), back: true });
  return out;
}
function drawBzvol(ctx) {
  const B = state.bz, cell = reciprocalCell(B.type), kinds = cell.groups.map((g) => g.kind), sites = bzSites(kinds);
  const shown = B.reveal || kinds.every((k) => B.counted[k]), P = (u, v, w) => bzPoint(u, v, w);
  const poly = (pts, fill) => { ctx.save(); ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); ctx.fill(); ctx.restore(); };
  background(ctx, '布里渊区 · 先数一数：倒格子的常规立方胞里有几个倒格点？');
  poly([P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0)], 'rgba(118,227,209,.07)');                      // 顶面
  poly([P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 0, 1)], 'rgba(255,255,255,.035)');   // 两个前面的轮廓
  [[P(0, 0, 0), P(0, 0, 1)], [P(0, 0, 1), P(1, 0, 1)], [P(0, 0, 1), P(0, 1, 1)]].forEach(([a, b]) => line(ctx, a, b, 'rgba(151,184,205,.28)', 1.4, [4, 5]));   // 被挡住的三条棱
  [[P(0, 0, 0), P(1, 0, 0)], [P(0, 0, 0), P(0, 1, 0)], [P(1, 0, 0), P(1, 1, 0)], [P(0, 1, 0), P(1, 1, 0)], [P(1, 0, 0), P(1, 0, 1)], [P(0, 1, 0), P(0, 1, 1)], [P(1, 1, 0), P(1, 1, 1)], [P(1, 0, 1), P(1, 1, 1)], [P(0, 1, 1), P(1, 1, 1)]].forEach(([a, b]) => line(ctx, a, b, 'rgba(196,211,223,.75)', 1.4));
  sites.forEach((s) => {
    const col = s.kind === 'corner' ? CYAN : s.kind === 'face' ? AMBER : PURPLE, r = s.kind === 'body' ? 10 : 9;
    if (s.back && !shown && !B.counted[s.kind]) { ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(s.p.x, s.p.y, r, 0, TAU); ctx.stroke(); ctx.restore(); }
    else if (shown || B.counted[s.kind]) glowDot(ctx, s.p, r, col, s.kind === 'corner' ? 'rgba(118,227,209,.28)' : s.kind === 'face' ? 'rgba(255,202,122,.28)' : 'rgba(191,156,255,.32)');
    else { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.p.x, s.p.y, r, 0, TAU); ctx.stroke(); ctx.restore(); }
  });
  txt(ctx, `${BZ_NAMES[B.type]}晶体的倒格子是${BZ_RECIP[B.type]}，常规立方胞的边长是 ${cell.side === 2 * PI ? '2π/a' : '4π/a'}`, 40, 58, INK, 13, 'left', 600);
  txt(ctx, shown ? `数完了：一共 ${trim(cell.points)} 个倒格点，每个布里渊区分到 1 个` : '点一下空心圈：这一类点一起算进来', 40, 400, shown ? CYAN : INK, 12, 'left', shown ? 600 : 400);
  txt(ctx, '虚线圈是被立方体挡住的点，同样算数', 40, 428, DIM, 12);
  // 右：数数账本，数完了再走两条路算布里渊区的体积
  let y = 100;
  txt(ctx, '数数账本', 480, y, INK, 13, 'left', 600); y += 40;
  cell.groups.forEach((g) => {
    const info = BZ_KIND[g.kind], on = shown || !!B.counted[g.kind];
    txt(ctx, on ? '✓' : '？', 480, y, on ? CYAN : DIM, 14, 'left', 700);
    txt(ctx, `${info[0]}　${on ? info[1] : '＿＿＿＿＿＿'}`, 510, y, on ? INK : DIM, 12);
    y += 40;
  });
  y += 8;
  txt(ctx, shown ? `常规胞里一共 ${trim(cell.points)} 个倒格点` : '还有没点的：把每一类都点一遍', 480, y, shown ? CYAN : INK, 13, 'left', 600); y += 48;
  if (shown) {
    const omega = cellVolume(primitiveVectors(B.type, 1)), k = trim(bzVolume(B.type) / PI ** 3);
    txt(ctx, '第一条路：数格点', 480, y, INK, 12, 'left', 600); y += 30;
    txt(ctx, `常规胞体积 ${trim(cell.volume / PI ** 3)} π³/a³ ÷ ${trim(cell.points)} 个点 = ${k} π³/a³`, 480, y, INK, 12); y += 40;
    txt(ctx, '第二条路：倒格子原胞的体积', 480, y, INK, 12, 'left', 600); y += 30;
    txt(ctx, `原胞体积 Ω = ${omega === 1 ? 'a³' : `a³/${trim(1 / omega)}`}，(2π)³/Ω = ${trim((TAU ** 3 / omega) / PI ** 3)} π³/a³`, 480, y, INK, 12); y += 40;
    txt(ctx, '两条路一样：布里渊区的体积 = (2π)³/Ω', 480, y, CYAN, 13, 'left', 600);
  }
}
function tapBzSite(pt) {
  const B = state.bz, site = bzSites(reciprocalCell(B.type).groups.map((g) => g.kind)).find((s) => Math.hypot(s.p.x - pt.x, s.p.y - pt.y) <= 22);
  if (!site || B.counted[site.kind]) return false;
  B.counted[site.kind] = true;
  B.reveal = false;
  apply(); labTouch('c3-11');
  return true;
}

// ---------- 长光学波：黄昆方程 ----------
function huangState() {
  const Hh = state.huang, p = { ...HUANG, Z: Hh.Z, epsInf: Hh.eps }, s = huangSummary(p), mu = reducedMass(p.M, p.m), long = Hh.pol === 'long';
  const u = Hh.W / Math.sqrt(mu * p.Omega), Pion = ionicPolarization(u, p), E = depolarizationField(Pion, long, p);
  return { p, s, mu, u, up: (p.m * u) / (p.M + p.m), um: (-p.M * u) / (p.M + p.m), Pion, E, Ptot: s.b21 * Hh.W + s.b22 * E, direct: opticalDirect(p), om: long ? s.wLO : s.wTO };
}
function drawHuang(ctx) {
  const Hh = state.huang, { s, u, up, um, Pion, E, Ptot, direct, om } = huangState(), long = Hh.pol === 'long', ph = Math.cos(state.t * 2.2 * (om / s.wTO));
  background(ctx, '长光学波 · 黄昆方程：离子怎么振，电场怎么来');
  txt(ctx, long ? '纵波：离子的位移沿着链 → 产生极化，还伴随一个退极化电场' : '横波：离子的位移垂直于链 → 有极化，没有退极化电场（E = 0）', 40, 58, INK, 13, 'left', 600);
  // 上：离子链。长光学波里正负离子反向振动，原胞的质心不动（M·u₊ = −m·u₋）
  const cw = 100, left = 64, base = 150, sc = 34;
  line(ctx, { x: left - 24, y: base }, { x: left + cw * 8 + 10, y: base }, 'rgba(151,184,205,.25)', 1, [4, 6]);
  for (let c = 0; c < 8; c += 1) {
    for (const [off, du, col, r, sign] of [[24, up, AMBER, 10, '+'], [72, um, CYAN, 7, '−']]) {
      const rest = { x: left + cw * c + off, y: base }, d = du * sc * ph, pt = long ? { x: rest.x + d, y: base } : { x: rest.x, y: base - d };
      if (Math.abs(du * sc) > 3) arrow(ctx, rest, pt, col, 1.6);
      glowDot(ctx, pt, r, col, col === AMBER ? 'rgba(255,202,122,.22)' : 'rgba(118,227,209,.22)');
      txt(ctx, sign, pt.x, base + r + 18, col, 12, 'center', 700);
    }
  }
  txt(ctx, `W = √(μ/Ω)·u = ${trim(Hh.W, 2)}　　u = x₊ − x₋ = ${trim(u, 3)}　　质心不动：M·u₊ = −m·u₋`, 40, 200, INK, 12);
  // 中：极化 P 与退极化电场 E（纵波才有，方向和 P 相反）
  const ay = 272, sx0 = 150, sx1 = 730;
  ctx.save(); ctx.strokeStyle = 'rgba(151,184,205,.4)'; ctx.lineWidth = 1; ctx.strokeRect(sx0, ay - 40, sx1 - sx0, 80); ctx.restore();
  for (let i = 0; i < 6; i += 1) {
    const x = sx0 + 48 + i * 110;
    if (Math.abs(Ptot) > 0.02) arrow(ctx, { x, y: ay - 10 }, { x: x + 38 * Math.tanh(Ptot), y: ay - 10 }, PURPLE, 2.4);
    if (long && Math.abs(E) > 0.02) arrow(ctx, { x, y: ay + 16 }, { x: x + 38 * Math.tanh(E), y: ay + 16 }, AMBER, 2);
  }
  if (long && Math.abs(Ptot) > 0.02) {
    txt(ctx, Ptot > 0 ? '+' : '−', sx1 + 16, ay + 5, AMBER, 15, 'center', 700);
    txt(ctx, Ptot > 0 ? '−' : '+', sx0 - 16, ay + 5, CYAN, 15, 'center', 700);
  }
  txt(ctx, `紫色箭头：极化 P = b₂₁W + b₂₂E = ${signed(Ptot, 3)}`, 40, 224, PURPLE, 12, 'left', 600);
  txt(ctx, long ? `琥珀箭头：退极化场 E = −P离/ε∞ = ${signed(E, 3)}，方向和 P 相反` : '横向的极化没有配套的电场：E = 0', 40, 338, long ? AMBER : INK, 12);
  // 左下：两种长光学波的频率。白点是直接解离子牛顿方程的结果，和黄昆方程对得上
  const bx = 70, bw = 236, wTop = 2.8;                         // 条的长度留出余量：数值不和右边的公式打架
  txt(ctx, '两种长光学波的频率', 40, 372, INK, 12, 'left', 600);
  [['横光学波 ω_TO', s.wTO, CYAN, direct.wTO], ['纵光学波 ω_LO', s.wLO, AMBER, direct.wLO]].forEach(([name, w, col, d], i) => {
    const y = 402 + i * 50;
    txt(ctx, name, bx, y + 4, col, 12);
    ctx.fillStyle = col; ctx.fillRect(bx + 118, y - 9, (Math.min(w, wTop) / wTop) * bw, 18);
    glowDot(ctx, { x: bx + 118 + (Math.min(d, wTop) / wTop) * bw, y }, 4, WHITE, 'rgba(244,247,250,.5)');
    txt(ctx, trim(w, 3), bx + 118 + (Math.min(w, wTop) / wTop) * bw + 12, y + 4, col, 13, 'left', 600);
  });
  txt(ctx, '白点：直接解离子的牛顿方程得到的同一个频率', 40, 504, DIM, 12);
  // 右下：黄昆方程本身
  const ex = 530;
  txt(ctx, '黄昆方程', ex, 372, INK, 13, 'left', 600);
  txt(ctx, 'Ẇ = b₁₁W + b₁₂E', ex, 402, WHITE, 14, 'left', 600);
  txt(ctx, `b₁₁ = −ω_TO² = ${trim(s.b11, 3)}　b₁₂ = Z/√(μΩ) = ${trim(s.b12, 3)}`, ex, 424, INK, 12);
  txt(ctx, 'P = b₂₁W + b₂₂E', ex, 452, WHITE, 14, 'left', 600);
  txt(ctx, `b₂₁ = ${trim(s.b21, 3)}　b₂₂ = ε∞ − 1 = ${trim(s.b22, 3)}`, ex, 474, INK, 12);
  txt(ctx, 'b₁₂ = b₂₁：来自同一个有效电荷 Z', ex, 500, CYAN, 12);
}

// ---------- 振动谱的实验测定 ----------
const PROBE_BOX = { x: 60, y: 84, w: 380, h: 280 }, PROBE_W = 50;
const PROBE_NOTE = {
  neutron: ['中子非弹性散射：最有效', ['中子的能量和波数都跟声子差不多：', '散射前后能量、动量变了多少，都量得出来。', '局限：有的原子核对中子有很强的俘获能力。']],
  xray: ['X 射线：动量够，能量差太多', ['波数够大，可能量（几 keV）是声子的上百万倍：', '散射前后的能量变化只有百万分之几，分辨不出。']],
  light: ['可见光：只能碰到 q ≈ 0 的声子', ['能量变化看得清，可波数只有 10⁻³ Å⁻¹，', '连布里渊区的边都摸不到，只能测 q ≈ 0 的声子：', '喇曼散射测光学声子，布里渊散射测声学声子。']]
};
const supDigit = (n) => String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d]);
// 不小于 0.01 的数直接写出来，再小的才用科学记数法
function sci(x, d = 2) {
  const a = Math.abs(x);
  if (!(a > 0)) return '0';
  if (a >= 0.01) return trim(x, d);
  const e = Math.floor(Math.log10(a));
  return `${(x / 10 ** e).toFixed(d)}×10${supDigit(e)}`;
}
// 探针的能量用它顺手的单位：中子 meV、X 射线 keV、可见光 eV。声子的能量始终用 meV
const probeE = (probe, E) => (probe === 'xray' ? `${trim(E / 1000, E >= 1e6 ? 3 : 2)} keV` : probe === 'light' ? `${trim(E / 1000, 3)} eV` : `${trim(E, 1)} meV`);
const pctTxt = (x, d = 1) => `${trim(100 * x, d)}%`;
function probeState() {
  const R = state.probe, E = probeEnergy(R.kind, R.E), q = chainQMax() * R.q;
  return { R, cfg: PROBES[R.kind], E, q, r: bestScatter(R.kind, E, q, R.branch), frac: reachableFraction(R.kind, E, R.branch, undefined, 600) };
}
function drawProbe(ctx) {
  const { R, cfg, E, q, r, frac } = probeState(), qM = chainQMax(), box = PROBE_BOX;
  const X = (qq) => box.x + (qq / qM) * box.w, Y = (w) => box.y + box.h - (w / PROBE_W) * box.h, inv = (sx) => ((sx - box.x) / box.w) * qM;
  background(ctx, '实验测定 · 用哪一种探针去碰晶格，才量得出格波的频率和波数？');
  txt(ctx, 'ħω（meV）', box.x, 52, DIM, 12);
  txt(ctx, `要测的声子：q = ${trim(q, 3)} Å⁻¹，${R.branch === 'acoustic' ? '声学支' : '光学支'}，ħω = ${trim(r.hw, 1)} meV`, box.x, 72, INK, 12);
  frame(ctx, box);
  curve(ctx, box.x, box.x + box.w, (sx) => Y(chainPhonon(inv(sx), 'acoustic')), 'rgba(118,227,209,.32)', 2);
  curve(ctx, box.x, box.x + box.w, (sx) => Y(chainPhonon(inv(sx), 'optical')), 'rgba(255,202,122,.32)', 2);
  const reach = (branch, col) => {                        // 这份探针碰得到的 q：加粗
    for (let i = 2; i <= 60; i += 1) if (bestScatter(R.kind, E, (qM * i) / 60, branch).ok) line(ctx, { x: X((qM * (i - 1)) / 60), y: Y(chainPhonon((qM * (i - 1)) / 60, branch)) }, { x: X((qM * i) / 60), y: Y(chainPhonon((qM * i) / 60, branch)) }, col, 5);
  };
  reach('acoustic', CYAN); reach('optical', AMBER);
  line(ctx, { x: X(q), y: box.y }, { x: X(q), y: box.y + box.h }, 'rgba(244,247,250,.6)', 1.2, [5, 4]);
  glowDot(ctx, { x: X(q), y: Y(r.hw) }, 7, WHITE, 'rgba(244,247,250,.35)');
  txt(ctx, '声学支', box.x + box.w - 10, Y(25) + 24, CYAN, 12, 'right', 600);
  txt(ctx, '光学支', box.x + box.w - 10, Y(35) - 16, AMBER, 12, 'right', 600);
  for (const w of [25, 50]) { line(ctx, { x: box.x - 5, y: Y(w) }, { x: box.x, y: Y(w) }, 'rgba(151,184,205,.5)', 1); txt(ctx, String(w), box.x - 10, Y(w) + 4, DIM, 12, 'right'); }
  txt(ctx, '0', box.x, box.y + box.h + 22, DIM, 12, 'center'); txt(ctx, `${trim(qM, 3)} Å⁻¹`, box.x + box.w, box.y + box.h + 22, DIM, 12, 'center');
  txt(ctx, '粗线：这份探针碰得到的 q　细线：碰不到的', box.x + box.w, box.y + box.h + 44, INK, 12, 'right');
  // 右：散射三角形 k⃗_i = k⃗_f + Q⃗（Q⃗ = q⃗ + G⃗）：顶点 O 在下，两条边张角 θ
  const ki = probeWavevector(R.kind, E), kf = r.E_f > 0 ? probeWavevector(R.kind, r.E_f) : 0, th = (r.theta * PI) / 180;
  txt(ctx, '散射三角形 k⃗_i = k⃗_f + Q⃗，其中 Q⃗ = q⃗ + G⃗', 480, 250, INK, 13, 'left', 600);
  if (r.ok) {
    const O = { x: 670, y: 424 };
    const fit = Math.min(320 / Math.max(1e-12, (ki + kf) * Math.sin(th / 2)), 118 / Math.max(1e-12, Math.max(ki, kf) * Math.cos(th / 2)));
    const A = { x: O.x - ki * fit * Math.sin(th / 2), y: O.y - ki * fit * Math.cos(th / 2) }, C = { x: O.x + kf * fit * Math.sin(th / 2), y: O.y - kf * fit * Math.cos(th / 2) };
    arrow(ctx, O, A, CYAN, 2.6); arrow(ctx, O, C, BLUE, 2.6); arrow(ctx, C, A, AMBER, 2.6);
    txt(ctx, 'k⃗_i', O.x + (A.x - O.x) * 0.55 - 12, O.y + (A.y - O.y) * 0.55 + 4, CYAN, 12, 'right', 600);
    txt(ctx, 'k⃗_f', O.x + (C.x - O.x) * 0.55 + 12, O.y + (C.y - O.y) * 0.55 + 4, BLUE, 12, 'left', 600);
    txt(ctx, `Q⃗　θ = ${trim(r.theta, 1)}°`, (A.x + C.x) / 2, Math.min(A.y, C.y) - 10, AMBER, 12, 'center', 600);
    txt(ctx, `出射 ${probeE(R.kind, r.E_f)}，k = ${sci(kf)} Å⁻¹`, 480, 470, BLUE, 12);
  } else {
    // 凑不出三角形：蓝圈是出射波矢的终点能到的地方，琥珀圈是离入射终点恰好 Q⃗ 的点，两个圈碰不到
    const O = { x: 560, y: 386 }, fit = 62 / Math.max(ki, kf, Math.abs(r.Q), 1e-12), A = { x: O.x - ki * fit * 0.3, y: O.y - ki * fit * 0.954 };
    arrow(ctx, O, A, CYAN, 2.6);
    txt(ctx, 'k⃗_i', A.x - 10, A.y + 4, CYAN, 12, 'right', 600);
    const dashRing = (c, rad, col) => { if (rad > 0.5) { ctx.save(); ctx.strokeStyle = col; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(c.x, c.y, rad, 0, TAU); ctx.stroke(); ctx.restore(); } };
    if (kf > 0) { dashRing(O, kf * fit, 'rgba(140,183,255,.7)'); dashRing(A, Math.abs(r.Q) * fit, 'rgba(255,202,122,.85)'); }
    txt(ctx, r.reason === 'energy' ? `入射能量 ${probeE(R.kind, E)} 比声子的 ${trim(r.hw, 1)} meV 还低：造不出这个声子` : '蓝圈和琥珀圈碰不到：凑不出三角形', 480, 470, RED, 12, 'left', 600);
  }
  const [head, lines] = PROBE_NOTE[R.kind];
  txt(ctx, head, 480, 84, CYAN, 13, 'left', 600);
  lines.forEach((s, i) => txt(ctx, s, 480, 108 + i * 22, INK, 12));
  txt(ctx, `能碰到这支格波的 ${pctTxt(frac, 1)}　　能量变化 ΔE/E = ${sci(r.hw / E)}`, 480, 214, AMBER, 12, 'left', 600);
  txt(ctx, `入射 ${probeE(R.kind, E)}，k = ${sci(ki)} Å⁻¹`, 480, 446, CYAN, 12);
}

// ---------- 右侧读数 ----------
function updateAliasPanel() {
  const A = state.alias, p = aliasPair(A.q), om = p.omega;
  $('#lattAliasQ').value = String(+(A.q / PI).toFixed(3)); $('#lattAliasQOut').textContent = qPi(A.q);
  $('#lattAliasOnly').checked = A.only;
  $('#lattAliasFacts').innerHTML = [
    factRow('第一个波数 q', qPi(A.q)), factRow('波长 λ₁ = 2π/q', `${trim(p.lambda1, 3)} a`),
    factRow('第二个波数 q′ = q + 2π/a', qPi(p.q2)), factRow('波长 λ₂ = 2π/q′', `${trim(p.lambda2, 3)} a`),
    factRow('相邻原子的相位差 aq', `${trim(A.q / PI, 3)} π`),
    factRow('频率 ω', `${trim(om)} √(β/m)（两个波长一样）`),
    factRow('相速度 v = ω/q', `${trim(om / A.q, 2)} → ${trim(om / p.q2, 2)}（变小）`)
  ].join('');
}
function setRingL(l, touch = false) {
  const R = state.ring;
  R.l = l;
  if (Number.isInteger(l)) R.got[l] = true;
  apply(touch);
}
function updateRingPanel() {
  const R = state.ring, N = R.N, rc = ringCloses(R.l), q = (TAU * R.l) / N, lEl = $('#lattRingL');   // q、λ 按真实的 l 显示，能不能接上另算
  $('#lattRingN').value = String(N); $('#lattRingNOut').textContent = `${N} 个`;
  lEl.min = String(-N / 2); lEl.max = String(N / 2); lEl.value = String(R.l); $('#lattRingLOut').textContent = trim(R.l, 2);
  const count = bornKarman(N).filter((k) => R.got[k]).length;
  $('#lattRingFacts').innerHTML = [
    factRow('环上的原子数 N', String(N)),
    factRow('波的序号 l', `${trim(R.l, 2)}${rc.ok ? '' : '（不是整数）'}`),
    factRow('波数 q = 2πl/(Na)', qPi(q)),
    factRow('波长 λ = 2π/q', R.l === 0 ? '∞（整环一起动）' : `${trim(N / Math.abs(R.l), 2)} a`),
    factRow('首尾相接？', rc.ok ? '接上了，是允许的 q' : `差 ${trim(rc.seam / PI, 2)} π 的相位`),
    factRow('已收集的分立波数', `${count} / ${N}`),
    factRow('自由度数', `${N}（${N} 个原子，各 1 个方向）`),
    factRow('独立的格波数', `${N} 支 = 自由度数`)
  ].join('');
}
function stopSweep() {
  state.filter.sweep = false;
  $('#lattFilterSweep').textContent = '▶ 从低到高扫频';
}
function updateFilterPanel() {
  const F = state.filter, mono = F.kind === 'mono', M = F.M, info = waveInfo(F.w, F.kind, M), bi = bandIndex(F.w, F.kind, M);
  const L = diatomicLimits(1, M), max = monoLimits().omegaMax;
  $('#lattFilterChain').value = F.kind;
  $('#lattFilterCtrl').dataset.kind = F.kind;                 // 登记表靠它区分低通 / 带通
  $('#lattFilterRatioGroup').classList.toggle('hidden', mono);
  $('#lattFilterGap').classList.toggle('hidden', mono);
  $('#lattFilterRatio').value = String(M); $('#lattFilterRatioOut').textContent = `${trim(M)} : 1`;
  $('#lattFilterW').value = String(F.w); $('#lattFilterWOut').textContent = `${trim(F.w, 2)} √(β/m)`;
  $('#lattFilterSweep').textContent = F.sweep ? '■ 停止扫频' : '▶ 从低到高扫频';
  const amp20 = cabs(F.amp[20] || { re: 0, im: 0 }), ampEnd = cabs(F.amp[F.amp.length - 1] || { re: 0, im: 0 });
  const why = !mono && info.branch === 'gap' ? '落在了频率隙里' : mono ? `高过了单原子链的最高频率 ωmax = ${trim(max)} √(β/m)` : '高过了光学支的最高频率';
  $('#lattFilterFacts').innerHTML = [
    `<div class="verdict ${bi >= 0 ? 'ok' : 'bad'}"><b>${bi >= 0 ? `通带（第 ${bi + 1} 段）` : '阻带'}</b><p>${bi >= 0 ? '这个频率的振动能沿着链传下去' : why}</p></div>`,
    factRow('能通过的频率', mono ? `0 ~ ${trim(max)}` : `0 ~ ${trim(L.wAMax)} 和 ${trim(L.wOMin)} ~ ${trim(L.wOMax)}`),
    factRow('波数 q', info.propagating ? `${trim(info.q.re, 3)} /a` : `${trim(info.q.re, 3)} + ${trim(info.q.im, 3)} i（/a）`),
    factRow(info.propagating ? '波长 λ = 2π/q' : '每过一个原子振幅乘以', info.propagating ? (info.lambda > 44 ? '比整条链还长' : `${trim(info.lambda, 2)} a`) : `${trim(info.decay, 3)}`),
    factRow('第 20 个原子的振幅（解方程得到）', mag(amp20)),
    factRow('链末端（第 44 个）的振幅', mag(ampEnd)),
    `<p class="control-help">${mono ? '低通滤波器：低于 ωmax 的频率能通过，高于 ωmax 的被挡住。' : '带通滤波器：两段频率能通过，中间的频率隙被挡住。'}</p>`
  ].join('');
}
function updateDiPanel() {
  const D = state.di, M = D.M, L = diatomicLimits(1, M), md = diatomicMode(D.q, D.branch, 1, M);
  $$('#lattView [data-latt-branch]').forEach((b) => b.classList.toggle('active', b.dataset.lattBranch === D.branch));
  $('#lattDiRatio').value = String(M); $('#lattDiRatioOut').textContent = `${trim(M)} : 1`;
  $('#lattDiQ').value = String(+(D.q / (PI / 2)).toFixed(3)); $('#lattDiQOut').textContent = qPi(D.q);
  const who = { com: '两种原子反相振动，质心不动', heavy: '只有重原子在动，轻原子静止', light: '只有轻原子在动，重原子静止', same: '两种原子同相振动（像声波一样整体传播）', against: '两种原子反相振动' }[md.regime];
  $('#lattDiFacts').innerHTML = [
    `<div class="verdict ${D.branch === 'acoustic' ? 'ok' : 'cell'}"><b>${D.branch === 'acoustic' ? '声学支' : '光学支'}：${who}</b></div>`,
    factRow('波数 q', qPi(D.q)),
    factRow('频率 ω', `${trim(md.omega)} √(β/m)`),
    factRow('波长 λ = 2π/q', D.q < 0.02 ? '很长（q → 0）' : `${trim(TAU / D.q, 2)} a`),
    factRow('振幅比 B/A（重 / 轻）', Number.isFinite(md.ratio) ? signed(md.ratio, 2) : '0'),
    factRow('群速度 dω/dq', `${trim(md.group, 2)} a√(β/m)`),
    factRow('声学支最高 √(2β/M)', trim(L.wAMax)),
    factRow('光学支最低 √(2β/m)', trim(L.wOMin)),
    factRow('光学支最高 √(2β(m+M)/(mM))', trim(L.wOMax)),
    factRow('频率隙宽度', M > 1 ? `${trim(L.wOMin - L.wAMax)} √(β/m)` : '闭合（M = m）'),
    factRow('长波声速', `${trim(L.sound)} a√(β/m)`)
  ].join('');
}
function updateBrPanel() {
  const B = state.br, entry = CELL_ATOMS[B.idx], n = entry.atoms.length, c = branchCount(n, B.N);
  const tapped = Object.keys(B.tapped).length, shown = B.reveal || tapped === n;
  $('#lattBrCrystal').value = String(B.idx); $('#lattBrN').value = String(B.N); $('#lattBrNOut').textContent = `${B.N} 个原胞`;
  $$('#lattView [data-latt-pol]').forEach((b) => b.classList.toggle('active', b.dataset.lattPol === B.pol));
  $('#lattBrFacts').innerHTML = [
    factRow('这种晶体', entry.name),
    factRow('原胞里的原子数 n', shown ? String(n) : `？（已点 ${tapped} 个）`),
    factRow('格波总支数 3n', shown ? String(c.total) : '？'),
    factRow('声学支', '3 支 = 1 支纵波 + 2 支横波'),
    factRow('光学支 3n − 3', shown ? String(c.optical) : '？'),
    factRow(`每支里的振动模数（${B.N} 个原胞）`, String(c.perBranch)),
    factRow('振动模总数 3nN', shown ? `${c.modes} = 3 × ${n * B.N} 个原子` : '？'),
    `<p class="control-help">${entry.detail}。${n === 1 ? 'n = 1 时没有光学支。' : ''}</p>`
  ].join('');
}
function updateHPanel() {
  const Hh = state.harm, E = levelEnergy(Hh.n), tp = Hh.parabola ? [-harmonicTurning(E), harmonicTurning(E)] : turningPoints(E);
  $('#lattHn').value = String(Hh.n); $('#lattHnOut').textContent = `n = ${Hh.n}`;
  $('#lattHParabola').checked = Hh.parabola;
  $('#lattHFacts').innerHTML = [
    factRow('声子数 n', String(Hh.n)),
    factRow('这个模式的能量 εₙ = (n + ½)ħω', `${trim(E, 2)} D`),
    factRow('零点能 ½ħω', `${trim(levelEnergy(0), 2)} D（n = 0 时也有）`),
    factRow('相邻能级的间隔', `ħω = ${trim(HW, 2)} D（都一样）`),
    factRow('力常数 β = U″(0)', trim(harmonicBeta())),
    factRow('振动的范围（两个转折点）', `${signed(tp[0], 2)} 到 ${signed(tp[1], 2)}`),
    `<p class="control-help">${Hh.parabola ? '现在是抛物线：左右转折点离平衡位置一样远，能级永远等间距。' : '小球在真实势里运动：振幅越大，右侧转折点比左侧跑得越远——势阱不对称，这正是热膨胀的种子。'}</p>`
  ].join('');
}
function startTrack(track) {
  Object.assign(state.dv, { track, step: 0, solved: false, dirty: false, bad: null, explain: '' });
  state.dv.finished[track] = false;
  labTouch(track === 'mono' ? 'c3-02' : 'c3-09');
}
function choose(i) {
  const d = state.dv, opt = DERIVE[d.track].steps[d.step]?.options[i];
  if (!opt || d.solved || d.finished[d.track] || d.bad === i) return;
  labTouch(d.track === 'mono' ? 'c3-02' : 'c3-09');
  if (opt.ok) { d.solved = true; d.explain = opt.why; } else { d.dirty = true; d.bad = i; d.explain = opt.why; }
  apply();
}
function nextStep() {
  const d = state.dv, spec = DERIVE[d.track];
  if (!d.solved) return;
  if (d.step >= spec.steps.length - 1) { d.finished[d.track] = true; addQuizRecord(spec.qid, spec.concept, !d.dirty); } else d.step += 1;
  d.solved = false; d.bad = null; d.explain = '';
  apply();
}
function updateDerivePanel() {
  const d = state.dv, spec = DERIVE[d.track], step = spec.steps[d.step], done = !!d.finished[d.track];
  $$('#lattView [data-latt-track]').forEach((b) => b.classList.toggle('active', b.dataset.lattTrack === d.track));
  $('#lattDeriveProgress').textContent = done ? '七步全部推完' : `第 ${d.step + 1} / ${spec.steps.length} 步`;
  $('#lattDerivePrompt').textContent = step.prompt;
  $('#lattDeriveChoices').innerHTML = step.options.map((o, i) => {
    const cls = d.bad === i ? 'bad' : d.solved && o.ok ? 'ok' : '', off = done || d.solved || d.bad === i ? ' disabled' : '';
    return `<button type="button" class="${cls}" data-latt-choice="${i}"${off}>${esc(o.t)}</button>`;
  }).join('');
  $('#lattDeriveNext').classList.toggle('hidden', !d.solved);
  $('#lattDeriveNext').textContent = d.step >= spec.steps.length - 1 ? '收尾' : '下一步';
  const ex = $('#lattDeriveExplain');
  ex.textContent = d.explain || (done ? '' : '选一个答案。选错了会告诉你为什么，可以接着试。');
  ex.classList.toggle('is-ok', d.solved); ex.classList.toggle('is-bad', !d.solved && !!d.explain);
  const fin = $('#lattDeriveDone');
  fin.classList.toggle('hidden', !done); fin.classList.toggle('ok', done && !d.dirty); fin.classList.toggle('bad', done && d.dirty);
  $('#lattDeriveDoneText').textContent = `你把${spec.title}推了一遍${d.dirty ? '，中途有选错的地方，记为待复习' : '，一次都没有选错'}。可以换另一条链再推，或者到下面答题。`;
}

function updateBzPanel() {
  const B = state.bz, c = reciprocalCell(B.type), all = B.reveal || c.groups.every((g) => B.counted[g.kind]), omega = cellVolume(primitiveVectors(B.type, 1));
  $('#lattBzType').value = B.type;
  $$('#lattView [data-bz-kind]').forEach((b) => { const on = !!B.counted[b.dataset.bzKind]; b.classList.toggle('hidden', !c.groups.some((g) => g.kind === b.dataset.bzKind)); b.classList.toggle('active', on); });
  $('#lattBzFacts').innerHTML = [
    factRow('正格子', BZ_NAMES[B.type]),
    factRow('倒格子的常规立方胞', `${BZ_RECIP[B.type]}，边长 ${c.side === 2 * PI ? '2π/a' : '4π/a'}`),
    factRow('常规胞的体积', `${trim(c.volume / PI ** 3)} π³/a³`),
    ...c.groups.map((g) => { const i = BZ_KIND[g.kind]; return factRow(i[0], all || B.counted[g.kind] ? i[1] : '？（去画布上点一下）'); }),
    factRow('常规胞里的倒格点数', all ? String(trim(c.points)) : '？'),
    factRow('第一布里渊区的体积 = 常规胞体积 ÷ 点数', all ? `${trim(bzVolume(B.type) / PI ** 3)} π³/a³` : '？'),
    factRow('原胞体积 Ω（取自晶体模型）', omega === 1 ? 'a³' : `a³/${trim(1 / omega)}`),
    factRow('另一条路：(2π)³/Ω', `${trim((TAU ** 3 / omega) / PI ** 3)} π³/a³${all ? '　两条路一样 ✓' : ''}`)
  ].join('');
}
function updateHuangPanel() {
  const Hh = state.huang, { s, mu, u, Pion, E, Ptot, direct } = huangState(), long = Hh.pol === 'long';
  $('#lattHuangW').value = String(Hh.W); $('#lattHuangWOut').textContent = trim(Hh.W, 2);
  $$('#lattView [data-latt-huang-mode]').forEach((b) => b.classList.toggle('active', b.dataset.lattHuangMode === Hh.pol));
  $('#lattHuangZ').value = String(Hh.Z); $('#lattHuangZOut').textContent = trim(Hh.Z, 1);
  $('#lattHuangE').value = String(Hh.eps); $('#lattHuangEOut').textContent = trim(Hh.eps, 1);
  $('#lattHuangFacts').innerHTML = [
    `<div class="verdict ${long ? 'cell' : 'ok'}"><b>${long ? '纵光学波：有退极化场，频率更高' : '横光学波：没有退极化场'}</b><p>${long ? '离子沿链错开，两端出现束缚电荷，产生的电场把离子往回拉——多了一份恢复力' : '离子垂直于链振动，没有沿着传播方向的退极化场'}</p></div>`,
    factRow('约化质量 μ = Mm/(M+m)', trim(mu, 3)),
    factRow('相对位移 u = x₊ − x₋', signed(u, 3)),
    factRow('W = √(μ/Ω)·u', signed(Hh.W, 2)),
    factRow('离子极化 P离 = Z·u/Ω', signed(Pion, 3)),
    factRow('电场 E（纵波 −P离/ε∞，横波 0）', signed(E, 3)),
    factRow('总极化 P = b₂₁W + b₂₂E', signed(Ptot, 3)),
    factRow('b₁₁ = −k/μ', trim(s.b11, 3)), factRow('b₁₂ = b₂₁ = Z/√(μΩ)', trim(s.b12, 3)), factRow('b₂₂ = ε∞ − 1', trim(s.b22, 3)),
    factRow('ω_TO：黄昆方程 / 直接解牛顿方程', `${trim(s.wTO, 3)} / ${trim(direct.wTO, 3)}`),
    factRow('ω_LO：黄昆方程 / 直接解牛顿方程', `${trim(s.wLO, 3)} / ${trim(direct.wLO, 3)}`),
    factRow('LST：ε(0)/ε∞ 对 ω_LO²/ω_TO²', `${trim(s.eps0 / s.epsInf, 3)} 对 ${trim((s.wLO ** 2) / (s.wTO ** 2), 3)}`),
    `<p class="control-help">NaCl：ε(0)/ε(∞) = ${NACL.eps0}/${NACL.epsInf}，ν_TO = ${NACL.nuTO} THz，LST 关系预言 ν_LO ≈ ${trim(lstPredictLO(), 1)} THz。</p>`
  ].join('');
}
function updateProbePanel() {
  const { R, cfg, E, q, r, frac } = probeState(), kE = $('#lattProbeE');
  $('#lattProbeKind').value = R.kind;
  kE.min = String(cfg.min); kE.max = String(cfg.max); kE.step = String(cfg.step); kE.value = String(R.E);
  $('#lattProbeEOut').textContent = `${R.E} ${cfg.unit}`;
  const qEl = $('#lattProbeQ');                              // 可见光只碰得到 q ≈ 0：滑块改成在 0 附近细调
  qEl.min = R.kind === 'light' ? '0.001' : '0.05'; qEl.step = R.kind === 'light' ? '0.001' : '0.01';
  qEl.value = String(R.q); $('#lattProbeQOut').textContent = `${trim(q, 4)} Å⁻¹`;
  $$('#lattView [data-latt-probe-branch]').forEach((b) => b.classList.toggle('active', b.dataset.lattProbeBranch === R.branch));
  const why = { energy: '入射探针的能量比这个声子还低，造不出它', triangle: '动量对不上：k⃗_i、k⃗_f 和 q⃗ + G⃗ 凑不出一个三角形' }[r.reason] || '';
  $('#lattProbeFacts').innerHTML = [
    `<div class="verdict ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '能测到这个声子' : '测不到这个声子'}</b><p>${r.ok ? `出射时能量少了一份 ħω = ${trim(r.hw, 1)} meV；晶格接走动量 q⃗ + G⃗，这里 G = ${trim(r.G, 3)} Å⁻¹` : why}</p></div>`,
    factRow('探针', cfg.name),
    factRow('入射能量', probeE(R.kind, E)),
    factRow('入射波数 k', `${sci(probeWavevector(R.kind, E))} Å⁻¹`),
    factRow('要测的声子 q', `${trim(q, 3)} Å⁻¹`),
    factRow('声子的能量 ħω', `${trim(r.hw, 1)} meV`),
    factRow('出射能量', r.E_f > 0 ? probeE(R.kind, r.E_f) : '不够'),
    factRow('能量变化 ΔE/E', sci(r.hw / E)),
    factRow('散射角 θ（出射方向偏转了多少）', r.ok ? `${trim(r.theta, 1)}°` : '—'),
    factRow(`这份探针能碰到的 q 占${R.branch === 'acoustic' ? '声学支' : '光学支'}的比例`, pctTxt(frac, 1))
  ].join('');
}

// ---------- 总调度 ----------
const MODES = { alias: drawAlias, ring: drawRing, filter: drawFilter, diatomic: drawDiatomic, branches: drawBranches, harmonic: drawHarmonic, bzvol: drawBzvol, huang: drawHuang, probe: drawProbe, derive: drawDerive };
const TITLES = {
  alias: ['两种波长 · 同一组原子位移，两个不同的波数', 'q 和 q + 2π/a 画出的两条曲线，在每一个原子上完全重合。把曲线藏起来，你还分得清吗？'],
  ring: ['周期边界条件 · 把链弯成一个环', '首尾相接后，波绕一圈回到起点必须刚好接上：只有整数的 l 才行，于是 q 只能取分立的值。'],
  filter: ['滤波器 · 哪些频率传得过去', '左端按一定频率驱动，右端接一段「吸收段」。上下拖动驱动线，或者直接扫频，看振动在哪里被挡住。'],
  diatomic: ['双原子链 · 声学支与光学支', '两种原子质量不同，色散曲线断成两支，中间隔出一段频率隙。拖动标记，看每一种原子各自动多少。'],
  branches: ['3n 支 · 数一数原胞里的原子', '先在左边逐个点原子，数出一个原胞里有几个原子；数对了，右边 3n 支格波就数得出来。'],
  harmonic: ['简谐近似 · 势阱底部换成抛物线', '在平衡位置附近，原子间势能可以用抛物线代替。能量只能按 ħω 一级一级地变化——那一份能量就是声子。'],
  bzvol: ['布里渊区 · 数一数倒格点，算一算体积', '每个布里渊区正好分到一个倒格点。先在常规胞里把三类点数清楚，再用两条路算布里渊区的体积。'],
  huang: ['长光学波 · 黄昆方程', '长光学波里正负离子反向振动。离子的位移产生极化，纵波还伴随一个退极化电场——所以纵波的频率比横波高。'],
  probe: ['实验测定 · 用什么探针去量格波', '要同时量出声子的能量和动量，探针的这两样都得和声子差不多。换一换探针，看哪些 q 碰得到。'],
  derive: ['推导闯关 · 两条色散关系自己推', '每一步三个选项，选对了才往下走。两条链各七步：单原子链、双原子链。']
};
// 「已动手」按模式记到笔记登记表对应的知识点
function notesOf(mode) {
  if (mode === 'filter') return state.filter.kind === 'mono' ? ['c3-06'] : ['c3-09'];
  if (mode === 'alias') return state.alias.only ? ['c3-03', 'c3-04'] : ['c3-03'];
  if (mode === 'derive') return state.dv.track === 'mono' ? ['c3-02'] : ['c3-09'];
  return { ring: ['c3-05'], diatomic: ['c3-09'], branches: ['c3-10'], harmonic: ['c3-01'], bzvol: ['c3-11'], huang: ['c3-12'], probe: ['c3-13'] }[mode] || [];
}
function draw() {
  if (state.ctx) MODES[state.mode](state.ctx);
}
let frameQueued = false;
function requestDraw() {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => { frameQueued = false; draw(); });
}
function overlayText() {
  const m = state.mode;
  if (m === 'alias') { const p = aliasPair(state.alias.q); return `λ₁ : λ₂ = ${trim(p.lambda1, 2)} : ${trim(p.lambda2, 2)}`; }
  if (m === 'ring') { const R = state.ring; return `${bornKarman(R.N).filter((k) => R.got[k]).length} / ${R.N} 个 q`; }
  if (m === 'filter') return bandIndex(state.filter.w, state.filter.kind, state.filter.M) >= 0 ? '通带' : '阻带';
  if (m === 'diatomic') return `ω = ${trim(diatomicMode(state.di.q, state.di.branch, 1, state.di.M).omega)}`;
  if (m === 'branches') {            // 数对之前不剧透
    const B = state.br, n = CELL_ATOMS[B.idx].atoms.length, shown = B.reveal || Object.keys(B.tapped).length === n;
    return shown ? `3n = ${3 * n} 支` : `原胞里有几个原子？`;
  }
  if (m === 'harmonic') return `εₙ = ${trim(levelEnergy(state.harm.n), 2)} D`;
  if (m === 'bzvol') { const B = state.bz, c = reciprocalCell(B.type); return B.reveal || c.groups.every((g) => B.counted[g.kind]) ? `${trim(c.points)} 个倒格点` : '几个倒格点？'; }
  if (m === 'huang') return `ω_LO/ω_TO = ${trim(huangState().s.wLO / huangState().s.wTO, 3)}`;
  if (m === 'probe') return probeState().r.ok ? '能测到' : '测不到';
  return `${Math.min(state.dv.step + 1, 7)} / 7 步`;
}
function updateModeUI() {
  const m = state.mode;
  $$('#lattView [data-latt-mode]').forEach((b) => { b.classList.toggle('active', b.dataset.lattMode === m); b.setAttribute('aria-pressed', String(b.dataset.lattMode === m)); });
  $$('#lattView [data-latt-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.lattPanel !== m));
  $$('#lattView [data-latt-ctrl]').forEach((c) => c.classList.toggle('hidden', !c.dataset.lattCtrl.split(' ').includes(m)));
  $('#lattStageTitle').textContent = TITLES[m][0];
  $('#lattNote').textContent = TITLES[m][1];
  $('#lattOverlay').textContent = overlayText();
}
function apply(touch = false) {
  solveFilter();
  updateAliasPanel(); updateRingPanel(); updateFilterPanel(); updateDiPanel(); updateBrPanel(); updateHPanel(); updateDerivePanel(); updateBzPanel(); updateHuangPanel(); updateProbePanel();
  updateModeUI();
  requestDraw();
  if (touch) labTouch(...notesOf(state.mode));
}
export function setLattMode(mode) {
  if (!MODES[mode]) return;
  if (state.mode === 'filter' && mode !== 'filter') stopSweep();   // 离开滤波器就停掉扫频
  state.mode = mode;
  apply();
}
export function refreshLattLayout() {
  state.ctx = resizeCanvas($('#lattCanvas'), W, H);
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
    if (state.mode === 'harmonic') stepBall(dt);
    if (state.filter.sweep) {
      const F = state.filter;
      F.w = Math.min(2.3, +(F.w + dt * 0.17).toFixed(3));
      if (F.w >= 2.3) stopSweep();
      solveFilter(); updateFilterPanel(); updateModeUI();
    }
    draw();
  }
  rafId = requestAnimationFrame(loop);
}
export function setLattActive(on) {
  state.active = on;
  lastTs = 0;
  if (on) { refreshLattLayout(); if (!rafId) rafId = requestAnimationFrame(loop); }
  else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
}

function tapAtom(pt) {
  const B = state.br, entry = CELL_ATOMS[B.idx], r = entry.atoms.length >= 6 ? 11 : 15;
  const i = entry.atoms.findIndex((a) => Math.hypot(atomPos(a).x - pt.x, atomPos(a).y - pt.y) <= r + 8);
  if (i < 0) return false;
  if (B.tapped[i]) delete B.tapped[i]; else B.tapped[i] = true;
  B.reveal = false;
  apply(); labTouch('c3-10');
  return true;
}
function tapLevel(pt) {
  if (pt.x < LADDER.x0 - 40 || pt.x > LADDER.x1 + 70) return false;
  const k = [...Array(9).keys()].find((i) => Math.abs(LY(i) - pt.y) <= 9);
  if (k === undefined) return false;
  state.harm.n = k; resetBall();
  apply(); labTouch('c3-01');
  return true;
}

export function initLattLab() {
  const canvas = $('#lattCanvas');
  resetBall();
  apply();
  // 画布上的三种拖动：两种波长（左右拖改 q）、滤波器（上下拖驱动线）、双原子链（在色散图里拖）
  let drag = null;
  const local = (e) => { const rect = canvas.getBoundingClientRect(), k = rect.width / W; return { x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k }; };
  const moveDrag = (pt) => {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(pt.x - drag.from.x, pt.y - drag.from.y));
    if (drag.mode === 'alias') state.alias.q = clamp(drag.q + (pt.x - drag.from.x) * 0.012, 0.15 * PI, 0.95 * PI);
    else if (drag.mode === 'filter' && pt.x > BOX_FILTER.x - 30) state.filter.w = clamp(+(((BOX_FILTER.y + BOX_FILTER.h - pt.y) / BOX_FILTER.h) * 2.2).toFixed(3), 0.05, 2.3);
    else if (drag.mode === 'diatomic' && Math.abs(pt.x - BOX_DI.x - BOX_DI.w / 2) < BOX_DI.w / 2 + 30) {
      const D = state.di, qMax = PI / 2, wMax = 2.15, q = clamp(((pt.x - BOX_DI.x - BOX_DI.w / 2) / (BOX_DI.w / 2)) * qMax, 0, qMax);
      const wAt = ((BOX_DI.y + BOX_DI.h - pt.y) / BOX_DI.h) * wMax;
      D.q = q;
      D.branch = Math.abs(diatomicMode(q, 'acoustic', 1, D.M).omega - wAt) <= Math.abs(diatomicMode(q, 'optical', 1, D.M).omega - wAt) ? 'acoustic' : 'optical';
    } else if (drag.mode === 'probe' && pt.x > PROBE_BOX.x - 20 && pt.x < PROBE_BOX.x + PROBE_BOX.w + 20 && pt.y > PROBE_BOX.y - 30 && pt.y < PROBE_BOX.y + PROBE_BOX.h + 30) {
      const R = state.probe, qq = chainQMax() * clamp((pt.x - PROBE_BOX.x) / PROBE_BOX.w, 0, 1), wAt = ((PROBE_BOX.y + PROBE_BOX.h - pt.y) / PROBE_BOX.h) * PROBE_W;
      R.q = clamp((pt.x - PROBE_BOX.x) / PROBE_BOX.w, 0, 1);
      R.branch = Math.abs(chainPhonon(qq, 'acoustic') - wAt) <= Math.abs(chainPhonon(qq, 'optical') - wAt) ? 'acoustic' : 'optical';
    } else return;
    apply();
  };
  canvas.addEventListener('pointerdown', (e) => {
    const pt = local(e), m = state.mode;
    if (m === 'branches' && tapAtom(pt)) return;          // 点一下就生效的：数原子、点能级
    if (m === 'harmonic' && tapLevel(pt)) return;
    if (m === 'bzvol' && tapBzSite(pt)) return;
    if (m !== 'alias' && m !== 'filter' && m !== 'diatomic' && m !== 'probe') return;
    drag = { mode: m, from: pt, q: state.alias.q, moved: 0 };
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
  $$('#lattView [data-latt-mode]').forEach((b) => b.addEventListener('click', () => setLattMode(b.dataset.lattMode)));
  $('#lattPause').addEventListener('click', () => { state.paused = !state.paused; $('#lattPause').textContent = state.paused ? '▶ 播放' : '❚❚ 暂停'; });
  // 两种波长
  $('#lattAliasQ').addEventListener('input', (e) => { state.alias.q = Number(e.target.value) * PI; apply(true); });
  $('#lattAliasOnly').addEventListener('change', (e) => { state.alias.only = e.target.checked; apply(true); });
  $('#lattAliasNotes').addEventListener('click', () => { state.alias.q = PI / 2; labTouch('c3-04'); apply(true); });
  // 周期边界
  $('#lattRingN').addEventListener('input', (e) => { Object.assign(state.ring, { N: Number(e.target.value), l: 0, got: {} }); apply(true); });
  $('#lattRingL').addEventListener('input', (e) => setRingL(Number(e.target.value), true));
  $('#lattRingSnap').addEventListener('click', () => setRingL(Math.round(state.ring.l), true));
  $('#lattRingNext').addEventListener('click', () => {
    const R = state.ring, list = bornKarman(R.N), cur = list.indexOf(Math.round(R.l));
    setRingL(list[(cur + 1 + list.length) % list.length] ?? 0, true);
  });
  // 滤波器
  $('#lattFilterChain').addEventListener('change', (e) => { stopSweep(); state.filter.kind = e.target.value; apply(true); });
  $('#lattFilterRatio').addEventListener('input', (e) => { state.filter.M = Number(e.target.value); apply(true); });
  $('#lattFilterW').addEventListener('input', (e) => { stopSweep(); state.filter.w = Number(e.target.value); apply(true); });
  $('#lattFilterSweep').addEventListener('click', () => {
    if (state.filter.sweep) { stopSweep(); apply(true); }
    else { Object.assign(state.filter, { sweep: true, w: 0.05 }); apply(true); }
  });
  $('#lattFilterGap').addEventListener('click', () => {
    const F = state.filter, L = diatomicLimits(1, F.M);
    stopSweep(); F.kind = 'di'; F.w = +((L.wAMax + L.wOMin) / 2).toFixed(3);
    apply(true);
  });
  // 双原子链
  $$('#lattView [data-latt-branch]').forEach((b) => b.addEventListener('click', () => { state.di.branch = b.dataset.lattBranch; apply(true); }));
  $('#lattDiRatio').addEventListener('input', (e) => { state.di.M = Number(e.target.value); apply(true); });
  $('#lattDiQ').addEventListener('input', (e) => { state.di.q = Number(e.target.value) * (PI / 2); apply(true); });
  $('#lattDiLong').addEventListener('click', () => { Object.assign(state.di, { q: 0, branch: 'optical' }); apply(true); });
  $('#lattDiEdge').addEventListener('click', () => { Object.assign(state.di, { q: PI / 2, branch: 'acoustic' }); apply(true); });
  // 3n 支
  $('#lattBrCrystal').addEventListener('change', (e) => { Object.assign(state.br, { idx: Number(e.target.value), tapped: {}, reveal: false }); apply(true); });
  $('#lattBrN').addEventListener('input', (e) => { state.br.N = Number(e.target.value); apply(true); });
  $('#lattBrReveal').addEventListener('click', () => { state.br.reveal = true; apply(true); });
  $('#lattBrAgain').addEventListener('click', () => { Object.assign(state.br, { tapped: {}, reveal: false }); apply(true); });
  $$('#lattView [data-latt-pol]').forEach((b) => b.addEventListener('click', () => { state.br.pol = b.dataset.lattPol; apply(true); }));
  // 简谐近似
  $('#lattHn').addEventListener('input', (e) => { state.harm.n = Number(e.target.value); resetBall(); apply(true); });
  $$('#lattView [data-latt-quantum]').forEach((b) => b.addEventListener('click', () => { state.harm.n = clamp(state.harm.n + Number(b.dataset.lattQuantum), 0, 8); resetBall(); labTouch('c3-08'); apply(true); }));
  $('#lattHParabola').addEventListener('change', (e) => { state.harm.parabola = e.target.checked; resetBall(); apply(true); });
  // 推导闯关
  $$('#lattView [data-latt-track]').forEach((b) => b.addEventListener('click', () => { startTrack(b.dataset.lattTrack); apply(); }));
  $('#lattDeriveRestart').addEventListener('click', () => { startTrack(state.dv.track); apply(); });
  $('#lattDeriveChoices').addEventListener('click', (e) => { const b = e.target.closest('[data-latt-choice]'); if (b) choose(Number(b.dataset.lattChoice)); });
  $('#lattDeriveNext').addEventListener('click', nextStep);
  $('#resetLatt').addEventListener('click', () => {
    Object.assign(state.alias, { q: PI / 2, only: false });
    Object.assign(state.ring, { N: 8, l: 2, got: {} });
    Object.assign(state.filter, { kind: 'mono', M: 2, w: 1, sweep: false });
    Object.assign(state.di, { branch: 'acoustic', M: 2, q: 0.5 * (PI / 2) });
    Object.assign(state.br, { idx: 0, N: 8, tapped: {}, reveal: false, pol: 'long' });
    Object.assign(state.harm, { n: 1, parabola: false }); resetBall();
    Object.assign(state.dv, { track: 'mono', step: 0, solved: false, dirty: false, bad: null, explain: '', finished: {} });
    Object.assign(state.bz, { type: 'bcc', counted: {}, reveal: false });
    Object.assign(state.huang, { W: 0.6, pol: 'long', Z: 1, eps: 2.5 });
    Object.assign(state.probe, { kind: 'neutron', E: 40, q: 0.6, branch: 'acoustic' });
    state.paused = false; $('#lattPause').textContent = '❚❚ 暂停';
    setLattMode('alias');
  });
  // 布里渊区
  $('#lattBzType').addEventListener('change', (e) => { Object.assign(state.bz, { type: e.target.value, counted: {}, reveal: false }); apply(true); });
  $$('#lattView [data-bz-kind]').forEach((b) => b.addEventListener('click', () => { state.bz.counted[b.dataset.bzKind] = true; state.bz.reveal = false; apply(true); }));
  $('#lattBzReveal').addEventListener('click', () => { state.bz.reveal = true; apply(true); });
  $('#lattBzAgain').addEventListener('click', () => { Object.assign(state.bz, { counted: {}, reveal: false }); apply(true); });
  // 长光学波
  $('#lattHuangW').addEventListener('input', (e) => { state.huang.W = Number(e.target.value); apply(true); });
  $$('#lattView [data-latt-huang-mode]').forEach((b) => b.addEventListener('click', () => { state.huang.pol = b.dataset.lattHuangMode; apply(true); }));
  $('#lattHuangZ').addEventListener('input', (e) => { state.huang.Z = Number(e.target.value); apply(true); });
  $('#lattHuangE').addEventListener('input', (e) => { state.huang.eps = Number(e.target.value); apply(true); });
  // 实验测定
  $('#lattProbeKind').addEventListener('change', (e) => {
    const k = e.target.value, R = state.probe;                      // 可见光换过来时直接落到它碰得到的 q ≈ 0；换走时把 q 拉回其它探针的滑块范围
    Object.assign(R, { kind: k, E: PROBES[k].value, q: k === 'light' ? 0.002 : Math.max(0.05, R.q), branch: 'acoustic' });
    apply(true);
  });
  $('#lattProbeE').addEventListener('input', (e) => { state.probe.E = Number(e.target.value); apply(true); });
  $('#lattProbeQ').addEventListener('input', (e) => { state.probe.q = Number(e.target.value); apply(true); });
  $$('#lattView [data-latt-probe-branch]').forEach((b) => b.addEventListener('click', () => { state.probe.branch = b.dataset.lattProbeBranch; apply(true); }));
  $('#lattProbeZone').addEventListener('click', () => { Object.assign(state.probe, { q: 1, branch: 'acoustic' }); apply(true); });
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshLattLayout(); });
  });
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goLatt(act) {
  if (act === 'latt-alias' || act === 'latt-alias-only') { state.alias.q = PI / 2; state.alias.only = act === 'latt-alias-only'; setLattMode('alias'); }
  else if (act === 'latt-ring') { Object.assign(state.ring, { N: 8, l: 2.4, got: {} }); setLattMode('ring'); }
  else if (act === 'latt-lowpass') { Object.assign(state.filter, { kind: 'mono', w: 2.2, sweep: false }); setLattMode('filter'); }
  else if (act === 'latt-bandpass') { Object.assign(state.filter, { kind: 'di', M: 2, w: 1.2, sweep: false }); setLattMode('filter'); }
  else if (act === 'latt-di' || act === 'latt-di-long' || act === 'latt-di-edge') {
    const D = state.di;
    D.M = 2;
    if (act === 'latt-di-long') Object.assign(D, { q: 0, branch: 'optical' });
    else if (act === 'latt-di-edge') Object.assign(D, { q: PI / 2, branch: 'acoustic' });
    else Object.assign(D, { q: 0.5 * (PI / 2), branch: 'acoustic' });
    setLattMode('diatomic');
  } else if (act === 'latt-br') { Object.assign(state.br, { idx: 0, tapped: {}, reveal: false }); setLattMode('branches'); }
  else if (act === 'latt-harm') { setLattMode('harmonic'); }
  else if (act === 'latt-derive-di') { startTrack('di'); setLattMode('derive'); }
  else if (act === 'latt-derive') { startTrack('mono'); setLattMode('derive'); }
  else if (act === 'latt-bzvol') { Object.assign(state.bz, { type: 'fcc', counted: {}, reveal: false }); setLattMode('bzvol'); }
  else if (act === 'latt-bzvol-bcc') { Object.assign(state.bz, { type: 'bcc', counted: {}, reveal: false }); setLattMode('bzvol'); }
  else if (act === 'latt-huang' || act === 'latt-huang-trans') { Object.assign(state.huang, { W: 0.6, pol: act === 'latt-huang-trans' ? 'trans' : 'long' }); setLattMode('huang'); }
  else if (act === 'latt-probe' || act === 'latt-probe-edge' || act === 'latt-probe-xray' || act === 'latt-probe-light') {
    Object.assign(state.probe, { kind: act === 'latt-probe-xray' ? 'xray' : act === 'latt-probe-light' ? 'light' : 'neutron', q: act === 'latt-probe-edge' ? 1 : act === 'latt-probe-light' ? 0.002 : 0.6, branch: 'acoustic' });
    state.probe.E = PROBES[state.probe.kind].value;
    setLattMode('probe');
  }
  return 'lattCanvas';
}
