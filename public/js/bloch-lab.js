// bloch-lab.js —— 能带理论训练场（笔记第四章 p34–41）。
// 三大近似：三道闸门把 10²³ 个粒子的难题一步步化成一个电子的方程；
// 布洛赫定理：调幅平面波，k 是相邻原胞之间的相位变化；布洛赫判定器：笔记上的习题，亲手把 k 找出来；
// 近自由电子：弱周期势让抛物线在布里渊区边界断开；紧束缚近似：N 个原子的能级摊成一个带，再看简立方 s 带；
// 两种近似：同一个周期势从弱调到强，两种近似各管一段；态密度与费米面：拖费米能级，看 k 空间被填到哪里；
// 满带不导电：电场把所有电子的 k 一起挪，满带挪完还是原样。所有数值由 band-model.js 计算。
import {
  W, H, PI, TAU, CYAN, AMBER, BLUE, RED, PURPLE, INK, WHITE, DIM, AX, TICK, clamp, trim, signed, pct, factRow, sci, kPi,
  background, txt, curve, frame, inside, linBox, logBox, lg, plot, xTicks, yTicks, marker, niceMax, tri, tag, chip
} from './plot-util.js?v=0.28.0';
import { line, arrow, glowDot, createCamera } from './draw3d.js?v=0.28.0';
import { createLab } from './lab-kit.js?v=0.28.0';
import { addQuizRecord } from './quiz.js?v=0.28.0';
import {
  CANDIDATES, blochResidual, solveBlochK, planeWaves, zoneGap, lowestBand, chainLevels, maxSpacing, scBand, disorderChain, chainEnergies,
  histogramOf, chainDOS, chainHistogramTB, scEnergies, fractionBelow, meanVelocity, fillSlots, describeBands
} from './band-model.js?v=0.28.0';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const st = {
  ap: { adiabatic: false, mean: false, periodic: false, delta: 0 },
  bl: { k: 0.6, u: 'weak' },
  jd: { id: 'sin', k: 1, revealed: false, found: false },
  nfe: { v1: 0.4, v2: 0, k: 2.6, M: 8 },
  tb: { n: 5, k: [0.6, 0.3, 0], J: 1 },
  br: { lg: -0.7 },
  dos: { dim: '3d', ef: 0, win: 0.2 },
  fl: { fill: 1, field: false, delta: 0, bands: [1, 0.5, 0] },
  dv: { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false }
};
const N_LIST = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 30, 40, 60, 80, 120, 200];
const cplxText = (c, s) => `${trim(c, 2)} ${s < -1e-9 ? '−' : '+'} ${trim(Math.abs(s), 2)}i`;
// 等价的 k：k 本身和它加减 2π/a 的那些，按绝对值从小到大
function familyText(k) {
  const mags = [...new Set([-2, -1, 0, 1, 2].map((n) => +Math.abs(k + n * TAU).toFixed(6)))].sort((a, b) => a - b);
  return mags.map((m) => (m === 0 ? '0' : `±${kPi(m, 1)}`)).join('、');
}
// 单位圆上的相位因子 e^(iφ)：琥珀弧是转过的角度
function phaseDial(ctx, cx, cy, r, ang) {
  ctx.save(); ctx.strokeStyle = AX; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.restore();
  line(ctx, { x: cx - r - 14, y: cy }, { x: cx + r + 14, y: cy }, 'rgba(151,184,205,.25)', 1);
  line(ctx, { x: cx, y: cy - r - 14 }, { x: cx, y: cy + r + 14 }, 'rgba(151,184,205,.25)', 1);
  if (Math.abs(ang) > 0.02) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,202,122,.75)'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, -ang, ang > 0); ctx.stroke(); ctx.restore();
    txt(ctx, 'ka', cx + r * 0.5 * Math.cos(ang / 2) + 10, cy - r * 0.5 * Math.sin(ang / 2), AMBER, 12);
  }
  txt(ctx, '1', cx + r + 6, cy + 16, DIM, 12); txt(ctx, 'i', cx + 6, cy - r - 6, DIM, 12);
  arrow(ctx, { x: cx, y: cy }, { x: cx + r * Math.cos(ang), y: cy - r * Math.sin(ang) }, AMBER, 2.2);
  glowDot(ctx, { x: cx + r * Math.cos(ang), y: cy - r * Math.sin(ang) }, 7, AMBER, 'rgba(255,202,122,.35)');
}
// 在圆上拖动：返回相位角
const dialHit = (C, set) => (pt) => (Math.abs(Math.hypot(pt.x - C.x, pt.y - C.y) - C.r) < 30 ? (p) => set(Math.atan2(C.y - p.y, p.x - C.x)) : null);

// ---------- 三大近似 ----------
const AP_SCENE = { x: 46, y: 66, w: 380, h: 224 }, AP_HIST = { x: 486, y: 158, w: 360, h: 150 }, AP_E = 3.2;
let crystalHist = null, amorCache = { delta: -1 };
function amorphous(delta) {
  if (amorCache.delta !== delta) {
    const e = chainEnergies(disorderChain(delta, 240));
    amorCache = { delta, e, hist: histogramOf(e, 32, -AP_E, AP_E) };
  }
  if (!crystalHist) crystalHist = histogramOf(chainEnergies(disorderChain(0, 240)), 32, -AP_E, AP_E);
  return amorCache;
}
function drawApprox(ctx) {
  const A = st.ap, t = kit.S.t, d = amorphous(A.delta);
  background(ctx, '三大近似 · 把 10²³ 个粒子的难题，一步步化成一个电子的方程');
  // 左上：固体里真实的样子。离子在热振动，电子到处跑，电子两两之间都有库仑力（红线）
  const sc = AP_SCENE, ions = [], els = [];
  for (let i = 0; i < 6; i += 1) ions.push({ x: sc.x + ((i + 0.5) * sc.w) / 6 + (A.adiabatic ? 0 : 3.5 * Math.sin(t * 2.2 + i * 1.9)), y: sc.y + sc.h / 2 + (A.adiabatic ? 0 : 3 * Math.cos(t * 1.7 + i * 2.7)) });
  for (let j = 0; j < 8; j += 1) els.push({ x: sc.x + ((j * 0.618 + t * (0.045 + 0.011 * j)) % 1) * sc.w, y: sc.y + sc.h / 2 + 78 * Math.sin(t * (1.1 + 0.07 * j) + j * 2.1) });
  txt(ctx, '固体里真实的样子：正离子 + 一大群电子', 46, 54, INK, 12, 'left', 600);
  if (A.periodic) for (let i = 0; i < 6; i += 1) {            // 周期势：每个离子周围一个势阱
    const x = sc.x + ((i + 0.5) * sc.w) / 6, g = ctx.createRadialGradient(x, sc.y + sc.h / 2, 4, x, sc.y + sc.h / 2, 58);
    g.addColorStop(0, 'rgba(140,183,255,.24)'); g.addColorStop(1, 'rgba(140,183,255,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 60, sc.y, 120, sc.h);
  }
  if (A.mean) { ctx.fillStyle = 'rgba(140,183,255,.09)'; ctx.fillRect(sc.x, sc.y + 26, sc.w, sc.h - 52); }
  frame(ctx, sc);
  if (!A.mean) for (let a = 0; a < els.length; a += 1) for (let b = a + 1; b < els.length; b += 1) if (Math.hypot(els[a].x - els[b].x, els[a].y - els[b].y) < 120) line(ctx, els[a], els[b], 'rgba(255,140,145,.4)', 1);
  ions.forEach((p) => glowDot(ctx, p, 15, A.adiabatic ? WHITE : INK, 'rgba(244,247,250,.14)'));
  els.forEach((p) => glowDot(ctx, p, 4.5, CYAN, 'rgba(118,227,209,.3)'));
  // 三道闸门的状态
  const rows = [
    [A.adiabatic, '① 绝热近似', A.adiabatic ? '离子比电子重得多、动得慢：离子固定在瞬时位置' : '离子还在振动'],
    [A.mean, '② 平均场近似', A.mean ? '其他电子换成一个平均势：多电子 → 单电子' : '红线：电子两两之间的相互作用'],
    [A.periodic, '③ 周期场近似', A.periodic ? '离子势场 + 平均势，都是周期性的' : '平均势还没看成周期势']
  ];
  rows.forEach(([on, name, desc], i) => {
    txt(ctx, name, 46, 318 + i * 24, on ? CYAN : DIM, 12, 'left', 600);
    txt(ctx, desc, 140, 318 + i * 24, on ? INK : DIM, 12);
  });
  const all = A.adiabatic && A.mean && A.periodic;
  txt(ctx, all ? '[−(ħ²/2m)∇² + U(r)]ψ = Eψ' : 'iħ ∂Ψ(r₁, r₂ … r₁₄) = H(r₁ … r₁₄)Ψ', 46, 404, all ? WHITE : RED, 13, 'left', 600);
  txt(ctx, all ? '一个电子的方程。能带理论是单电子近似的理论' : '14 个粒子绑在一起的方程，没法严格求解', 46, 428, all ? CYAN : DIM, 12);
  txt(ctx, '三道闸门都打开，才走到布洛赫定理的出发点', 46, 452, DIM, 12);
  // 右：原子排得乱一点，能带还在不在
  txt(ctx, '原子排得乱一点（非晶态），能带还在吗？', 486, 54, INK, 12, 'left', 600);
  let s = 11, px = 0; const ax = AP_HIST.x, ay = 96;
  for (let i = 0; i < 26; i += 1) {
    const x = ax + i * (AP_HIST.w / 25) + A.delta * (((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) - 0.5) * 22;
    if (i) line(ctx, { x: px, y: ay }, { x, y: ay }, 'rgba(196,211,223,.35)', 1.4);
    glowDot(ctx, { x, y: ay }, 5, WHITE, 'rgba(244,247,250,.16)');
    px = x;
  }
  txt(ctx, '位置偏离格点的幅度 δ', ax, 136, DIM, 12);
  txt(ctx, `${trim(A.delta, 2)} a`, ax + 150, 136, AMBER, 13, 'left', 600);
  const hb = AP_HIST, top = Math.max(...crystalHist, ...d.hist) * 1.12, by = hb.y + hb.h;
  line(ctx, { x: hb.x, y: by }, { x: hb.x + hb.w, y: by }, 'rgba(151,184,205,.4)', 1);
  const bw = hb.w / 32;
  crystalHist.forEach((n, i) => { if (A.delta > 0) { ctx.fillStyle = 'rgba(244,247,250,.16)'; ctx.fillRect(hb.x + i * bw + 1, by - (n / top) * hb.h, bw - 2, (n / top) * hb.h); } });
  d.hist.forEach((n, i) => { ctx.fillStyle = 'rgba(118,227,209,.75)'; ctx.fillRect(hb.x + i * bw + 1, by - (n / top) * hb.h, bw - 2, (n / top) * hb.h); });
  txt(ctx, '−3', hb.x - 8, by + 20, DIM, 12, 'right'); txt(ctx, '能量 →', hb.x + hb.w, by + 20, DIM, 12, 'right');
  txt(ctx, A.delta > 0 ? '青：这条乱链的 240 个能级　灰：整齐排列时的' : '青：240 个等距排列的原子的能级——聚成一条带', hb.x, by + 44, INK, 12);
  txt(ctx, `90% 的能级落在 ${trim(d.e[24], 2)} 到 ${trim(d.e[216], 2)} 之间（宽 ${trim(d.e[216] - d.e[24], 2)}）`, hb.x, by + 68, CYAN, 12);
  txt(ctx, '能带来自原子之间的相互作用，不取决于', hb.x, by + 98, AMBER, 12, 'left', 600);
  txt(ctx, '晶态还是非晶态：平移对称性不是必要条件', hb.x, by + 122, AMBER, 12, 'left', 600);
}

// ---------- 布洛赫定理 ----------
const BL_BOX = { x: 60, y: 68, w: 780, h: 152 }, BL_DIAL = { x: 152, y: 384, r: 78 }, BL_P = { x: 276, y: 292, w: 250, h: 152 };
const uOf = (kind, x) => { x -= Math.floor(x); return kind === 'plane' ? 1 : kind === 'weak' ? 1 + 0.6 * Math.cos(TAU * x) : 0.3 + 1.2 * Math.exp(-(((x - 0.5) / 0.16) ** 2)); };
const psiRe = (kind, k, x) => uOf(kind, x) * Math.cos(k * x), psiIm = (kind, k, x) => uOf(kind, x) * Math.sin(k * x);
function drawBloch(ctx) {
  const B = st.bl, k = B.k * PI, X = (x) => BL_BOX.x + x * 195, Y = (v) => BL_BOX.y + BL_BOX.h / 2 - v * 46;
  background(ctx, '布洛赫定理 · ψ(x + a) = e^(ika)ψ(x)：波函数是调幅平面波 ψ(x) = e^(ikx)·u(x)');
  txt(ctx, `k = ${trim(B.k, 2)} π/a　相位 ka = ${trim((k * 180) / PI, 0)}°`, 60, 54, AMBER, 13, 'left', 600);
  txt(ctx, '青：实部　蓝虚线：虚部　琥珀虚线：包络 u(x)　竖虚线：原胞边界', 400, 54, DIM, 12);
  for (let c = 0; c <= 4; c += 1) line(ctx, { x: X(c), y: BL_BOX.y }, { x: X(c), y: BL_BOX.y + BL_BOX.h }, 'rgba(151,184,205,.3)', 1, c % 4 ? [4, 5] : []);
  for (let c = 0; c < 4; c += 1) txt(ctx, `原胞 ${c + 1}`, X(c + 0.5), BL_BOX.y + BL_BOX.h + 22, DIM, 12, 'center');
  curve(ctx, X(0), X(4), (sx) => Y(uOf(B.u, (sx - BL_BOX.x) / 195)), 'rgba(255,202,122,.55)', 1.2, [5, 4]);
  curve(ctx, X(0), X(4), (sx) => Y(-uOf(B.u, (sx - BL_BOX.x) / 195)), 'rgba(255,202,122,.55)', 1.2, [5, 4]);
  line(ctx, { x: X(0), y: Y(0) }, { x: X(4), y: Y(0) }, 'rgba(151,184,205,.3)', 1);
  curve(ctx, X(0), X(4), (sx) => Y(psiRe(B.u, k, (sx - BL_BOX.x) / 195)), CYAN, 2.4);
  curve(ctx, X(0), X(4), (sx) => Y(psiIm(B.u, k, (sx - BL_BOX.x) / 195)), BLUE, 1.6, [6, 5]);
  // 对应点 x₀ 和 x₀ + a
  const x0 = 0.3, r1 = uOf(B.u, x0), r2 = uOf(B.u, x0 + 1);
  glowDot(ctx, { x: X(x0), y: Y(psiRe(B.u, k, x0)) }, 6.5, WHITE, 'rgba(244,247,250,.35)');
  glowDot(ctx, { x: X(x0 + 1), y: Y(psiRe(B.u, k, x0 + 1)) }, 6.5, WHITE, 'rgba(244,247,250,.35)');
  txt(ctx, 'x₀', X(x0) - 4, BL_BOX.y + 14, WHITE, 12, 'center'); txt(ctx, 'x₀ + a', X(x0 + 1) - 4, BL_BOX.y + 14, WHITE, 12, 'center');
  phaseDial(ctx, BL_DIAL.x, BL_DIAL.y, BL_DIAL.r, k);
  txt(ctx, '相位因子 e^(ika)：模长恒为 1', BL_DIAL.x - BL_DIAL.r - 14, BL_DIAL.y - BL_DIAL.r - 22, AMBER, 12, 'left', 600);
  txt(ctx, '拖动圆上的点，看相位怎么变', BL_DIAL.x - BL_DIAL.r - 14, BL_DIAL.y + BL_DIAL.r + 44, DIM, 12, 'left');
  // |ψ|²：相邻两个原胞里的对应形状
  const P = BL_P, PX = (x) => P.x + 10 + x * (P.w - 20), PY = (v) => P.y + P.h - 8 - (v / 2.4) * (P.h - 20);
  frame(ctx, P, 'rgba(151,184,205,.22)');
  txt(ctx, '|ψ|²', P.x, P.y - 10, INK, 12, 'left', 600);
  curve(ctx, PX(0), PX(1), (sx) => PY(uOf(B.u, (sx - P.x - 10) / (P.w - 20)) ** 2), CYAN, 2.4);
  curve(ctx, PX(0), PX(1), (sx) => PY(uOf(B.u, (sx - P.x - 10) / (P.w - 20) + 1) ** 2), AMBER, 2, [7, 5]);
  txt(ctx, '青：原胞 1　琥珀虚线：原胞 2 挪回来', P.x, P.y + P.h + 22, DIM, 12);
  txt(ctx, '不同原胞的对应点上，波函数只差一个相位因子', 560, 292, INK, 12);
  txt(ctx, `|ψ(x₀)| = ${trim(r1, 3)}　|ψ(x₀+a)| = ${trim(r2, 3)}`, 560, 320, CYAN, 13, 'left', 600);
  txt(ctx, '模长相同 → 电子出现在对应点的几率相同', 560, 346, INK, 12);
  txt(ctx, 'k：相邻原胞间的相位变化，用来标志电子状态', 560, 378, INK, 12);
  txt(ctx, B.u === 'plane' ? 'u 是常数：平面波，ħk 就是真实动量' : '布洛赫函数不是动量本征函数', 560, 408, B.u === 'plane' ? INK : AMBER, 12, 'left', 600);
  txt(ctx, B.u === 'plane' ? '' : 'ħk 不是真实动量，叫「准动量」', 560, 432, AMBER, 12, 'left', 600);
  txt(ctx, 'e^(ikx)：共有化电子，不局限于某个原子', 560, 462, DIM, 12);
  txt(ctx, 'u(x)：只调制振幅，不影响行进波的特性', 560, 486, DIM, 12);
}

// ---------- 布洛赫判定器 ----------
const JD_W = { x: 60, y: 78, w: 390, h: 128 }, JD_CK = { x: 60, y: 292, w: 390, h: 150 }, JD_DIAL = { x: 700, y: 190, r: 82 }, JD_BAR = { x: 500, y: 350, w: 346, h: 14 };
const JD_NOTE = {
  sin: 'sin(πx/a) 平移一个周期正好反号，e^(ika) = −1', icos: 'i·cos(3πx/a) 平移一个周期也反号，e^(ika) = −1',
  sum: 'Σf(x − na) 本身就是周期函数，e^(ika) = 1', mix: '两个 k 不同的布洛赫波加起来，不再对应单独一个 k',
  cos32: '波长 4a/3，原胞里装不下整数个波：它的周期不是 a'
};
function judgeState() {
  const J = st.jd, c = CANDIDATES.find((x) => x.id === J.id), k = J.k * PI, err = Math.min(1, blochResidual(c.psi, k));
  if (err < 0.02 && !J.found) J.found = true;
  return { J, c, k, err, ans: J.found || J.revealed ? solveBlochK(c.psi) : null };
}
function drawJudge(ctx) {
  const { J, c, k, err, ans } = judgeState(), cs = Math.cos(k), sn = Math.sin(k);
  const re = (x) => c.psi(x).re, im = (x) => c.psi(x).im;
  const XW = (x) => JD_W.x + 12 + x * 130, YW = (v) => JD_W.y + JD_W.h / 2 + 4 - v * 36;
  background(ctx, '布洛赫判定器 · 下一个原胞的波函数，乘上什么相位才能和这个原胞重合？');
  txt(ctx, c.tex, 60, 54, WHITE, 13, 'left', 600);
  for (let i = 0; i <= 3; i += 1) line(ctx, { x: XW(i), y: JD_W.y }, { x: XW(i), y: JD_W.y + JD_W.h }, 'rgba(151,184,205,.3)', 1, [4, 5]);
  curve(ctx, XW(0), XW(3), (sx) => YW(re((sx - JD_W.x - 12) / 130)), CYAN, 2.4);
  curve(ctx, XW(0), XW(3), (sx) => YW(im((sx - JD_W.x - 12) / 130)), BLUE, 1.6, [6, 5]);
  [0, 1, 2, 3].forEach((i) => txt(ctx, i === 0 ? 'x = 0' : `${i}a`, XW(i), JD_W.y + JD_W.h + 22, DIM, 12, 'center'));
  txt(ctx, '青：实部　蓝虚线：虚部　晶格常数 a = 1', 60, JD_W.y + JD_W.h + 44, DIM, 12);
  // 检验：原胞 1 的 ψ(x)，和原胞 2 的 ψ(x + a) 乘上 e^(−ik)
  const XK = (x) => JD_CK.x + 12 + x * 366, YK = (v) => JD_CK.y + JD_CK.h / 2 + 4 - v * 44;
  txt(ctx, '原胞 1：ψ(x)（青、蓝）　原胞 2 乘上 e^(−ika)：e^(−ika)ψ(x+a)（琥珀、红）', 60, JD_CK.y - 12, INK, 12);
  frame(ctx, JD_CK, 'rgba(151,184,205,.22)');
  line(ctx, { x: XK(0), y: YK(0) }, { x: XK(1), y: YK(0) }, 'rgba(151,184,205,.2)', 1);
  curve(ctx, XK(0), XK(1), (sx) => YK(re((sx - JD_CK.x - 12) / 366)), CYAN, 2.4);
  curve(ctx, XK(0), XK(1), (sx) => YK(im((sx - JD_CK.x - 12) / 366)), BLUE, 1.6, [6, 5]);
  curve(ctx, XK(0), XK(1), (sx) => { const x = (sx - JD_CK.x - 12) / 366, p = c.psi(x + 1); return YK(cs * p.re + sn * p.im); }, AMBER, 2.4, [7, 5]);
  curve(ctx, XK(0), XK(1), (sx) => { const x = (sx - JD_CK.x - 12) / 366, p = c.psi(x + 1); return YK(cs * p.im - sn * p.re); }, RED, 1.4, [2, 4]);
  txt(ctx, err < 0.02 ? '两条曲线重合了' : '琥珀线还在别处', XK(0.5), JD_CK.y + JD_CK.h + 24, err < 0.02 ? CYAN : DIM, 12, 'center', 600);
  txt(ctx, JD_NOTE[J.id], 60, JD_CK.y + JD_CK.h + 58, DIM, 12);
  // 右：相位圆、重合程度、结论
  txt(ctx, 'e^(ika) = cos ka + i·sin ka', 700, 72, INK, 12, 'center');
  phaseDial(ctx, JD_DIAL.x, JD_DIAL.y, JD_DIAL.r, k);
  txt(ctx, `= ${cplxText(cs, sn)}`, JD_DIAL.x, JD_DIAL.y + JD_DIAL.r + 44, AMBER, 13, 'center', 600);
  txt(ctx, `k = ${kPi(k)}　拖动圆上的点`, JD_DIAL.x, JD_DIAL.y + JD_DIAL.r + 68, INK, 12, 'center');
  const bar = JD_BAR;
  txt(ctx, '重合程度', bar.x, bar.y - 10, INK, 12);
  txt(ctx, pct(1 - err, 0), bar.x + bar.w, bar.y - 10, AMBER, 13, 'right', 600);
  ctx.fillStyle = 'rgba(151,184,205,.18)'; ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = err < 0.02 ? CYAN : AMBER; ctx.fillRect(bar.x, bar.y, bar.w * (1 - err), bar.h);
  if (err < 0.02) {
    txt(ctx, '✓ 是布洛赫函数：ψ(x + a) = e^(ika)·ψ(x)', bar.x, 410, CYAN, 13, 'left', 600);
    txt(ctx, `e^(ika) = ${cplxText(cs, sn)}`, bar.x, 438, CYAN, 12);
    txt(ctx, `k = ${familyText(ans.k)}`, bar.x, 468, AMBER, 13, 'left', 600);
    txt(ctx, '同一个态：k 加减 2π/a 都是它', bar.x, 494, DIM, 12);
  } else if (J.revealed) {
    txt(ctx, ans.ok ? `不是这个相位：答案是 e^(ika) = ${cplxText(...ans.phase)}` : '不是布洛赫函数：怎么转相位都对不上', bar.x, 410, ans.ok ? AMBER : RED, 13, 'left', 600);
    txt(ctx, ans.ok ? `k = ${familyText(ans.k)}` : JD_NOTE[J.id], bar.x, 438, ans.ok ? AMBER : INK, 12);
    txt(ctx, ans.ok ? '再拖一拖，让两条曲线重合' : `最好的情况下也还差 ${pct(ans.err, 0)}`, bar.x, 464, DIM, 12);
  } else {
    txt(ctx, `还差 ${pct(err, 0)}：转一转圆上的相位`, bar.x, 410, AMBER, 13, 'left', 600);
    txt(ctx, '找不到也没关系，点「揭晓答案」', bar.x, 438, DIM, 12);
  }
}

// ---------- 近自由电子近似 ----------
const NF_P = { x: 84, y: 62, w: 330, h: 330 }, NF_TOP = 25, NF_Z = { x: 500, y: 76, w: 350, h: 140 }, NF_W = { x: 500, y: 296, w: 350, h: 170 };
const E0 = (PI * PI) / 2;                      // 区边界上自由电子的动能 ħ²(π/a)²/2m
const bandE = (k, n) => planeWaves([st.nfe.v1, st.nfe.v2], k, st.nfe.M)[n];
function drawNfe(ctx) {
  const F = st.nfe, V = [F.v1, F.v2], gap = zoneGap(V, F.M), g2 = planeWaves(V, TAU, F.M);
  background(ctx, '近自由电子近似 · 周期势很弱，自由电子的抛物线只在布里渊区边界被拉开一个口子');
  // 左：扩展区图。第 n 条带画在 k ∈ [nπ/a, (n+1)π/a]
  const box = NF_P, B = linBox(box, -TAU, TAU, 0, NF_TOP);
  frame(ctx, box);
  xTicks(ctx, box, B, [-TAU, -PI, 0, PI, TAU], (v) => (v === 0 ? '0' : `${v < 0 ? '−' : ''}${Math.abs(v) === PI ? '' : '2'}π/a`));
  yTicks(ctx, box, B, [0, 5, 10, 15, 20, 25]);
  txt(ctx, 'E', box.x - 10, box.y - 12, DIM, 12, 'right'); txt(ctx, 'k →', box.x + box.w, box.y + box.h + 40, DIM, 12, 'right');
  [-PI, PI].forEach((k) => line(ctx, { x: B.X(k), y: box.y }, { x: B.X(k), y: box.y + box.h }, 'rgba(151,184,205,.35)', 1, [3, 5]));
  plot(ctx, box, B, (k) => (k * k) / 2, 'rgba(244,247,250,.6)', 1.4, [6, 5]);
  plot(ctx, box, B, (k) => (Math.abs(k) <= PI ? bandE(k, 0) : NaN), CYAN, 2.6);
  plot(ctx, box, B, (k) => (Math.abs(k) >= PI ? bandE(k, 1) : NaN), AMBER, 2.6);
  [-PI, PI].forEach((k) => line(ctx, { x: B.X(k), y: B.Y(bandE(k, 0)) }, { x: B.X(k), y: B.Y(bandE(k, 1)) }, RED, 5));
  txt(ctx, `E_g ≈ 2|V₁| = ${trim(2 * F.v1, 2)}`, B.X(PI) + 14, B.Y(E0) + 5, RED, 12, 'left', 600);
  txt(ctx, '白虚线：自由电子的抛物线　彩线：加弱周期势后', box.x, box.y + box.h + 66, DIM, 12);
  txt(ctx, '周期势 V(x) = 2V₁cos(2πx/a) + 2V₂cos(4πx/a)', box.x, box.y + box.h + 90, INK, 12);
  // 右上：区边界附近，两列波能量相同，耦合之后分开
  const Z = NF_Z, ZB = linBox(Z, 2.3, 3.9, E0 - 2.4, E0 + 2.4);
  frame(ctx, Z);
  txt(ctx, '区边界附近：两列波能量相同（2a = λ）', Z.x, Z.y - 12, INK, 12, 'left', 600);
  plot(ctx, Z, ZB, (k) => (k * k) / 2, 'rgba(140,183,255,.7)', 1.4, [6, 5]);
  plot(ctx, Z, ZB, (k) => ((k - TAU) ** 2) / 2, 'rgba(255,202,122,.7)', 1.4, [6, 5]);
  plot(ctx, Z, ZB, (k) => bandE(k, 0), CYAN, 2.6);
  plot(ctx, Z, ZB, (k) => bandE(k, 1), AMBER, 2.6);
  xTicks(ctx, Z, ZB, [2.5, 3, 3.5], (v) => trim(v, 1));
  line(ctx, { x: ZB.X(PI), y: Z.y }, { x: ZB.X(PI), y: Z.y + Z.h }, 'rgba(151,184,205,.35)', 1, [3, 5]);
  txt(ctx, 'π/a', ZB.X(PI), Z.y + Z.h + 22, DIM, 12, 'center');
  marker(ctx, Z, ZB.X(F.k));
  // 两列波的混合比例：本征向量里两个平面波分量的平方
  const { vectors } = planeWaves(V, F.k, F.M, true), c0 = vectors[0][F.M], c1 = vectors[0][F.M - 1], w0 = (c0 * c0) / (c0 * c0 + c1 * c1 || 1);
  glowDot(ctx, { x: ZB.X(F.k), y: ZB.Y(bandE(F.k, 0)) }, 6.5, WHITE, 'rgba(244,247,250,.35)');
  txt(ctx, `k = ${kPi(F.k)}：直行的波 ${pct(w0, 0)}　反射回来的波 ${pct(1 - w0, 0)}`, Z.x, Z.y + Z.h + 46, INK, 12);
  // 右下：区边界上的两个驻波和它们的电荷分布
  const WP = NF_W, edge = planeWaves(V, PI, F.M, true), XW = (x) => WP.x + 22 + x * 165, base = WP.y + 162, mid = WP.y + 118;
  const vx = (x) => 2 * F.v1 * Math.cos(TAU * x) + 2 * F.v2 * Math.cos(2 * TAU * x), vmax = 2 * (F.v1 + F.v2) + 0.01;
  txt(ctx, 'k = π/a 的两个驻波：灰线是周期势，圆点是离子', WP.x, WP.y - 12, INK, 12, 'left', 600);
  curve(ctx, XW(0), XW(2), (sx) => mid - (vx(((sx - WP.x - 22) / 165)) / vmax) * 34, 'rgba(196,211,223,.75)', 1.6);
  const density = (vec) => {
    const out = new Float64Array(241), c = (vec.length - 1) / 2;
    for (let i = 0; i <= 240; i += 1) { const x = (2 * i) / 240; let re = 0, im = 0; for (let m = 0; m < vec.length; m += 1) { re += vec[m] * Math.cos(TAU * (m - c) * x); im += vec[m] * Math.sin(TAU * (m - c) * x); } out[i] = re * re + im * im; }
    let mx = 0; for (const v of out) mx = Math.max(mx, v);
    return { out, mx };
  };
  const area = (d, color) => {
    ctx.save(); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(XW(0), base);
    for (let i = 0; i <= 240; i += 1) ctx.lineTo(XW((2 * i) / 240), base - 52 * (d.out[i] / d.mx));
    ctx.lineTo(XW(2), base); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const dlo = density(edge.vectors[0]), dhi = density(edge.vectors[1]);
  area(dlo, 'rgba(118,227,209,.36)'); area(dhi, 'rgba(255,202,122,.32)');
  [0.5, 1.5].forEach((x) => glowDot(ctx, { x: XW(x), y: mid + 34 + 8 }, 7, WHITE, 'rgba(244,247,250,.2)'));
  // ⟨V⟩：电荷分布乘上周期势再平均（数值积分）
  const avgV = (d) => { let s = 0, n = 0; for (let i = 0; i <= 240; i += 1) { s += d.out[i] * vx((2 * i) / 240); n += d.out[i]; } return s / n; };
  const vlo = avgV(dlo), vhi = avgV(dhi);
  tag(ctx, `⟨V⟩ = ${signed(vlo, 2)}：电荷堆在离子上，能量低`, WP.x + 8, WP.y + 20, CYAN);
  tag(ctx, `⟨V⟩ = ${signed(vhi, 2)}：电荷堆在离子之间，能量高`, WP.x + 8, WP.y + 42, AMBER);
  txt(ctx, `中间没有状态：宽 ${trim(gap, 2)} 的禁带 ≈ 2|V₁|`, WP.x, WP.y + WP.h + 24, INK, 12, 'left', 600);
  txt(ctx, `k = ±nπ/a 处张开宽 2|Vₙ| 的禁带${st.nfe.v2 > 0 ? `；2π/a 处现在是 ${trim(g2[2] - g2[1], 2)}` : '；把 V₂ 调大试试'}`, box.x, box.y + box.h + 114, AMBER, 12);
}

// ---------- 紧束缚近似 ----------
const TB_LV = { x: 92, y: 70, w: 290, h: 236 }, TB_CUBE = { x: 520, y: 96, w: 310, h: 268 };
const tbCam = createCamera();
const CUBE_V = [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]];
const CUBE_E = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const toWorld = (k) => ({ x: k[0], y: k[2], z: k[1] });           // 画布的竖直方向是 k₃
const SC_LABEL = [['Γ', [0, 0, 0]], ['X', [1, 0, 0]], ['M', [1, 0, 1]], ['R', [1, 1, 1]]];
function drawTb(ctx) {
  const T = st.tb, N = N_LIST[T.n], J = T.J, lv = chainLevels(N, J), gapMax = maxSpacing(lv);
  background(ctx, '紧束缚近似 · 把原子轨道搬到每个格点上叠成布洛赫波，N 个原子的能级摊成一条带');
  // 左上：N 个等距原子的能级
  const L = TB_LV, Y = (E) => L.y + ((2.3 * J - E) / (4.6 * J)) * L.h;
  txt(ctx, `N = ${N} 个原子 → ${N} 条能级`, L.x, L.y - 14, INK, 12, 'left', 600);
  line(ctx, { x: L.x - 6, y: L.y }, { x: L.x - 6, y: L.y + L.h }, AX, 1);
  [2, -2].forEach((e) => txt(ctx, `${signed(e * J, 1)}t`.replace('+', ''), L.x - 14, Y(e * J) + 4, DIM, 12, 'right'));
  txt(ctx, '0', L.x - 14, Y(0) + 4, DIM, 12, 'right');
  lv.forEach((E) => line(ctx, { x: L.x, y: Y(E) }, { x: L.x + L.w, y: Y(E) }, CYAN, N > 60 ? 1 : 1.8));
  if (N <= 4) lv.forEach((E, i) => txt(ctx, `E${'₁₂₃₄'[i]} = ${signed(E, 2)}`, L.x + L.w + 12, Y(E) + 4, INK, 12));
  txt(ctx, '每条横线是一个能级，Eⱼ = −2t·cos(jπ/(N+1))', 60, 336, DIM, 12);
  txt(ctx, `相邻能级的最大间距 ${sci(gapMax)}（以 t 计）`, 60, 362, CYAN, 13, 'left', 600);
  txt(ctx, N >= 60 ? '真实晶体里 N ~ 10²²：间距约 10⁻²² eV，已经分不开' : '原子越多，能级挤得越密', 60, 388, INK, 12);
  txt(ctx, `带宽 ${trim(lv[N - 1] - lv[0], 2)}：从 ${signed(lv[0], 2)} 到 ${signed(lv[N - 1], 2)}`, 60, 412, INK, 12);
  // 左下：一排原子，半透明圈是外层轨道
  const n = Math.min(N, 14);
  for (let i = 0; i < n; i += 1) {
    const x = 60 + i * 24;
    ctx.fillStyle = 'rgba(118,227,209,.1)'; ctx.beginPath(); ctx.arc(x, 446, 15, 0, TAU); ctx.fill();
    glowDot(ctx, { x, y: 446 }, 6, WHITE, 'rgba(244,247,250,.14)');
  }
  if (N > 14) txt(ctx, '⋯', 60 + n * 24 + 4, 452, DIM, 13);
  txt(ctx, N === 1 ? '一个原子：一个分立的能级' : '原子靠得近，外层轨道交叠：一个能级劈裂成 N 条', 60, 486, INK, 12);
  txt(ctx, '从一个原子能级出发，形成一条能带', 60, 508, DIM, 12);
  // 右：简立方 s 带。拖动琥珀点，或在右边调 k₁、k₂、k₃
  const view = { center: { x: 0, y: 0, z: 0 }, cx: TB_CUBE.x + TB_CUBE.w / 2, cy: TB_CUBE.y + TB_CUBE.h / 2, scale: 96 }, P = (v) => tbCam.project(v, view);
  txt(ctx, '简立方晶格、s 态形成的能带（k 的单位 π/a）', TB_CUBE.x, 72, INK, 12, 'left', 600);
  CUBE_E.forEach(([a, b]) => line(ctx, P(toWorld(CUBE_V[a])), P(toWorld(CUBE_V[b])), 'rgba(151,184,205,.5)', 1));
  SC_LABEL.forEach(([name, k]) => { const p = P(toWorld(k)); glowDot(ctx, p, 4.5, BLUE, 'rgba(140,183,255,.3)'); txt(ctx, `${name} ${signed(scBand(k[0] * PI, k[1] * PI, k[2] * PI, J), 1)}`, p.x + 9, p.y - 8, BLUE, 12); });
  const kq = T.k.map((v) => v * PI), E = scBand(kq[0], kq[1], kq[2], J);
  glowDot(ctx, P(toWorld(T.k)), 8, AMBER, 'rgba(255,202,122,.4)');
  txt(ctx, `k = (${T.k.map((v) => trim(v, 1)).join(', ')})π/a`, TB_CUBE.x, TB_CUBE.y + TB_CUBE.h + 44, AMBER, 13, 'left', 600);
  txt(ctx, `E − (εₛ − J₀) = ${signed(E, 2)} J₁`, TB_CUBE.x + 185, TB_CUBE.y + TB_CUBE.h + 44, AMBER, 13, 'left', 600);
  // 能量标尺：Γ 最低、R 最高，带宽 12J₁
  const bar = { x: TB_CUBE.x, y: TB_CUBE.y + TB_CUBE.h + 72, w: TB_CUBE.w, h: 10 }, XE = (e) => bar.x + ((e + 6 * J) / (12 * J)) * bar.w;
  ctx.fillStyle = 'rgba(151,184,205,.16)'; ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  [['Γ', -6], ['X', -2], ['M', 2], ['R', 6]].forEach(([name, e]) => { line(ctx, { x: XE(e * J), y: bar.y - 4 }, { x: XE(e * J), y: bar.y + bar.h + 4 }, TICK, 1); txt(ctx, `${name} ${signed(e * J, 1)}`, XE(e * J), bar.y - 10, BLUE, 12, 'center'); });
  glowDot(ctx, { x: XE(E), y: bar.y + bar.h / 2 }, 6.5, AMBER, 'rgba(255,202,122,.4)');
  txt(ctx, 'E = εₛ − J₀ − 2J₁(cos k₁a + cos k₂a + cos k₃a)', bar.x, bar.y + 34, DIM, 12);
  txt(ctx, 'J₁ > 0：Γ 点最低、R 点最高，带宽 = E_R − E_Γ = 12J₁', bar.x, bar.y + 56, INK, 12);
}

// ---------- 两种近似的异同 ----------
const BR_POT = { x: 70, y: 84, w: 350, h: 176 }, BR_PLOT = { x: 470, y: 70, w: 380, h: 236 }, BR_LO = 0.05, BR_HI = 200;
let brCurve = null;
// 带宽和禁带随 V₁ 的变化：64 个点各算一次，缓存起来
function bridgeCurve() {
  if (brCurve) return brCurve;
  brCurve = [];
  for (let i = 0; i <= 64; i += 1) { const v = 10 ** (lg(BR_LO) + ((lg(BR_HI) - lg(BR_LO)) * i) / 64), lo = lowestBand([v], 8); brCurve.push({ v, w: lo.width, gap: zoneGap([v], 8) }); }
  return brCurve;
}
function drawBridge(ctx) {
  const v = 10 ** st.br.lg, lo = lowestBand([v], 8), gap = zoneGap([v], 8), base = planeWaves([v], 0, 8, true), ratio = lo.width / gap;
  background(ctx, '两种近似 · 同一个周期势从弱调到强：近自由电子和紧束缚各管一段');
  // 左：周期势（灰线，离子在势阱底）和最低能态的电荷分布（青色）。每个原胞里的电荷平均为 1
  const p = BR_POT, X = (x) => p.x + x * (p.w / 3), YV = (y) => p.y + p.h / 2 - y * 50;
  txt(ctx, `V(x) = 2V₁cos(2πx/a)，V₁ = ${sci(v)}`, p.x, p.y - 12, INK, 12, 'left', 600);
  frame(ctx, p);
  const vec = base.vectors[0], c = (vec.length - 1) / 2, dens = (x) => { let re = 0, im = 0; for (let m = 0; m < vec.length; m += 1) { re += vec[m] * Math.cos(TAU * (m - c) * x); im += vec[m] * Math.sin(TAU * (m - c) * x); } return re * re + im * im; };
  const DH = p.h - 30, rho = (x) => Math.min(1, dens(x) / 3.2) * DH;
  ctx.save(); ctx.fillStyle = 'rgba(118,227,209,.3)'; ctx.beginPath(); ctx.moveTo(X(0), p.y + p.h);
  for (let i = 0; i <= 150; i += 1) ctx.lineTo(X((3 * i) / 150), p.y + p.h - rho((3 * i) / 150));
  ctx.lineTo(X(3), p.y + p.h); ctx.closePath(); ctx.fill(); ctx.restore();
  curve(ctx, X(0), X(3), (sx) => p.y + p.h - rho((3 * (sx - p.x)) / p.w), CYAN, 2);
  curve(ctx, X(0), X(3), (sx) => YV(Math.cos((TAU * (sx - p.x)) / (p.w / 3))), 'rgba(196,211,223,.75)', 1.6);
  [0.5, 1.5, 2.5].forEach((x) => glowDot(ctx, { x: X(x), y: YV(-1) + 11 }, 6, WHITE, 'rgba(244,247,250,.2)'));
  txt(ctx, '最低能态的电荷（青）', p.x + 8, p.y + 18, CYAN, 12, 'left', 600);
  txt(ctx, v < 2 ? '势很浅：电荷在整个晶体里铺开，电子几乎是自由的' : '势很深：电荷锁在原子周围，原子间只剩一点点交叠', p.x, p.y + p.h + 24, v < 2 ? CYAN : AMBER, 12);
  // 右：带宽、禁带随 V₁ 怎么变（对数坐标）
  const box = BR_PLOT, B = logBox(box, BR_LO, BR_HI, 0.0001, 400), curvePts = bridgeCurve();
  frame(ctx, box);
  xTicks(ctx, box, B, [0.1, 1, 10, 100], (v) => String(v));
  yTicks(ctx, box, B, [0.001, 1, 100], (v) => String(v));
  txt(ctx, '能量（以 ħ²/2ma² 计）', box.x, box.y - 12, DIM, 12);
  txt(ctx, 'V₁ →', box.x + box.w, box.y + box.h + 40, DIM, 12, 'right');
  plot(ctx, box, B, (x) => 2 * x, 'rgba(255,202,122,.55)', 1.4, [6, 5]);           // 近自由电子：禁带 ≈ 2V₁
  plot(ctx, box, B, () => E0, 'rgba(244,247,250,.4)', 1.2, [3, 5]);                // 近自由电子：带宽由动能定
  plot(ctx, box, B, (x) => brAt(curvePts, x, 'gap'), AMBER, 2.6);
  plot(ctx, box, B, (x) => brAt(curvePts, x, 'w'), CYAN, 2.6);
  marker(ctx, box, B.X(v));
  tag(ctx, '禁带', box.x + 250, B.Y(10) - 30, AMBER);
  tag(ctx, '带宽', box.x + 40, B.Y(E0) - 10, CYAN);
  tag(ctx, '虚线：近自由电子的预言', box.x + 28, box.y + box.h - 44, WHITE);
  txt(ctx, '相同点：研究的都是单电子（非简并）问题，都把次要的相互作用当微扰', 70, 366, INK, 12, 'left', 600);
  txt(ctx, '近自由电子近似', 70, 402, CYAN, 13, 'left', 600);
  txt(ctx, '假定晶格势很弱，电子像自由电子；结果可作', 70, 428, DIM, 12);
  txt(ctx, '为简单金属 Na、K、Al 的粗略近似', 70, 450, DIM, 12);
  txt(ctx, '紧束缚近似', 480, 402, AMBER, 13, 'left', 600);
  txt(ctx, '假定周期势很强，电子绕着固定的原子运动；', 480, 428, DIM, 12);
  txt(ctx, '可作过渡金属 3d 内层电子能带的粗略近似', 480, 450, DIM, 12);
  txt(ctx, `V₁ = ${sci(v)}：带宽 ${sci(lo.width)}，禁带 ${sci(gap)}，带宽 ÷ 禁带 = ${sci(ratio, 2)} → ${ratio > 1 ? '宽带窄隙，像近自由电子' : '窄带宽隙，像紧束缚'}`, 70, 488, WHITE, 13, 'left', 600);
}
// 在缓存曲线上按对数插值
function brAt(pts, v, key) {
  const x = lg(v), x0 = lg(pts[0].v), step = (lg(pts[pts.length - 1].v) - x0) / (pts.length - 1), i = clamp(Math.floor((x - x0) / step), 0, pts.length - 2);
  return pts[i][key] + ((pts[i + 1][key] - pts[i][key]) * (x - x0 - i * step)) / step;
}

// ---------- 能态密度与费米面 ----------
const DS_P = { x: 84, y: 62, w: 320, h: 280 }, DS_3D = { x: 500, y: 74, w: 340, h: 316 };
const dsCam = createCamera();
let ds3 = null, ds3Hist = null, dsGrid = null;
const ds3E = () => ds3 || (ds3 = scEnergies(40));
const DS1_H = chainHistogramTB(400, 40), DS_N = 12;
const dsRange = () => (st.dos.dim === '3d' ? { lo: -6.2, hi: 6.2 } : { lo: -2.1, hi: 2.1 });
function dosBins() { return st.dos.dim === '3d' ? (ds3Hist || (ds3Hist = histogramOf(ds3E(), 40, -6, 6))) : DS1_H; }   // 40 个等宽能量格子里的态数
const disc1 = (E) => Math.asin(clamp(E, -2, 2) / 2) / PI + 0.5;                                                        // 一维带里能量低于 E 的比例（闭式）
function drawDos(ctx) {
  const D = st.dos, three = D.dim === '3d', r = dsRange(), h = dosBins(), bw = (r.hi - r.lo) / 40, total = h.reduce((a, b) => a + b, 0);
  const filled = h.map((n, i) => Math.round(n * clamp((D.ef - r.lo - i * bw) / bw, 0, 1))), fill = filled.reduce((a, b) => a + b, 0) / total;
  const e2 = Math.min(D.ef + D.win, r.hi), dz = Math.round((three ? fractionBelow(ds3E(), e2) - fractionBelow(ds3E(), D.ef) : disc1(e2) - disc1(D.ef)) * (three ? ds3E().length : 400));
  background(ctx, three ? '能态密度与费米面 · 简立方 s 带：每个能量上有多少个态，费米能级填到哪里' : '能态密度与费米面 · 一维紧束缚带：每个能量上有多少个态');
  const box = DS_P, B = linBox(box, r.lo, r.hi, 0, 1), top = Math.max(...h) * 1.1, by = box.y + box.h;
  frame(ctx, box);
  xTicks(ctx, box, B, three ? [-6, -3, 0, 3, 6] : [-2, -1, 0, 1, 2]);
  txt(ctx, '能量 E →', box.x + box.w, box.y - 12, DIM, 12, 'right');
  txt(ctx, '态的数目 N(E)', box.x, box.y - 12, DIM, 12);
  ctx.save(); ctx.fillStyle = 'rgba(255,202,122,.14)'; ctx.fillRect(B.X(D.ef), box.y, Math.max(0, B.X(e2) - B.X(D.ef)), box.h); ctx.restore();
  const colW = box.w / 40;
  h.forEach((n, i) => {
    const hh = (n / top) * box.h, x = box.x + i * colW;
    ctx.fillStyle = 'rgba(118,227,209,.2)'; ctx.fillRect(x + 1, by - hh, colW - 2, hh);
    if (filled[i]) { ctx.fillStyle = 'rgba(118,227,209,.88)'; ctx.fillRect(x + 1, by - (filled[i] / top) * box.h, colW - 2, (filled[i] / top) * box.h); }
  });
  if (three) plot(ctx, box, B, (E) => ((E + 6) ** 0.5 / 6 ** 0.5) * (h[19] / top), 'rgba(244,247,250,.75)', 1.4, [5, 5]);
  else {       // 白线：闭式结果，每个格子里的态数 = 400 × 比例之差
    ctx.save(); ctx.strokeStyle = 'rgba(244,247,250,.75)'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 5]); ctx.beginPath();
    for (let i = 0; i < 40; i += 1) { const n = 400 * (disc1(-2 + (i + 1) * 0.1) - disc1(-2 + i * 0.1)), y = by - (n / top) * box.h; if (!i) ctx.moveTo(box.x + i * colW, y); else ctx.lineTo(box.x + i * colW, y); ctx.lineTo(box.x + (i + 1) * colW, y); }
    ctx.stroke(); ctx.restore();
  }
  marker(ctx, box, B.X(D.ef));
  tag(ctx, `E_F = ${signed(D.ef, 2).replace('+', '')}`, Math.min(B.X(D.ef) + 8, box.x + box.w - 84), box.y + 20, AMBER);
  txt(ctx, `E_F 以下占了 ${pct(fill, 0)} 的态　每个原胞 ${trim(2 * fill, 2)} 个电子`, 64, 392, CYAN, 13, 'left', 600);
  txt(ctx, `ΔE = ${trim(D.win, 2)} 的琥珀窗口里有 ${dz} 个态：N(E) = ΔZ/ΔE ≈ ${trim(dz / Math.max(1e-6, e2 - D.ef), 0)}`, 64, 416, AMBER, 13, 'left', 600);
  txt(ctx, '费米面：k 空间里被电子占据和没被占据的态的分界面', 64, 440, INK, 12);
  txt(ctx, three ? '带底附近 N(E) ∝ √(E − E底)（白色虚线）' : '白色虚线：闭式 N(E)。一维带边处发散：E(k) 在带边最平', 64, 464, DIM, 12);
  txt(ctx, '只有费米面附近的电子才参与热跃迁，决定晶体的各种物理性质', 64, 488, DIM, 12);
  // 右：k 空间。青点是占据的态，亮点是费米面
  const C = DS_3D, view = { center: { x: 0, y: 0, z: 0 }, cx: C.x + C.w / 2, cy: C.y + C.h / 2, scale: 120 }, P = (v) => dsCam.project(v, view);
  txt(ctx, 'k 空间（第一布里渊区）', C.x, C.y - 12, INK, 12, 'left', 600);
  if (three) {
    CUBE_E.forEach(([a, b]) => line(ctx, P(toWorld(CUBE_V[a])), P(toWorld(CUBE_V[b])), 'rgba(151,184,205,.45)', 1));
    if (!dsGrid) { dsGrid = []; for (let a = 0; a < DS_N; a += 1) for (let b = 0; b < DS_N; b += 1) for (let c = 0; c < DS_N; c += 1) dsGrid.push({ a, b, c, E: scBand(-PI + (TAU * a) / DS_N, -PI + (TAU * b) / DS_N, -PI + (TAU * c) / DS_N) }); }
    const idx = (a, b, c) => a * DS_N * DS_N + b * DS_N + c, occ = dsGrid.map((g) => g.E < D.ef), dots = [];
    dsGrid.forEach((g, i) => {
      let edge = false;                       // 旁边有一个占据情况不同的邻居，就在费米面上
      [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([da, db, dc]) => {
        const a = g.a + da, b = g.b + db, c = g.c + dc;
        if (a >= 0 && a < DS_N && b >= 0 && b < DS_N && c >= 0 && c < DS_N && occ[idx(a, b, c)] !== occ[i]) edge = true;
      });
      const p = P(toWorld([-1 + (2 * g.a) / (DS_N - 1), -1 + (2 * g.b) / (DS_N - 1), -1 + (2 * g.c) / (DS_N - 1)]));
      dots.push({ p, edge, o: occ[i] });
    });
    dots.sort((x, y) => x.p.z - y.p.z);
    ctx.fillStyle = 'rgba(151,184,205,.22)';
    ctx.beginPath(); dots.filter((d) => !d.o && !d.edge).forEach((d) => { ctx.moveTo(d.p.x + 1.7, d.p.y); ctx.arc(d.p.x, d.p.y, 1.7, 0, TAU); }); ctx.fill();
    ctx.fillStyle = 'rgba(118,227,209,.5)';
    ctx.beginPath(); dots.filter((d) => d.o && !d.edge).forEach((d) => { ctx.moveTo(d.p.x + 2.2, d.p.y); ctx.arc(d.p.x, d.p.y, 2.2, 0, TAU); }); ctx.fill();
    dots.filter((d) => d.edge).forEach((d) => glowDot(ctx, d.p, 4, WHITE, 'rgba(244,247,250,.3)'));
  } else {
    const cx = C.x + C.w / 2, cy = C.y + C.h / 2, R = 108, kF = Math.acos(clamp(-D.ef / 2, -1, 1));
    ctx.save(); ctx.strokeStyle = AX; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 64; i += 1) {
      const k = -PI + (TAU * (i + 0.5)) / 64, E = -2 * Math.cos(k), p = { x: cx + R * Math.cos(k), y: cy - R * Math.sin(k) };
      glowDot(ctx, p, E < D.ef ? 4.5 : 3, E < D.ef ? CYAN : 'rgba(151,184,205,.45)', E < D.ef ? 'rgba(118,227,209,.3)' : 'rgba(151,184,205,.05)');
    }
    [[kF, '+k_F'], [-kF, '−k_F']].forEach(([k, name]) => { const p = { x: cx + R * Math.cos(k), y: cy - R * Math.sin(k) }; glowDot(ctx, p, 6.5, WHITE, 'rgba(244,247,250,.4)'); txt(ctx, name, p.x + 10, p.y - 10, WHITE, 12, 'left', 600); });
    txt(ctx, 'k = 0', cx + R - 4, cy + 20, DIM, 12, 'left'); txt(ctx, '−π/a、π/a', cx - R + 2, cy + 20, DIM, 12, 'right');
    txt(ctx, `环上是有电子的态（E < E_F）　k_F = ${kPi(kF)}`, C.x + 10, cy + R + 40, CYAN, 12);
  }
  txt(ctx, three ? '亮点：费米面　青点：占据　暗点：空着' : '一维的「费米面」只是两个点 ±k_F', C.x, C.y + C.h + 28, three ? INK : AMBER, 12, 'left', 600);
  txt(ctx, three ? (fill < 0.25 ? '填充很少时，费米面接近一个球' : '填得越多，费米面越贴近布里渊区的立方体') : 'E_F = −2t·cos k_F', C.x, C.y + C.h + 52, INK, 12);
  txt(ctx, three ? '自由电子的等能面是球，费米面也是球' : '拖动费米能级，看两个点往区边界挪', C.x, C.y + C.h + 76, DIM, 12);
}

// ---------- 满带不导电 + 能带的叫法 ----------
const FL_RING = { x: 182, y: 186, r: 100 }, FL_EK = { x: 352, y: 82, w: 216, h: 214 }, FL_NSLOT = 16;
const FL_BANDS = [{ lo: 0, hi: 1 }, { lo: 1.6, hi: 2.6 }, { lo: 3, hi: 3.9 }];
const wrapK = (k) => ((k + PI) % TAU + TAU) % TAU - PI;
const slotK = (i) => -PI + (TAU * (i + 0.5)) / FL_NSLOT;
function drawFull(ctx) {
  const F = st.fl, N = FL_NSLOT, occ = fillSlots(N, F.fill), v = meanVelocity(occ, F.delta), full = F.fill >= 0.999, none = F.fill <= 0.001;
  background(ctx, '满带不导电 · 电场让所有电子的 k 一起挪；满带挪完，分布还是原来的样子');
  // 左：第一布里渊区围成一个环，环上 16 个 k 点，能量低的先填
  const R = FL_RING;
  ctx.save(); ctx.strokeStyle = AX; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(R.x, R.y, R.r, 0, TAU); ctx.stroke(); ctx.restore();
  txt(ctx, '第一布里渊区（围成一个环）', R.x - R.r - 16, R.y - R.r - 34, INK, 12);
  txt(ctx, 'k = 0', R.x + R.r + 10, R.y + 18, DIM, 12, 'left'); txt(ctx, '能量最低', R.x + R.r + 10, R.y + 36, DIM, 12, 'left');
  txt(ctx, 'k = ±π/a', R.x - R.r + 2, R.y + 18, DIM, 12, 'right');
  for (let i = 0; i < N; i += 1) { ctx.fillStyle = 'rgba(151,184,205,.4)'; ctx.beginPath(); ctx.arc(R.x + R.r * Math.cos(slotK(i)), R.y - R.r * Math.sin(slotK(i)), 3, 0, TAU); ctx.fill(); }
  occ.forEach((o, i) => { if (o) glowDot(ctx, { x: R.x + R.r * Math.cos(slotK(i) + F.delta), y: R.y - R.r * Math.sin(slotK(i) + F.delta) }, 6, CYAN, 'rgba(118,227,209,.35)'); });
  if (F.field) {
    ctx.save(); ctx.strokeStyle = AMBER; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(R.x, R.y, R.r + 20, -0.35, -0.95, true); ctx.stroke(); ctx.restore();
    const tip = { x: R.x + (R.r + 20) * Math.cos(0.95), y: R.y + (R.r + 20) * Math.sin(0.95) };
    arrow(ctx, { x: tip.x + 7, y: tip.y + 9.7 }, tip, AMBER, 2.2);
  }
  txt(ctx, F.field ? '电场：所有电子的 k 一起挪' : '电子停在能量最低的 k 点上', R.x, R.y - 8, F.field ? AMBER : INK, 12, 'center');
  txt(ctx, F.field ? `已挪 ${trim(F.delta, 2)} rad` : '（k = 0 附近）', R.x, R.y + 14, F.field ? AMBER : DIM, 13, 'center', 600);
  // 中：E(k) 图上的电子和它们的速度 v = sin k
  const box = FL_EK, B = linBox(box, -PI, PI, -2.4, 2.4);
  frame(ctx, box);
  txt(ctx, 'E(k) = −2t·cos k', box.x, box.y - 12, INK, 12);
  plot(ctx, box, B, (k) => -2 * Math.cos(k), 'rgba(151,184,205,.6)', 1.4);
  txt(ctx, '−π/a', B.X(-PI), box.y + box.h + 20, DIM, 12, 'center'); txt(ctx, 'π/a', B.X(PI), box.y + box.h + 20, DIM, 12, 'right');
  occ.forEach((o, i) => {
    if (!o) return;
    const k = wrapK(slotK(i) + F.delta), x = B.X(k), y = B.Y(-2 * Math.cos(k)), vel = Math.sin(k);
    if (Math.abs(vel) > 0.12) arrow(ctx, { x, y: y - vel * 6 }, { x, y: y - vel * 30 }, 'rgba(244,247,250,.8)', 1.6);
    glowDot(ctx, { x, y }, 5, CYAN, 'rgba(118,227,209,.3)');
  });
  txt(ctx, '箭头：速度 v = dE/dk', box.x, box.y + box.h + 44, DIM, 12);
  // 右：净速度
  txt(ctx, '所有电子的平均速度', 600, 96, INK, 12);
  txt(ctx, `${velStr(v * 2, 3)}`, 600, 140, full ? CYAN : Math.abs(v) > 1e-6 ? AMBER : INK, 28, 'left', 700);
  txt(ctx, '以 2t/ħ 计', 790, 140, DIM, 12);
  if (full) {
    txt(ctx, '满带：挪了等于没挪', 600, 176, CYAN, 13, 'left', 600);
    txt(ctx, '布里渊区首尾相接：右边挪出去的电子', 600, 204, INK, 12);
    txt(ctx, '从左边补回来，分布和原来一模一样', 600, 228, INK, 12);
    txt(ctx, '正负速度成对抵消 → 满带不导电', 600, 256, INK, 12);
  } else if (none) {
    txt(ctx, '带里没有电子', 600, 176, DIM, 13, 'left', 600);
  } else {
    txt(ctx, '未满带：挪起来就有净速度', 600, 176, AMBER, 13, 'left', 600);
    txt(ctx, '电场把整团电子往一边推，', 600, 204, INK, 12);
    txt(ctx, '速度不再成对抵消 → 有电流', 600, 228, INK, 12);
    txt(ctx, Math.abs(v) < 1e-6 ? '此刻恰好挪到对称位置' : '把填充比例调到半满最明显', 600, 256, DIM, 12);
  }
  txt(ctx, F.field ? '把填充拉到 100%：数字一直是 0' : '点「加电场」，再拖填充比例', 600, 292, F.field ? INK : DIM, 12);
  // 下：能带的叫法。点右边的按钮换每条带里的电子
  const desc = describeBands(FL_BANDS.map((b, i) => ({ ...b, fill: F.bands[i] }))), laneY = (i) => 354 + i * 48, topIdx = desc.top;
  txt(ctx, '能带的叫法（每个点是一个电子）', 60, 340, INK, 12, 'left', 600);
  desc.bands.forEach((b, i) => {
    const y = laneY(i), x0 = 130, w = 540, h = 24, part = b.fill > 0 && b.fill < 1;
    ctx.fillStyle = 'rgba(151,184,205,.08)'; ctx.fillRect(x0, y, w, h);
    ctx.strokeStyle = part ? AMBER : 'rgba(196,211,223,.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(x0, y, w, h);
    ctx.fillStyle = CYAN;
    for (let j = 0; j < Math.round(b.fill * 24); j += 1) { ctx.beginPath(); ctx.arc(x0 + 13 + (j * (w - 26)) / 23, y + h / 2, 3.6, 0, TAU); ctx.fill(); }
    txt(ctx, `带 ${i + 1}`, 60, y + 17, INK, 12);
    txt(ctx, b.name.replace('（电子进来就是导带）', '→进电子就成了导带'), x0 + w + 14, y + 17, part ? AMBER : INK, 13, 'left', 600);
  });
  if (desc.gap && topIdx >= 0) {
    line(ctx, { x: 400, y: laneY(topIdx) + 28 }, { x: 400, y: laneY(topIdx + 1) - 3 }, RED, 2);
    txt(ctx, `禁带 ${signed(desc.gap.width, 1).replace('+', '')}`, 412, laneY(topIdx) + 44, RED, 13, 'left', 600);
  }
  txt(ctx, desc.conducts ? '结论：有没填满的带 → 能导电' : '结论：没有未满的带 → 不导电', 600, 318, desc.conducts ? AMBER : INK, 13, 'left', 600);
}

// ---------- 推导闯关（近自由电子的禁带） ----------
// 周期势只留最低一项 V(x)=2V₁cos(2πx/a)；区边界 k=π/a 处 e^(iπx/a) 与 e^(−iπx/a) 简并，
// 两个态被 V₁ 耦合，本征值 E⁰±|V₁|，禁带 2|V₁|；两个驻波的电荷密度一个堆在离子上、一个堆在离子之间。
const DERIVE = {
  title: '近自由电子近似：区边界的禁带',
  qid: 'bloch-derive-nfe', concept: '近自由电子推导',
  lines: [
    '弱周期势只留最低一项：V(x) = 2V₁·cos(2πx/a)',
    '自由电子：E⁰(k) = ħ²k²/2m，ψ = e^(ikx)',
    '区边界 k = π/a：e^(iπx/a) 与 e^(−iπx/a) 能量相同（简并）',
    '两个态被 V₁ 耦合：2×2 矩阵，对角 E⁰、非对角 V₁',
    '本征值 E± = E⁰ ± |V₁| → 禁带 E_g = 2|V₁|',
    '每个 k = nπ/a 处都张开 2|Vₙ|：V₂ 在 2π/a 处张开 2|V₂|'
  ],
  steps: [
    { prompt: '把弱周期势写成傅里叶级数，先只留最低的一项。它长什么样？', options: [
      { t: 'V(x) = 2V₁·cos(2πx/a)', ok: true, why: '对。2V₁cos(2πx/a) = V₁e^(i2πx/a) + V₁e^(−i2πx/a)：两个平面波分量，正好在区边界把 k 与 k − 2π/a 连起来。' },
      { t: 'V(x) = V₀，一个常数', why: '常数项只是把能量整体挪一挪，不会在区边界张开禁带。禁带来自有波矢的周期分量。' },
      { t: 'V(x) = 2V₁·cos(4πx/a)', why: '这是第二个分量 V₂，它在 k = 2π/a 处起作用。区边界的第一个禁带由 2π/a 的分量（V₁）负责。' }
    ] },
    { prompt: '自由电子 E⁰(k) = ħ²k²/2m。在 k = π/a 处，哪个态与它能量相同（简并）？', options: [
      { t: 'k = −π/a', ok: true, why: '对。两个态的 |k| 相同，能量一样；它们相差一个倒格矢 2π/a，正是周期势能把它们连起来的原因。' },
      { t: 'k = 0', why: 'k = 0 的能量是 0，除非 k = π/a 时能量也是 0，否则不简并。' },
      { t: 'k = π/2a', why: '能量只由 |k| 决定，π/2a 与 π/a 的 |k| 不同，能量不同。' }
    ] },
    { prompt: '把这两个态当基，2×2 矩阵的非对角元（耦合强度）是：', options: [
      { t: 'V₁', ok: true, why: '对。V₁e^(i2πx/a) 把 k 变成 k − 2π/a，V₁e^(−i2πx/a) 把 k 变成 k + 2π/a；矩阵元就是 V₁。' },
      { t: '0，两个平面波正交', why: '没有周期势时确实为 0；正是周期势的这一项让它们不再正交，简并才被解除。' },
      { t: '2V₁', why: '2V₁ 是 V(x) 的振幅；写成指数形式后每个分量是 V₁，矩阵元是 V₁。禁带宽度才是 2|V₁|。' }
    ] },
    { prompt: '解这个 2×2 矩阵，两个本征值是：', options: [
      { t: 'E± = E⁰ ± |V₁|', ok: true, why: '对。简并微扰：对角元相同、非对角元 V₁，本征值就往两边各挪 |V₁|。' },
      { t: 'E± = E⁰ ± 2|V₁|', why: '2|V₁| 是两个本征值之差（禁带宽度），单个能级只挪 |V₁|。' },
      { t: 'E± = E⁰，简并没有解除', why: '有非对角耦合时简并一定解除；只有 V₁ = 0 才不劈裂。' }
    ] },
    { prompt: '两个本征态是驻波 cos(πx/a) 和 sin(πx/a)。哪一个能量更低？', options: [
      { t: 'cos(πx/a)：电荷密度 cos² 堆在离子上，⟨V⟩ < 0', ok: true, why: '对。离子处在势的谷底，电荷堆在离子上能量低；sin² 的电荷堆在离子之间，能量高。这就是禁带里两条边差开的原因。' },
      { t: 'sin(πx/a)：电荷堆在离子之间', why: '反了。离子在 x = 0, a, 2a…，cos² 在这些位置最大；sin² 在离子之间最大，能量更高。' },
      { t: '两个驻波能量一样', why: '如果能量一样就不会有禁带。周期势对两种电荷分布的平均值不同，能量才劈开。' }
    ] },
    { prompt: '周期势还有第二项 V₂cos(4πx/a)。它会在哪里张开多大的禁带？', options: [
      { t: 'k = 2π/a 处张开 2|V₂|', ok: true, why: '对。一般规律：k = nπ/a 处张开 2|Vₙ|。第一个禁带 2|V₁| 在 π/a，第二个 2|V₂| 在 2π/a。' },
      { t: 'k = π/a 处张开 2|V₂|', why: '2π/a 的分量耦合的是相差 2π/a 的态，对应的边界是 k = π/a。V₂ 是 4π/a 的分量，边界在 2π/a。' },
      { t: '不会张开禁带', why: '任何非零的周期分量都会在对应边界张开禁带，只是强弱不同。' }
    ] }
  ]
};
function drawDerive(ctx) {
  const d = st.dv, spec = DERIVE, last = spec.lines.length - 1;
  const doneLine = d.finished ? last : d.solved ? Math.min(d.step, last) : d.step - 1;
  background(ctx, `推导闯关 · ${spec.title}`);
  for (let i = 0; i <= doneLine && i <= last; i += 1) {
    const newest = i === doneLine;
    txt(ctx, `${i + 1}.  ${spec.lines[i]}`, 44, 62 + i * 27, newest ? CYAN : INK, 14, 'left', newest ? 600 : 400);
  }
  if (doneLine < 0) txt(ctx, '第一步：在右边的三个选项里选一个，推对了就记在这里', 44, 62, DIM, 12);
  // 下方：势能与两种驻波的电荷密度（为什么禁带会张开）
  const box = { x: 60, y: 250, w: 760, h: 160 }, B = linBox(box, 0, 2, -1.6, 1.6);
  txt(ctx, '周期势 V(x) 与区边界两个驻波的电荷密度', box.x, box.y - 10, INK, 12, 'left', 600);
  frame(ctx, box);
  xTicks(ctx, box, B, [0, 0.5, 1, 1.5, 2], (v) => `${v}a`);
  curve(ctx, box.x, box.x + box.w, (x) => B.Y(0.85 * Math.cos(TAU * (x - box.x) / box.w)), 'rgba(196,211,223,.55)', 1.4, [5, 4]);
  curve(ctx, box.x, box.x + box.w, (x) => B.Y(0.9 * Math.cos(TAU * (x - box.x) / box.w) ** 2 - 0.1), CYAN, 2.2);
  curve(ctx, box.x, box.x + box.w, (x) => B.Y(-0.1 - 0.9 * Math.sin(TAU * (x - box.x) / box.w) ** 2), AMBER, 2.2);
  [0, 1, 2].forEach((i) => glowDot(ctx, { x: B.X(i), y: B.Y(-0.85) }, 5, WHITE, 'rgba(244,247,250,.2)'));
  txt(ctx, '白点：离子（势的谷底）', box.x, box.y + box.h + 44, DIM, 12);
  txt(ctx, '青：cos² 堆在离子上，能量低', box.x + 220, box.y + box.h + 44, CYAN, 12);
  txt(ctx, '琥珀：sin² 堆在离子之间，能量高', box.x + 470, box.y + box.h + 44, AMBER, 12);
  if (d.finished) txt(ctx, `推完了${d.dirty ? '（中间选错过，记为待复习）' : '，一次都没选错'}。`, 44, 486, d.dirty ? AMBER : CYAN, 13, 'left', 600);
}
function updateDerivePanel() {
  const d = st.dv, spec = DERIVE, step = spec.steps[d.step];
  $('#blDeriveProgress').textContent = d.finished ? `${spec.lines.length} 步全部推完` : `第 ${d.step + 1} / ${spec.steps.length} 步`;
  $('#blDerivePrompt').textContent = step.prompt;
  // 正确选项的位置随步数轮换，避免「总选第一个」也能过
  const rot = d.step % 3, order = [rot, (rot + 1) % 3, (rot + 2) % 3];
  $('#blDeriveChoices').innerHTML = order.map((i) => {
    const o = step.options[i], cls = d.bad === i ? 'bad' : d.solved && o.ok ? 'ok' : '', off = d.finished || d.solved || d.bad === i ? ' disabled' : '';
    return `<button type="button" class="${cls}" data-bl-choice="${i}"${off}>${o.t}</button>`;
  }).join('');
  const next = $('#blDeriveNext');
  next.classList.toggle('hidden', !d.solved || d.finished);
  next.textContent = d.step >= spec.steps.length - 1 ? '收尾' : '下一步';
  const ex = $('#blDeriveExplain');
  ex.textContent = d.explain || (d.finished ? '' : '选一个答案。选错了会告诉你为什么，可以接着试。');
  ex.classList.toggle('is-ok', d.solved); ex.classList.toggle('is-bad', !d.solved && !!d.explain);
  const fin = $('#blDeriveDone');
  fin.classList.toggle('hidden', !d.finished);
  fin.classList.toggle('ok', d.finished && !d.dirty); fin.classList.toggle('bad', d.finished && d.dirty);
  $('#blDeriveDoneText').textContent = d.finished ? `你把这条推导走了一遍${d.dirty ? '，中途有选错的地方，记为待复习' : '，一次都没有选错'}。` : '';
}
function deriveChoose(i) {
  const d = st.dv, opt = DERIVE.steps[d.step]?.options[i];
  if (!opt || d.solved || d.finished || d.bad === i) return;
  if (opt.ok) { d.solved = true; d.explain = opt.why; } else { d.dirty = true; d.bad = i; d.explain = opt.why; }
  kit.apply(true);
}
function deriveNext() {
  const d = st.dv;
  if (!d.solved || d.finished) return;
  if (d.step >= DERIVE.steps.length - 1) { d.finished = true; addQuizRecord(DERIVE.qid, DERIVE.concept, !d.dirty); }
  else d.step += 1;
  d.solved = false; d.bad = null; d.explain = '';
  kit.apply(true);
}
function deriveRestart() {
  Object.assign(st.dv, { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false });
  kit.apply(true);
}

// ---------- 总调度 ----------
// 平均速度：数值上是 10⁻¹⁷ 这种舍入误差时直接写 0
const velStr = (x, d) => (Math.abs(x) < 1e-9 ? '0' : signed(x, d));
const MODES = { approx: drawApprox, bloch: drawBloch, judge: drawJudge, nfe: drawNfe, tb: drawTb, bridge: drawBridge, dos: drawDos, full: drawFull, derive: drawDerive };
const TITLES = {
  approx: ['三大近似 · 从 10²³ 个粒子到一个电子', '打开右边三道闸门，看左上的图怎么一步步变简单。再把右边原子排列的乱度调大：能带并没有消失。'],
  bloch: ['布洛赫定理 · ψ(x + a) = e^(ika)ψ(x)', '拖动圆上的相位点，或者换一个周期函数 u(x)。看相邻两个原胞的对应点：波函数只差一个相位，几率完全相同。'],
  judge: ['布洛赫判定器 · 笔记 p36 的习题', '原胞 2 的波函数要乘上 e^(ika) 才能和原胞 1 重合。拖动圆上的点找这个相位；找不到再点「揭晓答案」。'],
  nfe: ['近自由电子近似 · 区边界张开一个禁带', '把周期势调强，抛物线在 k = ±π/a 处被拉开 2|V₁|。再调 V₂：第二个区边界也会张开。M 控制平面波数量，可看禁带是否收敛。'],
  tb: ['紧束缚近似 · N 条能级摊成一个带', '把原子数从 1 拉到 200，能级越来越密。右边是简立方 s 带：拖动琥珀点，读出 Γ、X、R 三点的能量。'],
  bridge: ['两种近似 · 同一个周期势的强弱两端', '左右拖动 V₁：势很浅时电子几乎是自由的，势很深时电子被锁在原子周围。两种近似各管一段。'],
  dos: ['能态密度与费米面 · 费米能级填到哪里', '在左边的直方图上左右拖动费米能级 E_F：右边 k 空间里被点亮的范围跟着变。琥珀窗口读出 N(E) = ΔZ/ΔE。'],
  full: ['满带不导电 · 电场挪不动一整条带', '先把填充拉到 100% 再加电场：平均速度一直是 0。调到半满再试。下方点按钮给三条带放电子，看它们各叫什么。'],
  derive: ['推导闯关 · 近自由电子的禁带自己推', '六步推出区边界为什么张开 2|V₁| 的禁带：傅里叶分量、简并、2×2 矩阵、驻波电荷密度。每一步三个选项，选对了才往下走。']
};
const NOTES_OF = { approx: ['c4-01'], bloch: ['c4-02'], judge: ['c4-03'], nfe: ['c4-04'], tb: ['c4-05'], bridge: ['c4-06'], dos: ['c4-07'], full: ['c4-08', 'c4-09'], derive: ['c4-04'] };
const DEFAULTS = {
  ap: { adiabatic: false, mean: false, periodic: false, delta: 0 }, bl: { k: 0.6, u: 'weak' }, jd: { id: 'sin', k: 1, revealed: false, found: false },
  nfe: { v1: 0.4, v2: 0, k: 2.6, M: 8 }, tb: { n: 5, k: [0.6, 0.3, 0], J: 1 }, br: { lg: -0.7 }, dos: { dim: '3d', ef: 0, win: 0.2 }, fl: { fill: 1, field: false, delta: 0, bands: [1, 0.5, 0] },
  dv: { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false }
};
function overlayText(m) {
  if (m === 'approx') return [st.ap.adiabatic, st.ap.mean, st.ap.periodic].filter(Boolean).length + ' / 3 道闸门';
  if (m === 'bloch') return `k = ${trim(st.bl.k, 2)} π/a`;
  if (m === 'judge') { const j = judgeState(); return j.err < 0.02 ? '重合了' : `还差 ${pct(j.err, 0)}`; }
  if (m === 'nfe') return `E_g = ${trim(zoneGap([st.nfe.v1, st.nfe.v2], st.nfe.M), 2)} ≈ 2|V₁|`;
  if (m === 'tb') return `E = ${signed(scBand(st.tb.k[0] * PI, st.tb.k[1] * PI, st.tb.k[2] * PI, st.tb.J), 2)} J₁`;
  if (m === 'bridge') return `带宽 ÷ 禁带 = ${sci(lowestBand([10 ** st.br.lg], 8).width / zoneGap([10 ** st.br.lg], 8), 2)}`;
  if (m === 'dos') return `E_F = ${signed(st.dos.ef, 2).replace('+', '')}`;
  if (m === 'derive') return st.dv.finished ? '推完了' : `${Math.min(st.dv.step + 1, DERIVE.steps.length)} / ${DERIVE.steps.length} 步`;
  return `平均速度 ${velStr(meanVelocity(fillSlots(FL_NSLOT, st.fl.fill), st.fl.delta) * 2, 2)}`;
}
// 控件始终跟着状态走：从「→ 去验证」跳过来时控件也要同步
function syncInputs() {
  const v = (id, x) => { const el = $(id); if (el && el.value !== String(x)) el.value = String(x); };
  const c = (id, x) => { const el = $(id); if (el) el.checked = Boolean(x); };
  c('#blApAdiabatic', st.ap.adiabatic); c('#blApMean', st.ap.mean); c('#blApPeriodic', st.ap.periodic); v('#blApDelta', st.ap.delta.toFixed(2));
  v('#blBlK', st.bl.k.toFixed(2)); v('#blBlU', st.bl.u);
  v('#blTbN', st.tb.n); v('#blTbK1', st.tb.k[0].toFixed(2)); v('#blTbK2', st.tb.k[1].toFixed(2)); v('#blTbK3', st.tb.k[2].toFixed(2)); v('#blTbJ', st.tb.J.toFixed(2));
  v('#blNfV1', st.nfe.v1.toFixed(2)); v('#blNfV2', st.nfe.v2.toFixed(2)); v('#blNfM', st.nfe.M); v('#blBrV', st.br.lg.toFixed(3));
  v('#blDsDim', st.dos.dim); v('#blDsEf', st.dos.ef.toFixed(2)); v('#blDsWin', st.dos.win.toFixed(2)); v('#blFlFill', st.fl.fill.toFixed(2)); c('#blFlField', st.fl.field);
}
function updatePanels(mode) {
  syncInputs();
  if (mode === 'approx') {
    const A = st.ap, on = [A.adiabatic, A.mean, A.periodic].filter(Boolean).length, bodies = A.adiabatic ? 8 : 14, d = amorphous(A.delta);
    $('#blApFacts').innerHTML = factRow('要跟的粒子', A.adiabatic ? '8 个电子（离子不动了）' : '14 个（6 个离子 + 8 个电子）')
      + factRow('两两相互作用', A.mean ? '0 对（换成了平均势）' : `${(bodies * (bodies - 1)) / 2} 对`) + factRow('已打开的闸门', `${on} / 3`)
      + factRow('方程', on === 3 ? '单电子的薛定谔方程' : '还没走完：三道都打开才是单电子方程')
      + factRow(`非晶链 δ = ${trim(A.delta, 2)} a：90% 能级的范围`, `${signed(d.e[24], 2)} 到 ${signed(d.e[216], 2)}`);
    $('#blApDeltaOut').textContent = `${trim(A.delta, 2)} a`;
  } else if (mode === 'bloch') {
    const B = st.bl, r1 = uOf(B.u, 0.3);
    $('#blBlFacts').innerHTML = factRow('k', kPi(B.k * PI)) + factRow('相邻原胞间的相位 ka', `${trim(B.k, 2)} π = ${trim(B.k * 180, 0)}°`)
      + factRow('|ψ(x₀)| 和 |ψ(x₀+a)|', `${trim(r1, 3)} 和 ${trim(r1, 3)}`) + factRow('ħk 是什么', B.u === 'plane' ? '平面波：真实动量' : '准动量（晶体动量）');
    $('#blBlKOut').textContent = `${trim(B.k, 2)} π/a`;
  } else if (mode === 'judge') {
    const { J, c, err, ans } = judgeState();
    $$('#blochView [data-bl-cand]').forEach((b) => b.classList.toggle('active', b.dataset.blCand === st.jd.id));
    $('#blJdFacts').innerHTML = factRow('候选函数', c.tex) + factRow('你给的 e^(ika)', cplxText(Math.cos(J.k * PI), Math.sin(J.k * PI))) + factRow('重合程度', pct(1 - err, 0))
      + (ans ? factRow(ans.ok ? '答案' : '结论', ans.ok ? `e^(ika) = ${cplxText(...ans.phase)}，k = ${familyText(ans.k)}` : '不是周期为 a 的布洛赫函数') : '');
  } else if (mode === 'nfe') {
    const F = st.nfe, V = [F.v1, F.v2], g2 = planeWaves(V, TAU, F.M), gap = zoneGap(V, F.M), gapBig = zoneGap(V, Math.min(16, F.M + 4));
    $('#blNfFacts').innerHTML = factRow('区边界 k = π/a 的禁带', `${trim(gap, 3)}　公式 2|V₁| = ${trim(2 * F.v1, 2)}`)
      + factRow('k = 2π/a 的禁带', `${trim(g2[2] - g2[1], 3)}　公式 2|V₂| = ${trim(2 * F.v2, 2)}`) + factRow('最低带的宽度', `${trim(lowestBand(V, F.M).width, 3)}（由动能决定）`)
      + factRow('平面波数量', `${2 * F.M + 1} 个（M = ${F.M}）`) + factRow('截断误差估计', Math.abs(gap - gapBig) < 1e-6 ? '已收敛（再加平面波也不变）' : `M 加到 ${Math.min(16, F.M + 4)} 时禁带变化 ${sci(Math.abs(gap - gapBig), 2)}`);
    $('#blNfV1Out').textContent = trim(F.v1, 2); $('#blNfV2Out').textContent = trim(F.v2, 2); $('#blNfMOut').textContent = `M = ${F.M}`;
  } else if (mode === 'tb') {
    const T = st.tb, J = T.J, e = (k) => scBand(k[0] * PI, k[1] * PI, k[2] * PI, J);
    $('#blTbFacts').innerHTML = factRow('E(Γ)', `${signed(e([0, 0, 0]), 1)} J₁`) + factRow('E(X)', `${signed(e([1, 0, 0]), 1)} J₁`) + factRow('E(R)', `${signed(e([1, 1, 1]), 1)} J₁`)
      + factRow('带宽 = E_R − E_Γ', `${trim(e([1, 1, 1]) - e([0, 0, 0]), 1)} J₁`) + factRow('原子数 N', `${N_LIST[T.n]}，相邻能级最大间距 ${sci(maxSpacing(chainLevels(N_LIST[T.n], J)))}`);
    $('#blTbNOut').textContent = String(N_LIST[T.n]); $('#blTbJOut').textContent = `${trim(J, 2)} J₁`;
    $('#blTbKOut').textContent = `(${T.k.map((x) => trim(x, 1)).join(', ')})π/a`;
  } else if (mode === 'bridge') {
    const v = 10 ** st.br.lg, lo = lowestBand([v], 8), gap = zoneGap([v], 8);
    $('#blBrFacts').innerHTML = factRow('V₁', sci(v)) + factRow('最低带的宽度', sci(lo.width)) + factRow('第一条禁带', sci(gap))
      + factRow('近自由电子的预言', `带宽 ≈ ${trim(E0, 2)}，禁带 ≈ 2V₁ = ${trim(2 * v, 2)}`) + factRow('带宽 ÷ 禁带', `${sci(lo.width / gap, 2)}：${lo.width > gap ? '宽带窄隙' : '窄带宽隙'}`);
    $('#blBrVOut').textContent = sci(v);
  } else if (mode === 'dos') {
    const D = st.dos, three = D.dim === '3d', h = dosBins(), total = h.reduce((a, b) => a + b, 0), r = dsRange(), bw = (r.hi - r.lo) / 40;
    const fill = h.reduce((acc, n, i) => acc + n * clamp((D.ef - r.lo - i * bw) / bw, 0, 1), 0) / total;
    $('#blDsFacts').innerHTML = factRow('费米能级 E_F', `${signed(D.ef, 2).replace('+', '')}（以 ${three ? 'J₁' : 't'} 计）`) + factRow('E_F 以下的态', `${pct(fill, 1)}，每个原胞 ${trim(2 * fill, 2)} 个电子`)
      + factRow('总态数', `${total.toLocaleString('en-US')} 个（k 网格 ${three ? '40³' : '400'}）`) + factRow(three ? '3D 带底' : '1D 带边', three ? 'N(E) ∝ √(E − E底)' : 'N(E) = 1/(π√(4t² − E²)) 发散');
    $('#blDsEfOut').textContent = signed(D.ef, 2).replace('+', ''); $('#blDsWinOut').textContent = trim(D.win, 2);
  } else if (mode === 'derive') {
    updateDerivePanel();
  } else if (mode === 'full') {
    const F = st.fl, occ = fillSlots(FL_NSLOT, F.fill), desc = describeBands(FL_BANDS.map((b, i) => ({ ...b, fill: F.bands[i] })));
    $('#blFlFacts').innerHTML = factRow('占据的态', `${occ.reduce((a, b) => a + b, 0)} / ${FL_NSLOT}`) + factRow('平均速度（以 2t/ħ 计）', velStr(meanVelocity(occ, F.delta) * 2, 3))
      + factRow(F.fill >= 0.999 ? '满带' : '未满带', F.fill >= 0.999 ? '不导电' : '能导电')
      + desc.bands.map((b, i) => factRow(`带 ${i + 1}`, b.name)).join('') + (desc.gap ? factRow('禁带宽度', signed(desc.gap.width, 1).replace('+', '')) : '') + factRow('结论', desc.conducts ? '有未满的带，导电' : '没有未满的带，不导电');
    $('#blFlFillOut').textContent = pct(F.fill, 0);
    $$('#blochView [data-bl-band]').forEach((b) => { const [i, f] = b.dataset.blBand.split(',').map(Number); b.classList.toggle('active', Math.abs(st.fl.bands[i] - f) < 1e-6); });
  }
}
const ACT_MODE = { approx: 'approx', derive: 'derive', 'approx-all': 'approx', 'approx-amorphous': 'approx', theorem: 'bloch', 'theorem-plane': 'bloch', judge: 'judge', 'judge-icos': 'judge', 'judge-sum': 'judge', 'judge-mix': 'judge', 'judge-cos32': 'judge', nfe: 'nfe', 'nfe-strong': 'nfe', 'nfe-v2': 'nfe', tb: 'tb', 'tb-many': 'tb', 'tb-gamma': 'tb', 'tb-x': 'tb', 'tb-r': 'tb', bridge: 'bridge', 'bridge-strong': 'bridge', dos: 'dos', 'dos-1d': 'dos', 'dos-low': 'dos', full: 'full', 'full-half': 'full', 'full-field': 'full', names: 'full', 'names-semi': 'full' };
let kit = null;
export function setBlochMode(mode) { if (kit) kit.setMode(mode); }
export function refreshBlochLayout() { if (kit) kit.refresh(); }
export function setBlochActive(on) { if (kit) kit.setActive(on); }

export function initBlochLab() {
  kit = createLab({
    section: $('#blochView'), attr: 'data-bl', canvasId: 'blochCanvas', modes: MODES, titles: TITLES, notesOf: (m) => NOTES_OF[m] || [], overlayText,
    updatePanels,
    animate: (m, dt) => {
      if (m === 'full' && st.fl.field) st.fl.delta = (st.fl.delta + dt * 1.4) % TAU;
      return m === 'approx' || (m === 'full' && st.fl.field);
    },
    onReset: () => { Object.keys(st).forEach((k) => Object.assign(st[k], JSON.parse(JSON.stringify(DEFAULTS[k])))); tbCam.preset(); dsCam.preset(); }
  });
  kit.init();
  const only = (mode, hit) => (pt) => (kit.S.mode === mode ? hit(pt) : null);
  // 画布拖动：布洛赫定理（拖相位点）、判定器（拖相位点）、近自由电子（拖 k）、简立方 s 带（拖 k 点）、态密度（拖 E_F、转 k 空间）
  kit.draggers.push(
    only('bloch', dialHit(BL_DIAL, (a) => { st.bl.k = +((a < 0 ? a + TAU : a) / PI).toFixed(2); })),
    only('judge', dialHit(JD_DIAL, (a) => { st.jd.k = +((a < 0 ? a + TAU : a) / PI).toFixed(3); })),
    only('nfe', (pt) => (inside(pt, NF_Z, 18) ? (p) => { st.nfe.k = +clamp(linBox(NF_Z, 2.3, 3.9, 0, 1).inv(p.x), 2.3, 3.9).toFixed(2); } : null)),
    only('tb', (pt) => (inside(pt, TB_CUBE) ? (() => { let prev = null; return (p) => { if (prev) { st.tb.k[0] = +clamp(st.tb.k[0] + (p.x - prev.x) * 0.012, -1, 1).toFixed(2); st.tb.k[1] = +clamp(st.tb.k[1] - (p.y - prev.y) * 0.012, -1, 1).toFixed(2); } prev = p; }; })() : null)),
    only('dos', (pt) => {
      const r = dsRange();
      if (pt.x < DS_3D.x - 20) return inside(pt, DS_P, 16) ? (p) => { st.dos.ef = +clamp(linBox(DS_P, r.lo, r.hi, 0, 1).inv(p.x), r.lo, r.hi).toFixed(2); } : null;
      return st.dos.dim === '3d' ? (() => { let prev = null; return (p) => { if (prev) dsCam.rotateBy(p.x - prev.x, p.y - prev.y); prev = p; }; })() : null;
    })
  );
  // 三大近似
  kit.bind('#blApAdiabatic', (el) => { st.ap.adiabatic = el.checked; }, 'change');
  kit.bind('#blApMean', (el) => { st.ap.mean = el.checked; }, 'change');
  kit.bind('#blApPeriodic', (el) => { st.ap.periodic = el.checked; }, 'change');
  kit.bind('#blApDelta', (el) => { st.ap.delta = Number(el.value); });
  // 布洛赫定理
  kit.bind('#blBlK', (el) => { st.bl.k = Number(el.value); });
  kit.bind('#blBlU', (el) => { st.bl.u = el.value; }, 'change');
  // 布洛赫判定器
  kit.bindBtn('#blochView [data-bl-cand]', (b) => { Object.assign(st.jd, { id: b.dataset.blCand, k: 1, revealed: false, found: false }); });
  kit.bind('#blJdReveal', () => { const c = CANDIDATES.find((x) => x.id === st.jd.id), s = solveBlochK(c.psi); Object.assign(st.jd, { revealed: true, k: s.ok ? +(s.k / PI).toFixed(3) : st.jd.k }, 'click'); });
  // 近自由电子
  kit.bind('#blNfV1', (el) => { st.nfe.v1 = Number(el.value); });
  kit.bind('#blNfV2', (el) => { st.nfe.v2 = Number(el.value); });
  kit.bind('#blNfM', (el) => { st.nfe.M = Number(el.value); });
  // 紧束缚近似
  kit.bind('#blTbN', (el) => { st.tb.n = Number(el.value); });
  kit.bind('#blTbK1', (el) => { st.tb.k[0] = Number(el.value); });
  kit.bind('#blTbK2', (el) => { st.tb.k[1] = Number(el.value); });
  kit.bind('#blTbK3', (el) => { st.tb.k[2] = Number(el.value); });
  kit.bind('#blTbJ', (el) => { st.tb.J = Number(el.value); });
  kit.bindBtn('#blochView [data-bl-sc]', (b) => { st.tb.k = SC_LABEL.find(([n]) => n === b.dataset.blSc)[1].slice(); });
  // 两种近似
  kit.bind('#blBrV', (el) => { st.br.lg = Number(el.value); });
  // 态密度与费米面
  kit.bind('#blDsDim', (el) => { st.dos.dim = el.value; }, 'change');
  kit.bind('#blDsEf', (el) => { st.dos.ef = Number(el.value); });
  kit.bind('#blDsWin', (el) => { st.dos.win = Number(el.value); });
  // 满带不导电
  kit.bind('#blFlFill', (el) => { st.fl.fill = Number(el.value); });
  kit.bind('#blFlField', (el) => { st.fl.field = el.checked; }, 'change');
  kit.bindBtn('#blochView [data-bl-band]', (b) => { const [i, f] = b.dataset.blBand.split(',').map(Number); st.fl.bands[i] = f; });
  // 推导闯关
  kit.q('#blDeriveChoices').addEventListener('click', (e) => { const b = e.target.closest('[data-bl-choice]'); if (b) deriveChoose(Number(b.dataset.blChoice)); });
  kit.q('#blDeriveNext').addEventListener('click', deriveNext);
  kit.q('#blDeriveRestart').addEventListener('click', deriveRestart);
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goBloch(act) {
  const on = (o) => Object.assign(st.ap, o);
  if (act === 'bloch-approx') on({ adiabatic: false, mean: false, periodic: false });
  else if (act === 'bloch-approx-all') on({ adiabatic: true, mean: true, periodic: true });
  else if (act === 'bloch-approx-amorphous') on({ adiabatic: true, mean: true, periodic: true, delta: 0.4 });
  else if (act === 'bloch-theorem') Object.assign(st.bl, { k: 0.6, u: 'weak' });
  else if (act === 'bloch-theorem-plane') Object.assign(st.bl, { k: 0.6, u: 'plane' });
  else if (act.startsWith('bloch-judge')) Object.assign(st.jd, { id: act.slice(12) || 'sin', k: 1, revealed: false, found: false });   // bloch-judge-icos / -sum / -mix / -cos32：换成那一个候选函数
  else if (act === 'bloch-nfe') Object.assign(st.nfe, { v1: 0.4, v2: 0 });
  else if (act === 'bloch-nfe-strong') Object.assign(st.nfe, { v1: 1.2, v2: 0 });
  else if (act === 'bloch-nfe-v2') Object.assign(st.nfe, { v2: 0.5 });
  else if (act === 'bloch-tb') Object.assign(st.tb, { n: 5 });
  else if (act === 'bloch-tb-many') Object.assign(st.tb, { n: 16 });
  else if (act === 'bloch-tb-gamma') Object.assign(st.tb, { k: [0, 0, 0] });
  else if (act === 'bloch-tb-x') Object.assign(st.tb, { k: [1, 0, 0] });
  else if (act === 'bloch-tb-r') Object.assign(st.tb, { k: [1, 1, 1] });
  else if (act === 'bloch-bridge') Object.assign(st.br, { lg: -0.7 });
  else if (act === 'bloch-bridge-strong') Object.assign(st.br, { lg: 1.7 });
  else if (act === 'bloch-derive') { deriveRestart(); }
  else if (act === 'bloch-dos') Object.assign(st.dos, { dim: '3d', ef: 0 });
  else if (act === 'bloch-dos-1d') Object.assign(st.dos, { dim: '1d', ef: 0.5 });
  else if (act === 'bloch-dos-low') Object.assign(st.dos, { dim: '3d', ef: -4.5 });
  else if (act === 'bloch-full') Object.assign(st.fl, { fill: 1, field: false, delta: 0 });
  else if (act === 'bloch-full-half') Object.assign(st.fl, { fill: 0.5, field: false, delta: 0 });
  else if (act === 'bloch-full-field') Object.assign(st.fl, { fill: 0.5, field: true, delta: 0.6 });
  else if (act === 'bloch-names') Object.assign(st.fl, { bands: [1, 0, 0] });
  else if (act === 'bloch-names-semi') Object.assign(st.fl, { bands: [1, 0.2, 0] });
  kit.setMode(ACT_MODE[act.slice(6)] || 'approx');
  return 'blochCanvas';
}
