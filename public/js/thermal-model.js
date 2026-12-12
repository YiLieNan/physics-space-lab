// thermal-model.js —— 声子统计、模式密度、热容、热传导、热膨胀的纯数学层（笔记第三章 p22–23、p30–33）。
// 不碰 DOM，全部可被 tests/ 直接断言。单位：k_B = ħ = 1，温度与频率用同一套能量单位。
import { monoOmega, diatomicOmega, bornKarman } from './latt-model.js?v=0.14.0';

const PI = Math.PI;

// ---------- 数值积分 ----------
export function simpson(f, a, b, n = 1000) {
  if (n % 2) n += 1;
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i += 1) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

// ---------- 声子统计：玻色–爱因斯坦分布 ----------
// 一个频率为 ω 的振动模式，x = ħω/k_BT。平均声子数 n̄ = 1/(eˣ − 1)，热容（以 k_B 计）c(x) = x²eˣ/(eˣ − 1)²
export const oscHeat = (x) => (x <= 0 ? 1 : x > 700 ? 0 : (x * x) / (4 * Math.sinh(x / 2) ** 2));
export const bose = (x) => (x <= 0 ? Infinity : 1 / Math.expm1(x));

// 一条链的全部振动频率：单原子链 N 支，双原子链 2N 支（a = β = m = 1，单原子链最高频率 2）
export function chainFrequencies(N, kind = 'mono', M = 2) {
  const ls = bornKarman(N);
  if (kind === 'mono') return ls.map((l) => monoOmega((2 * PI * l) / N));
  return ls.flatMap((l) => { const q = (PI * l) / N; return [diatomicOmega(q, 'acoustic', 1, M), diatomicOmega(q, 'optical', 1, M)]; });
}
// 温度 T 下这条链里的声子气体。q = 0 的那一支是整体平移，不算振动模
export function phononGas(freqs, T) {
  let count = 0, phonons = 0, energy = 0, heat = 0;
  for (const w of freqs) {
    if (w < 1e-9) continue;
    const x = T > 0 ? w / T : Infinity;
    count += 1; phonons += bose(x); energy += w * (bose(x) + 0.5); heat += oscHeat(x);
  }
  return { count, phonons, energy, heat };
}

// ---------- 模式密度 ----------
export const W_MAX = 2;
// 一维单原子链的闭式结果（笔记 p31）：g(ω) = 2N/(π√(ω_m² − ω²))
export const gMono = (w, N = 1, wm = W_MAX) => (w >= wm ? 0 : (2 * N) / (PI * Math.sqrt(wm * wm - w * w)));
export function modeHistogram(freqs, wMax, bins) {
  const h = new Array(bins).fill(0);
  for (const w of freqs) h[Math.min(bins - 1, Math.floor((w / wMax) * bins))] += 1;
  return h;
}
// 简立方晶格（每个方向一根最近邻弹簧）的频率：ω = 2√(sin²(kₓ/2) + sin²(k_y/2) + sin²(k_z/2))，每个方向取 n 个分立的 k
export function gridFrequencies(n, dim = 3) {
  const out = [], ks = Array.from({ length: n }, (_, i) => (2 * PI * i) / n).map((k) => (k > PI ? k - 2 * PI : k));
  for (const kx of ks) {
    const sx = Math.sin(kx / 2) ** 2;
    if (dim === 3) for (const ky of ks) { const sxy = sx + Math.sin(ky / 2) ** 2; for (const kz of ks) out.push(2 * Math.sqrt(sxy + Math.sin(kz / 2) ** 2)); }
    else for (const ky of ks) out.push(2 * Math.sqrt(sx + Math.sin(ky / 2) ** 2));
  }
  return out;
}
// 频率低于 w 的模式占比（用来数「等能面里装了多少个模式」）
export const fractionBelow = (freqs, w) => freqs.filter((f) => f < w).length / freqs.length;

// ---------- 热容 ----------
export const einsteinHeat = (T, theta) => (T <= 0 ? 0 : oscHeat(theta / T));
// 德拜模型：g(ω) ∝ ω^(d−1)，截止频率对应的温度是 Θ_D。返回每个原胞的热容（以 k_B 计），高温极限是 d
export function debyeHeat(T, theta = 1, d = 3) {
  if (T <= 0) return 0;
  const xD = theta / T, hi = Math.min(xD, 60);
  const f = (x) => (x <= 0 ? (d === 1 ? 1 : 0) : x ** (d + 1) / (4 * Math.sinh(x / 2) ** 2));
  return (d * d / xD ** d) * simpson(f, 0, hi, 1200);
}
// 真实的一维单原子链：C = ∫ g(ω) c(ω/T) dω / N，换成 ω = ω_m sinθ 后用辛普森积分（每个原子，以 k_B 计）
export function monoChainHeat(T, wm = W_MAX) {
  if (T <= 0) return 0;
  return 2 * simpson((t) => t * oscHeat((wm * Math.sin((PI / 2) * t * t)) / T), 0, 1, 1200);
}
// 真实的一维双原子链（每个原胞，高温极限 2）
export function diatomicChainHeat(T, M = 2) {
  if (T <= 0) return 0;
  return 2 * simpson((t) => { const q = (PI / 2) * t * t; return t * (oscHeat(diatomicOmega(q, 'acoustic', 1, M) / T) + oscHeat(diatomicOmega(q, 'optical', 1, M) / T)); }, 0, 1, 1200);
}
// 真实材料的德拜温度（K），室温取 295 K。来源：维基百科 Debye model 条目的表
export const MATERIALS = [
  { id: 'pb', name: '铅 Pb', theta: 105 }, { id: 'cu', name: '铜 Cu', theta: 343 }, { id: 'ge', name: '锗 Ge', theta: 374 },
  { id: 'si', name: '硅 Si', theta: 645 }, { id: 'c', name: '金刚石 C', theta: 2230 }
];
export const ROOM_T = 295;
export const DEBYE_T3 = 12 * PI ** 4 / 5;          // 低温 T³ 律前面的系数（对每个原子，以 k_B 计）
// 德拜模型下某温度的热容占杜隆–珀蒂值的比例
export const debyeFraction = (T, theta) => debyeHeat(T, theta, 3) / 3;

// ---------- 热传导 ----------
// 一维声子气体的双流模型：热端(1)发出向右走的声子，冷端(0)发出向左走的声子；声子每走一段自由程 l 就有一次碰撞换向。
// 稳态下两股声子的密度沿棒线性变化，热流 j 沿棒不变。棒长 L，温度差 1，都以同一套单位计
export function twoStream(l, L = 1) {
  const D = l / (l + L);                                                                                      // 右行密度 − 左行密度
  return { D, j: D, l, L, grad: -D / l, plus: (x) => 1 - (D / l) * x, minus: (x) => 1 - D - (D / l) * x, temp: (x) => 1 - D / 2 - (D / l) * x, kappa: D * L };
}
// 热导率随温度的变化（简化的弛豫时间模型，t = T/Θ_D）：三种散射各自贡献一份散射率，
// 边界（常数）、缺陷（∝ ω⁴）、声子间的倒逆碰撞（∝ ω²T·e^{−Θ_D/3T}）。返回相对值
export function conductivityT(t, ch = {}) {
  if (t <= 0) return 0;
  const on = { boundary: false, defect: false, umklapp: false, ...ch };
  if (!on.boundary && !on.defect && !on.umklapp) return Infinity;
  const xD = 1 / t, hi = Math.min(xD, 60);
  const rate = (x) => (on.boundary ? 1 : 0) + (on.defect ? 0.5 * (x * t) ** 4 : 0) + (on.umklapp ? 60 * (x * t) ** 2 * t * Math.exp(-1 / (3 * t)) : 0);
  const f = (x) => (x <= 0 ? 0 : x ** 4 / (4 * Math.sinh(x / 2) ** 2) / Math.max(rate(x), 1e-12));
  return t ** 3 * simpson(f, 0, hi, 2400);
}
// 动理学公式 κ = (1/3) C_v v̄ l̄
export const kineticKappa = (C, v, l) => (C * v * l) / 3;
export const meanFreePath = (kappa, C, v) => (3 * kappa) / (C * v);
// 硅的室温数据（维基百科 Silicon、Debye model 条目）：摩尔热容、密度、晶格常数、热导率、德拜温度
export const SILICON = { theta: 645, molarHeat: 19.789, molarMass: 28.0855, density: 2.329, a: 0.5430986, kappa: 149 };
export const K_B_SI = 1.380649e-23, HBAR_SI = 1.054571817e-34;
// 由德拜温度反推平均声速 v̄ = (k_BΘ_D/ħ)/(6π²n)^{1/3}，再用实测热导率反推声子平均自由程
export function siliconExample(s = SILICON) {
  const Vmol = (s.molarMass / s.density) * 1e-6;
  const C = s.molarHeat / Vmol;
  const n = 8 / (s.a * 1e-9) ** 3;
  const v = ((K_B_SI * s.theta) / HBAR_SI) / (6 * PI ** 2 * n) ** (1 / 3);
  const l = meanFreePath(s.kappa, C, v);
  return { C, v, l, kappa: s.kappa, atoms: l / (s.a * 1e-9) };
}

// ---------- 热膨胀 ----------
// Morse 势 U = D(1 − e^{−αx})²：底部近似是抛物线，右边缓、左边陡。能级是严格的：
//   εₙ = ħω(n + ½) − [ħω(n + ½)]²/(4D)，束缚条件 ħω(n + ½) < 2D（这里正好 20 个），最上面一个紧贴离解限
export const EXP = { D: 1, alpha: 1.4, hw: 0.1 };
export const morsePotential = (x, p = EXP) => p.D * (1 - Math.exp(-p.alpha * x)) ** 2;    // 底部曲率 U''(0) = 2Dα²
export const parabolaPotential = (x, p = EXP) => p.D * p.alpha * p.alpha * x * x;          // 简谐近似：只留底部
export function morseLevels(p = EXP) {
  const out = [];
  for (let n = 0; p.hw * (n + 0.5) < 2 * p.D - 1e-12; n += 1) {
    const y = p.hw * (n + 0.5);
    out.push(y - (y * y) / (4 * p.D));
  }
  return out;
}
// 经典转折点：U(x₁) = U(x₂) = E
export const turningPoints = (E, p = EXP) => { const r = Math.sqrt(E / p.D); return [-Math.log(1 + r) / p.alpha, -Math.log(1 - r) / p.alpha]; };
// 经典图像：能量为 E 的小球在势阱里来回振动，一个周期内的平均位置（闭式解）。
// 右边缓、左边陡：小球在缓坡上走得慢、待得久，所以平均位置偏向右。它只在 E ≪ D 时可靠，高能级要用下面的量子解
export const meanXClassical = (E, p = EXP) => (1 / p.alpha) * Math.log((1 + Math.sqrt(1 - E / p.D)) / (2 * (1 - E / p.D)));
// 在势阱 U 里解薛定谔方程（ħ = 1），求能量为 E 的波函数：Numerov 打靶。
// 从两侧远处（WKB 相位累计到 35，振幅已衰减到 10⁻¹⁵ 以下）各往里积分，格点对齐到右转折点，两边各走整数步正好停在那里拼接
export function shootWave(U, mass, E, turn, h) {
  const k2 = (x) => 2 * mass * (U(x) - E), [xl, xr] = turn(E);
  const steps = (x, dir) => {
    let phi = 0, i = 1;
    for (; phi < 35 && i < 1e6; i += 1) phi += Math.sqrt(Math.max(0, k2(x + dir * i * h))) * h;
    return Math.ceil((dir * (x - xr)) / h) + i - 1;
  };
  const march = (x0, s, n) => {
    const c = (h * h) / 12, xs = new Array(n + 1), ps = new Array(n + 1);
    let fPrev = k2(x0), fCur = k2(x0 + s), prev = 1e-6, cur = 1e-6 * Math.exp(-Math.sqrt(Math.max(0, fPrev)) * s);
    xs[0] = x0; ps[0] = prev; xs[1] = x0 + s; ps[1] = cur;
    for (let i = 1; i < n; i += 1) {
      const fNext = k2(x0 + (i + 1) * s), next = (2 * (1 + 5 * c * fCur) * cur - (1 - c * fPrev) * prev) / (1 - c * fNext);
      xs[i + 1] = x0 + (i + 1) * s; ps[i + 1] = next;
      prev = cur; cur = next; fPrev = fCur; fCur = fNext;
    }
    return { xs, ps };
  };
  const nL = steps(xl, -1), nR = steps(xr, 1), L = march(xr - nL * h, h, nL), R = march(xr + nR * h, -h, nR);
  const scale = L.ps[nL] / R.ps[nR], tail = R.xs.length - 1;                 // 右半段去掉与左半段重合的转折点
  const x = L.xs.concat(R.xs.slice(0, tail).reverse()), psi = L.ps.concat(R.ps.slice(0, tail).reverse().map((v) => v * scale));
  const peak = psi.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  let nodes = 0;
  for (let i = 1; i < psi.length; i += 1) if (Math.abs(psi[i - 1]) > peak * 1e-10 && Math.abs(psi[i]) > peak * 1e-10 && psi[i - 1] * psi[i] < 0) nodes += 1;
  return { x, psi, nodes };
}
// 波函数在显示范围 [x0, x1] 上的概率密度（每个格子一份数），以及 ⟨x⟩、⟨f(x)⟩
export const EXP_GRID = { x0: -0.8, x1: 2.6, bins: 160 };
function waveSummary(w, grid, f) {
  const dx = (grid.x1 - grid.x0) / grid.bins, pdf = new Array(grid.bins).fill(0), step = w.x[1] - w.x[0];
  let norm = 0, sx = 0, sf = 0;
  for (let i = 0; i < w.x.length; i += 1) {
    const wt = (i === 0 || i === w.x.length - 1 ? 0.5 : 1) * w.psi[i] * w.psi[i] * step;
    norm += wt; sx += wt * w.x[i]; sf += wt * f(w.x[i]);
    const b = Math.floor((w.x[i] - grid.x0) / dx);
    if (b >= 0 && b < grid.bins) pdf[b] += wt;
  }
  return { pdf: pdf.map((v) => v / (norm * dx)), norm, mean: sx / norm, favg: sf / norm, nodes: w.nodes };
}
// Morse 势每个束缚能级的波函数（数值解）。质量由 ħω = α√(2D/m) 定出，这样势阱底部的频率正好是 ħω
let morseCache = null;
export function morseStates(p = EXP, grid = EXP_GRID) {
  const key = `${p.D},${p.alpha},${p.hw},${grid.x0},${grid.x1},${grid.bins}`;
  if (morseCache && morseCache.key === key) return morseCache.states;
  const B = (2 * p.D) / p.hw, mass = (2 * p.D * p.alpha * p.alpha) / (p.hw * p.hw), h = 0.14 / (p.alpha * B);
  const states = morseLevels(p).map((e, n) => {
    const s = waveSummary(shootWave((x) => morsePotential(x, p), mass, e, (E) => turningPoints(E, p), h), grid, (x) => Math.exp(-p.alpha * x));
    const [x1, x2] = turningPoints(e, p);
    return { n, e, x: s.mean, exp: s.favg, pdf: s.pdf, nodes: s.nodes, x1, x2 };
  });
  morseCache = { key, states };
  return states;
}
// 简谐近似（抛物线）的能级：解析的谐振子波函数，左右对称，每个能级的平均位置都不动。
// 抛物线没有离解限，能级无穷多；取 48 个足够算温度 T ≤ 0.5 的统计平均（页面上只画显示范围里的那几个）
export function parabolaStates(p = EXP, grid = EXP_GRID, count = 48) {
  const sigma = Math.sqrt(p.hw / (2 * p.D * p.alpha * p.alpha)), sub = 4;                        // ⟨x²⟩₀ = σ²/2；每格取 4 个点平均
  const dx = (grid.x1 - grid.x0) / grid.bins, ys = Array.from({ length: grid.bins * sub }, (_, i) => (grid.x0 + ((i + 0.5) / sub) * dx) / sigma);
  // 递推：φ₀ = π^(−1/4)e^(−y²/2)，φ₁ = √2·y·φ₀，φ_{n+1} = (√2·y·φₙ − √n·φ_{n−1})/√(n+1)
  let prev = ys.map(() => 0), cur = ys.map((y) => Math.PI ** -0.25 * Math.exp((-y * y) / 2));
  const out = [];
  for (let n = 0; n < count; n += 1) {
    const e = p.hw * (n + 0.5), x2 = Math.sqrt(e / (p.D * p.alpha * p.alpha)), pdf = new Array(grid.bins).fill(0);
    cur.forEach((v, i) => { pdf[Math.floor(i / sub)] += (v * v) / (sigma * sub); });
    out.push({ n, e, x: 0, exp: null, pdf, nodes: n, x1: -x2, x2 });
    const next = ys.map((y, i) => (Math.SQRT2 * y * cur[i] - Math.sqrt(n) * prev[i]) / Math.sqrt(n + 1));
    prev = cur; cur = next;
  }
  return out;
}
const levelCache = new Map();
export function expansionLevels(p = EXP, well = 'morse') {
  const key = `${well}|${p.D},${p.alpha},${p.hw}`;
  if (!levelCache.has(key)) levelCache.set(key, well === 'parabola' ? parabolaStates(p) : morseStates(p));
  return levelCache.get(key);
}
// 温度 T 下原子在各能级上的分布：pₙ ∝ e^{−(εₙ − ε₀)/T}。热容 C = ⟨Δε²⟩/T²，线膨胀系数 α = ⟨ΔxΔε⟩/T²（涨落公式）
export function thermalState(T, p = EXP, well = 'morse') {
  const lv = expansionLevels(p, well);
  if (T <= 0) return { meanX: lv[0].x, meanE: lv[0].e, C: 0, alpha: 0, probs: lv.map((l, i) => (i ? 0 : 1)) };
  const w = lv.map((l) => Math.exp(-(l.e - lv[0].e) / T)), Z = w.reduce((a, b) => a + b, 0);
  const mean = (f) => lv.reduce((a, l, i) => a + w[i] * f(l), 0) / Z;
  const meanE = mean((l) => l.e), meanX = mean((l) => l.x);
  const varE = mean((l) => (l.e - meanE) ** 2), cov = mean((l) => (l.e - meanE) * (l.x - meanX));
  return { meanX, meanE, C: varE / (T * T), alpha: cov / (T * T), probs: w.map((x) => x / Z) };
}
// 温度 T 下原子位置的概率密度：各能级的 |ψₙ|² 按占据概率叠加（显示范围 [x0, x1]，每个格子一份数）
export function thermalDensity(T, p = EXP, well = 'morse', grid = EXP_GRID) {
  const { probs } = thermalState(T, p, well), lv = expansionLevels(p, well), out = new Array(grid.bins).fill(0);
  lv.forEach((l, n) => l.pdf.forEach((v, i) => { out[i] += probs[n] * v; }));
  return out;
}
// 几种材料 20 °C 的线膨胀系数（×10⁻⁶ K⁻¹）。来源：维基百科 Thermal expansion 条目的表
export const EXPANSION_MATERIALS = [
  { id: 'al', name: '铝', alpha: 23.1 }, { id: 'cu', name: '铜', alpha: 17 }, { id: 'fe', name: '铁', alpha: 11.8 },
  { id: 'glass', name: '普通玻璃', alpha: 8.5 }, { id: 'c', name: '金刚石', alpha: 1 }, { id: 'invar', name: '殷钢', alpha: 1.2 }, { id: 'quartz', name: '熔融石英', alpha: 0.59 }
];
// 相对伸长 ΔL/L = α·ΔT
export const strain = (alpha6, dT) => alpha6 * 1e-6 * dT;
