// latt-model.js —— 晶格振动的纯数学层（笔记第三章 p17–29）。不碰 DOM，全部可被 tests/ 直接断言。
// 约定：单原子链 a = 1 是原子间距；双原子链 a = 1 是最近邻间距（一个原胞 = 2a）；力常数 β；轻原子 m；重原子 M。
// 单原子链  ω² = (2β/m)(1 − cos q) = (4β/m) sin²(q/2)，第一布里渊区 −π/a < q ≤ π/a
// 双原子链  ω² = β(m+M)/(mM) · [1 ± √(1 − 4mM sin²q/(m+M)²)]，第一布里渊区 −π/2a < q ≤ π/2a
import { crystals, primitiveVectors, cellVectors, cellVolume } from './crystal-model.js?v=0.20.0';

const TAU = Math.PI * 2;

// ---------- 复数：复波数与稳态响应都要用 ----------
const C = (re, im = 0) => ({ re, im });
const csub = (a, b) => C(a.re - b.re, a.im - b.im);
const cmul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const cdiv = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
export const cabs = (a) => Math.hypot(a.re, a.im);

// 复数三对角方程组的追赶法（ Thomas 算法）：a[n] x[n−1] + b[n] x[n] + c[n] x[n+1] = d[n]
export function solveTridiagonal(a, b, c, d) {
  const n = b.length, cp = new Array(n), dp = new Array(n);
  cp[0] = cdiv(c[0], b[0]); dp[0] = cdiv(d[0], b[0]);
  for (let i = 1; i < n; i += 1) {
    const pivot = csub(b[i], cmul(a[i], cp[i - 1]));
    cp[i] = i < n - 1 ? cdiv(c[i], pivot) : C(0);
    dp[i] = cdiv(csub(d[i], cmul(a[i], dp[i - 1])), pivot);
  }
  const x = new Array(n);
  x[n - 1] = dp[n - 1];
  for (let i = n - 2; i >= 0; i -= 1) x[i] = csub(dp[i], cmul(cp[i], x[i + 1]));
  return x;
}

// ---------- 一维单原子链 ----------
export const monoOmega2 = (q, m = 1, beta = 1) => (2 * beta / m) * (1 - Math.cos(q));
export const monoOmega = (q, m = 1, beta = 1) => Math.sqrt(Math.max(0, monoOmega2(q, m, beta)));
// 长波极限下 ω = (√(β/m)) q，这根斜率就是链上的声速；区边界 q = π/a 处 ω 最大
export function monoLimits(m = 1, beta = 1) {
  return { omegaMax: 2 * Math.sqrt(beta / m), sound: Math.sqrt(beta / m), qMax: Math.PI };
}
export const monoGroupVelocity = (q, m = 1, beta = 1) => Math.sqrt(beta / m) * Math.cos(q / 2);

// 同一组原子位移的「另一个波长」：q 与 q + 2π/a 在原子所在的位置上取值完全相同
export const aliasQ = (q) => q + TAU;
export const aliasPair = (q) => {
  const q2 = aliasQ(q);
  return { q, q2, lambda1: TAU / q, lambda2: TAU / q2, omega: monoOmega(q), omega2: monoOmega(q2), phase: q };
};

// ---------- 周期性边界条件（玻恩–卡门） ----------
// q = 2πl/(Na)，l 取 0, 1, …, ⌊N/2⌋ 和 −1, …, −(⌈N/2⌉−1)：不管 N 是奇是偶都恰好 N 个，正好落在第一布里渊区里
export function bornKarman(N) {
  const out = [];
  for (let l = 0; l <= Math.floor(N / 2); l += 1) out.push(l);
  for (let l = -1; l >= -Math.ceil(N / 2) + 1; l -= 1) out.push(l);
  return out;
}
// 环上首尾相接的条件：u_{j+N} = u_j 要求 l 是整数。非整数时接缝对不上，返回对不上的程度（弧度）
export function ringCloses(l) {
  const err = l - Math.round(l);
  return { ok: Math.abs(err) < 1e-9, err, seam: TAU * Math.abs(err), l: Math.round(l) };
}
// 环上第 j 个原子的位移（逆时针排一圈，相位随角度均匀分布），用来画「首尾相接」
export const ringWave = (l, j, N, t) => Math.cos(l * TAU * j / N - t);

// ---------- 一维双原子链 ----------
// branch: 'acoustic' 声学支 / 'optical' 光学支。q 以最近邻间距 a 为单位，|q| ≤ π/2
export function diatomicOmega2(q, branch = 'acoustic', m = 1, M = 2, beta = 1) {
  const s = beta * (m + M) / (m * M);
  const d = Math.sqrt(Math.max(0, s * s - 4 * beta * beta * Math.sin(q) ** 2 / (m * M)));
  return branch === 'optical' ? s + d : s - d;
}
export const diatomicOmega = (q, branch, m, M, beta) => Math.sqrt(diatomicOmega2(q, branch, m, M, beta));
// 区边界 q = π/2a：声学支最高 √(2β/M)、光学支最低 √(2β/m)；区中心 q = 0 光学支最高 √(2β(m+M)/(mM))
export function diatomicLimits(m = 1, M = 2, beta = 1) {
  return {
    wAMax: Math.sqrt(2 * beta / M), wOMin: Math.sqrt(2 * beta / m),
    wOMax: Math.sqrt(2 * beta * (m + M) / (m * M)), sound: Math.sqrt(2 * beta / (m + M)), qMax: Math.PI / 2
  };
}
// 某个 (q, 支) 下两种原子各自动多少：A 是轻原子(质量 m)的振幅，B 是它右边相邻重原子(质量 M)的振幅。
// B/A = (2β − mω²)/(2β cos q)。q → 0 声学支 B/A = 1（同相），光学支 B/A = −m/M（质心不动）；
// 区边界 cos q = 0：声学支轻原子静止、重原子动，光学支反过来
export function diatomicMode(q, branch = 'acoustic', m = 1, M = 2, beta = 1) {
  const omega2 = diatomicOmega2(q, branch, m, M, beta);
  const omega = Math.sqrt(omega2);
  const c = Math.cos(q), num = 2 * beta - m * omega2;
  let A, B;
  if (Math.abs(c) < 1e-6) { A = branch === 'acoustic' ? 0 : 1; B = branch === 'acoustic' ? 1 : 0; }
  else { A = 1; B = num / (2 * beta * c); }
  const peak = Math.max(Math.abs(A), Math.abs(B)) || 1;
  A /= peak; B /= peak;
  let regime = 'same';                       // 同相：质心和质心相对振动两种都有
  if (Math.abs(q) < 1e-6 && branch === 'optical') regime = 'com';          // 质心不动，两种原子反相
  else if (Math.abs(c) < 1e-6) regime = branch === 'acoustic' ? 'heavy' : 'light';   // 一种原子静止
  else if (Math.sign(A) !== Math.sign(B)) regime = 'against';
  return { omega, omega2, A, B, ratio: A ? B / A : Infinity, regime, group: (diatomicOmega(q + 1e-5, branch, m, M, beta) - diatomicOmega(q - 1e-5, branch, m, M, beta)) / 2e-5 };
}
// 频率给定时双原子链的波数：通带内是实数；落在频率隙里 q = π/2a + iκ（每过一个原子振幅乘 e^{−κ}）；
// 高过光学支最高频率 q = iκ
export function diatomicQ(omega, m = 1, M = 2, beta = 1) {
  const s = beta * (m + M) / (m * M), t = 4 * beta * beta / (m * M);
  const z = (s * s - (omega * omega - s) ** 2) / t;          // = sin²q
  if (z > 1) return { re: Math.PI / 2, im: Math.acosh(Math.sqrt(z)), propagating: false, branch: 'gap' };
  if (z < 0) return { re: 0, im: Math.asinh(Math.sqrt(-z)), propagating: false, branch: 'above' };
  const q = Math.asin(Math.min(1, Math.sqrt(z)));
  return { re: q, im: 0, propagating: true, branch: omega * omega >= s ? 'optical' : 'acoustic' };
}

// ---------- 通带 / 阻带（滤波器） ----------
export function passBands(kind = 'mono', M = 2, m = 1, beta = 1) {
  if (kind === 'mono') return [{ lo: 0, hi: monoLimits(m, beta).omegaMax, branch: 'mono' }];
  const L = diatomicLimits(m, M, beta);
  return [{ lo: 0, hi: L.wAMax, branch: 'acoustic' }, { lo: L.wOMin, hi: L.wOMax, branch: 'optical' }];
}
export function bandIndex(omega, kind, M, m = 1, beta = 1) {
  return passBands(kind, M, m, beta).findIndex((b) => omega >= b.lo - 1e-12 && omega <= b.hi + 1e-12);
}
// 给定驱动频率：波数是实是复、波长多少、每个原子衰减到几分之几
export function waveInfo(omega, kind = 'mono', M = 2, m = 1, beta = 1) {
  if (kind === 'mono') {
    const x = (2 - m * omega * omega / beta) / 2;           // = cos q
    const q = x >= -1 ? { re: Math.acos(Math.max(-1, Math.min(1, x))), im: 0 } : { re: Math.PI, im: Math.acosh(-x) };
    return finishWave(q, omega, kind, m, beta, 'mono');
  }
  return finishWave(diatomicQ(omega, m, M, beta), omega, kind, m, beta, null);
}
function finishWave(q, omega, kind, m, beta, branch) {
  const propagating = q.im === 0, br = branch ?? q.branch;
  return {
    propagating, branch: br, q, kappa: q.im,
    lambda: propagating ? TAU / Math.max(q.re, 1e-12) : Infinity,        // 以 a 为单位
    decay: propagating ? 1 : Math.exp(-q.im),                              // 每过一个原子振幅乘以它
    velocity: propagating ? omega / Math.max(q.re, 1e-12) : 0
  };
}

// ---------- 受驱链的稳态响应：真解方程，不用公式假装 ----------
// 第 n 号原子（n = 1..N）满足 βA_{n−1} − (2β − m_nω² − iωΓ_n)A_n + βA_{n+1} = 0。
// 0 号原子被外界按住做简谐振动（A₀ = 1），末端自由（A_{N+1} = 0）；最后 30% 的原子铺一层越来越大的阻尼 Γ_n，
// 等效于「接到一根半无限长链上」，把传过来的波吸掉而不反射。返回 A₀…A_N 的复振幅
export function dampingAt(n, N, opt = {}) {
  const { gamma0 = 0.001, absorb = 0.3, absorbMax = 0.9 } = opt;
  const n0 = Math.floor(N * (1 - absorb));
  const s = n > n0 ? (n - n0) / (N - n0) : 0;
  return gamma0 + absorbMax * s * s;
}
export function drivenChain(masses, omega, opt = {}) {
  const { beta = 1 } = opt;
  const N = masses.length;
  const lo = [], di = [], up = [], rhs = [];
  for (let n = 1; n <= N; n += 1) {
    const g = dampingAt(n, N, opt);
    lo.push(n === 1 ? C(0) : C(beta));
    di.push(C(-2 * beta + masses[n - 1] * omega * omega, omega * g));
    up.push(n === N ? C(0) : C(beta));
    rhs.push(n === 1 ? C(-beta) : C(0));
  }
  return [C(1), ...solveTridiagonal(lo, di, up, rhs)];
}
export const monoMasses = (N, m = 1) => Array.from({ length: N }, () => m);
export const diMasses = (N, m = 1, M = 2) => Array.from({ length: N }, (_, i) => (i % 2 === 0 ? m : M));
// 从解里「量」出每过一个原子振幅乘以几（取中段平均，避开被驱动的头和吸波的尾）
export function measureDecay(amp, from = 6, to = null) {
  const end = Math.min(to ?? Math.floor(amp.length * 0.5), amp.length - 2);
  let sum = 0, cnt = 0;
  for (let n = from; n <= end; n += 1) { const a = cabs(amp[n]), b = cabs(amp[n + 1]); if (a > 1e-14) { sum += b / a; cnt += 1; } }
  return cnt ? sum / cnt : 0;
}

// ---------- 三维晶格：3n 支 ----------
// n = 一个原胞（基元）里的原子数，由晶体结构算出来或直接给出：总 3n 支 = 3 支声学 + (3n−3) 支光学，每支 N 个振动模
export function atomsPerCell(type) {
  const conv = crystals[type];
  return conv ? conv.atoms * cellVolume(primitiveVectors(type, 1)) / cellVolume(cellVectors(type, 1)) : null;
}
// 原胞里「实际分到」的原子：位置是示意（画在一个方框里），个数 n 是真实的
export const CELL_ATOMS = [
  { id: 'cu', name: '铜 Cu', model: 'fcc', detail: '面心立方金属：原胞里只有 1 个原子（简单晶格）', atoms: [{ el: 'Cu', at: [0.5, 0.5], tone: 'amber' }] },
  { id: 'diamond', name: '金刚石 C', model: 'diamond', detail: '两个碳原子组成基元（复式晶格）', atoms: [{ el: 'C', at: [0.36, 0.4], tone: 'cyan' }, { el: 'C', at: [0.62, 0.62], tone: 'cyan' }] },
  { id: 'nacl', name: '氯化钠 NaCl', model: 'nacl', detail: '一个 Na⁺ 加一个 Cl⁻ 组成基元', atoms: [{ el: 'Na⁺', at: [0.37, 0.46], tone: 'amber' }, { el: 'Cl⁻', at: [0.64, 0.58], tone: 'cyan' }] },
  { id: 'mg', name: '镁 Mg', model: 'hcp', detail: '六方密堆积：两个镁原子组成基元', atoms: [{ el: 'Mg', at: [0.38, 0.42], tone: 'amber' }, { el: 'Mg', at: [0.63, 0.6], tone: 'amber' }] },
  { id: 'graphite', name: '石墨 C', model: null, detail: '一个原胞里有 4 个碳原子', atoms: [{ el: 'C', at: [0.3, 0.28], tone: 'cyan' }, { el: 'C', at: [0.58, 0.4], tone: 'cyan' }, { el: 'C', at: [0.34, 0.68], tone: 'cyan' }, { el: 'C', at: [0.68, 0.74], tone: 'cyan' }] },
  { id: 'catio3', name: '钙钛矿 CaTiO₃', model: null, detail: '1 个 Ca + 1 个 Ti + 3 个 O', atoms: [{ el: 'Ti', at: [0.5, 0.5], tone: 'purple' }, { el: 'Ca', at: [0.24, 0.26], tone: 'amber' }, { el: 'O', at: [0.78, 0.24], tone: 'cyan' }, { el: 'O', at: [0.2, 0.78], tone: 'cyan' }, { el: 'O', at: [0.76, 0.76], tone: 'cyan' }] },
  { id: 'quartz', name: '石英 SiO₂', model: null, detail: 'α-石英：3 个 Si + 6 个 O = 9 个原子', atoms: [
    { el: 'Si', at: [0.3, 0.3], tone: 'purple' }, { el: 'Si', at: [0.62, 0.46], tone: 'purple' }, { el: 'Si', at: [0.4, 0.76], tone: 'purple' },
    { el: 'O', at: [0.5, 0.22], tone: 'cyan' }, { el: 'O', at: [0.18, 0.5], tone: 'cyan' }, { el: 'O', at: [0.76, 0.28], tone: 'cyan' },
    { el: 'O', at: [0.66, 0.72], tone: 'cyan' }, { el: 'O', at: [0.2, 0.8], tone: 'cyan' }, { el: 'O', at: [0.82, 0.56], tone: 'cyan' }
  ] }
];
export const cellAtomCount = (entry) => entry.atoms.length;
export function branchCount(n, N = 1) {
  const total = 3 * n, acoustic = n > 0 ? 3 : 0, optical = total - acoustic;
  return { total, acoustic, optical, perBranch: N, modes: total * N };
}

// ---------- 简谐近似与能量量子化 ----------
// 用 Morse 势当「真实的原子间势」，阱底取为 0，离解能为 D：U(x) = D(1 − e^{−αx})²，x 是偏离平衡位置的位移
export const MORSE = { D: 1, alpha: 1.4 };
export const morseU = (x, D = MORSE.D, alpha = MORSE.alpha) => D * (1 - Math.exp(-alpha * x)) ** 2;
// β = U''(x₀) = 2Dα²：把势阱底部换成同样弯曲程度的抛物线，就是简谐近似
export const harmonicBeta = (D = MORSE.D, alpha = MORSE.alpha) => 2 * D * alpha * alpha;
export const harmonicU = (x, D = MORSE.D, alpha = MORSE.alpha) => 0.5 * harmonicBeta(D, alpha) * x * x;
export function turningPoints(E, D = MORSE.D, alpha = MORSE.alpha) {
  const f = (x) => morseU(x, D, alpha) - E;
  let lo = -2.5 / alpha, hi = 0;
  for (let i = 0; i < 80; i += 1) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; }
  const left = (lo + hi) / 2;
  let lo2 = 0, hi2 = 4 / alpha;
  for (let i = 0; i < 80; i += 1) { const mid = (lo2 + hi2) / 2; if (f(mid) > 0) hi2 = mid; else lo2 = mid; }
  return [left, (lo2 + hi2) / 2];
}
export const harmonicTurning = (E, D = MORSE.D, alpha = MORSE.alpha) => Math.sqrt(2 * E / harmonicBeta(D, alpha));
// 能级：εₙ = (n + ½)ħω，n 就是这个模式里的声子数；n = 0 时的 ½ħω 是零点能
export const levelEnergy = (n, hbarOmega = 0.1) => (n + 0.5) * hbarOmega;

// 笔记 p26 的数值例题：m = 5×1.67×10⁻²⁷ kg，M = 4m，β = 15 N/m，求声学支最高、光学支最低、光学支最高频率
export function notesExample(m = 5 * 1.67e-27, ratio = 4, beta = 15) {
  const L = diatomicLimits(m, ratio * m, beta);
  return { acousticMax: L.wAMax, opticalMin: L.wOMin, opticalMax: L.wOMax };
}

// ---------- 布里渊区的体积（笔记 p28） ----------
// 倒格子的常规胞：边长，以及里面有几个倒格点（角上的算 1/8、面上的算 1/2、体内的算 1）。
// 简单立方 ↔ 简单立方（边长 2π/a）；体心立方 ↔ 面心立方、面心立方 ↔ 体心立方（边长 4π/a）。只支持这三种
export function reciprocalCell(type) {
  if (!['sc', 'bcc', 'fcc'].includes(type)) throw new RangeError('Only sc / bcc / fcc are supported');
  const side = type === 'sc' ? 2 * Math.PI : 4 * Math.PI;
  const groups = [{ kind: 'corner', n: 8, share: 1 / 8 }];
  if (type === 'bcc') groups.push({ kind: 'face', n: 6, share: 1 / 2 });
  if (type === 'fcc') groups.push({ kind: 'body', n: 1, share: 1 });
  return { type, side, volume: side ** 3, groups, points: groups.reduce((a, g) => a + g.n * g.share, 0) };
}
// 布里渊区把常规胞里的倒格点一人一个分完：V_BZ = V_常规胞 / 点数
export function bzVolume(type) {
  const c = reciprocalCell(type);
  return c.volume / c.points;
}

// ---------- 黄昆方程：离子晶体的长光学波（笔记 p28） ----------
// 一维离子链的 k ≈ 0 光学模：正负离子（电荷 ±Z、约化质量 μ）之间有短程弹簧 k，原胞体积 Ω，
// 电子云的屏蔽用 ε_∞ 表示（ε₀ 取 1）。相对位移 u = x₊ − x₋，W = √(μ/Ω)·u。
//   Ẇ = b₁₁W + b₁₂E      （离子相对振动的动力学方程：短程恢复力 + 电场对离子的作用力）
//   P  = b₂₁W + b₂₂E      （离子相对位移产生的极化 + 电子云的附加极化）
// 交叉系数 b₁₂ = b₂₁ = Z/√(μΩ)：电场推离子的力和离子位移产生的极化，来自同一个电荷 Z
export const HUANG = { Z: 1, k: 1, M: 2, m: 1, Omega: 1, epsInf: 2.5 };
export const reducedMass = (M, m) => (M * m) / (M + m);
export function huangCoeffs(p = HUANG) {
  const mu = reducedMass(p.M, p.m), c = p.Z / Math.sqrt(mu * p.Omega);
  return { b11: -p.k / mu, b12: c, b21: c, b22: p.epsInf - 1 };
}
// 横光学波（TO）：没有宏观电场，ω_TO² = −b₁₁。
// 纵光学波（LO）：D = ε₀E + P = 0，E = −b₂₁W/(ε₀ + b₂₂)，ω_LO² = −b₁₁ + b₁₂b₂₁/(ε₀ + b₂₂)
export function huangSummary(p = HUANG) {
  const c = huangCoeffs(p);
  const wTO2 = -c.b11, wLO2 = -c.b11 + (c.b12 * c.b21) / (1 + c.b22);
  return { ...c, wTO: Math.sqrt(wTO2), wLO: Math.sqrt(wLO2), eps0: 1 + c.b22 - (c.b12 * c.b21) / c.b11, epsInf: 1 + c.b22 };
}
// 不经过黄昆方程，直接按牛顿方程算：纵模的相对位移产生退极化场 E = −P/ε_∞，多一份恢复力；横模不产生电场
export function opticalDirect(p = HUANG) {
  const inv = 1 / p.M + 1 / p.m;
  return { wTO: Math.sqrt(p.k * inv), wLO: Math.sqrt((p.k + (p.Z * p.Z) / (p.Omega * p.epsInf)) * inv) };
}
// 相对位移 u 引起的离子极化 P = Ze·u/Ω；纵模的退极化场 E = −P/ε_∞，横模 E = 0
export const ionicPolarization = (u, p = HUANG) => (p.Z * u) / p.Omega;
export const depolarizationField = (P, longitudinal, p = HUANG) => (longitudinal ? -P / p.epsInf : 0);
// 介电函数 ε(ω) = ε_∞(ω² − ω_LO²)/(ω² − ω_TO²)：在 ω_TO 处发散（横光学波），在 ω_LO 处过零（纵光学波）
export function huangEpsilon(w, s = huangSummary(HUANG)) {
  return s.epsInf * ((w * w - s.wLO * s.wLO) / (w * w - s.wTO * s.wTO));
}
// LST 关系：ω_LO²/ω_TO² = ε(0)/ε(∞)。NaCl 的实验值（维基百科 Lyddane–Sachs–Teller relation 条目）
export const NACL = { eps0: 5.9, epsInf: 2.25, nuTO: 4.9 };
export const lstPredictLO = (d = NACL) => d.nuTO * Math.sqrt(d.eps0 / d.epsInf);

// ---------- 声子测量台：测定振动谱的实验方法（笔记 p29） ----------
// 基本常数（CODATA 2018）：中子质量、普朗克常量、电子电荷；ħc = 1973.269804 eV·Å；hc = 1239.841984 eV·nm
export const NEUTRON_MASS = 1.674927498e-27, HBAR_SI = 1.054571817e-34, E_MEV = 1.602176634e-22;
export const HBAR_C = 1973.269804, HC_EV_NM = 1239.841984;
// 能量为 E（meV）的中子的波数（Å⁻¹）和波长（Å）：E = 2.07214 k²
export const neutronK = (E) => Math.sqrt((2 * NEUTRON_MASS * E * E_MEV) / (HBAR_SI * HBAR_SI)) * 1e-10;
export const neutronWavelength = (E) => (2 * Math.PI) / neutronK(E);
// 光子：任何能量都是 E = ħck
export const photonK = (E_eV) => E_eV / HBAR_C;
export const photonEnergy = (lambdaNm) => HC_EV_NM / lambdaNm;
// 模型晶体：一维双原子链，最近邻间距 2 Å（原胞 4 Å，布里渊区 ±π/4 Å⁻¹），M/m = 2，声学支最高 ħω = 25 meV
export const MODEL_CHAIN = { a: 2, scale: 25, M: 2 };
export const chainQMax = (c = MODEL_CHAIN) => Math.PI / (2 * c.a);
export const chainG = (c = MODEL_CHAIN) => (2 * Math.PI) / (2 * c.a);                 // 倒格矢 2π/(2a)
// 产生一个波数 q（Å⁻¹）、在 branch 支上的声子要交出的能量（meV）
export const chainPhonon = (q, branch, c = MODEL_CHAIN) => c.scale * diatomicOmega(q * c.a, branch, 1, c.M);
export const PROBES = {
  neutron: { name: '中子', unit: 'meV', min: 5, max: 200, step: 1, value: 40 },
  xray: { name: 'X 射线', unit: 'keV', min: 5, max: 20, step: 0.5, value: 10 },
  light: { name: '可见光', unit: 'nm', min: 400, max: 700, step: 5, value: 532 }
};
// 把滑块读数换成入射能量（meV）
export function probeEnergy(probe, value) {
  if (probe === 'xray') return value * 1e6;
  if (probe === 'light') return photonEnergy(value) * 1e3;
  return value;
}
export const probeWavevector = (probe, E_meV) => (probe === 'neutron' ? neutronK(E_meV) : photonK(E_meV / 1e3));
// 单声子散射：入射粒子（E_i、k⃗_i）产生一个声子（q 沿链方向、ħω），自己变成（E_f、k⃗_f）。
// 能量守恒 E_f = E_i − ħω；动量守恒 k⃗_f = k⃗_i − (q + G)·x̂，G 是链方向的倒格矢（0 或 ±2π/2a）。
// 返回为了让三角形闭合，入射方向要和链成多大角度 φ、散射角 θ 是多少；凑不出来就是这一对 (E_i, q, G) 做不到
export function scatter(probe, E_i, q, branch = 'acoustic', G = 0, c = MODEL_CHAIN) {
  const hw = chainPhonon(q, branch, c), E_f = E_i - hw, Q = q + G;
  const k_i = probeWavevector(probe, E_i), k_f = E_f > 0 ? probeWavevector(probe, E_f) : 0;
  const out = { probe, E_i, E_f, hw, q, branch, G, Q, k_i, k_f, cosPhi: NaN, cosTheta: NaN, phi: NaN, theta: NaN, ok: false, reason: '' };
  if (E_f <= 0) { out.reason = 'energy'; return out; }
  if (Math.abs(Q) < 1e-12) {                                   // 动量几乎不变：只有 ħω ≈ 0 时才行
    out.ok = hw < 1e-9; out.reason = out.ok ? '' : 'triangle'; return out;
  }
  const cPhi = (k_i * k_i + Q * Q - k_f * k_f) / (2 * k_i * Q), cTheta = (k_i * k_i + k_f * k_f - Q * Q) / (2 * k_i * k_f);
  out.cosPhi = cPhi; out.cosTheta = cTheta;
  if (cPhi < -1 - 1e-9 || cPhi > 1 + 1e-9 || cTheta < -1 - 1e-9 || cTheta > 1 + 1e-9) { out.reason = 'triangle'; return out; }
  out.phi = (Math.acos(Math.max(-1, Math.min(1, cPhi))) * 180) / Math.PI;
  out.theta = (Math.acos(Math.max(-1, Math.min(1, cTheta))) * 180) / Math.PI;
  out.ok = true;
  return out;
}
// 自动挑一个能用的倒格矢：先试 G = 0，再试 ±2π/2a
export function bestScatter(probe, E_i, q, branch = 'acoustic', c = MODEL_CHAIN) {
  for (const G of [0, -chainG(c), chainG(c)]) { const r = scatter(probe, E_i, q, branch, G, c); if (r.ok) return r; }
  return scatter(probe, E_i, q, branch, 0, c);
}
// 这个探针、这个能量，能碰到这支格波的多大一段（q 从 0 到布里渊区边界）
// n 是取样点数：可见光只碰得到 q ≈ 0 的一小段，要取密一点才看得出比例
export function reachableFraction(probe, E_i, branch = 'acoustic', c = MODEL_CHAIN, n = 60) {
  const qMax = chainQMax(c); let ok = 0;
  for (let i = 1; i <= n; i += 1) if (bestScatter(probe, E_i, (qMax * i) / n, branch, c).ok) ok += 1;
  return ok / n;
}
// 这个探针在这一对 (E_i, q) 上能定准什么：frac = 能碰到的 q 占这支格波的多大一段，rel = 能量变化的占比 ħω/E_i
export function probeVerdict(probe, E_i, r, c = MODEL_CHAIN) {
  return { frac: reachableFraction(probe, E_i, r.branch, c), rel: r.hw / E_i, kind: probe };
}
