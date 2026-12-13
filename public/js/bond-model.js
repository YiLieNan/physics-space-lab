// bond-model.js —— 第二章「固体的结合」与立方体对称操作背后的纯数学（不碰 DOM）。
// 页面上的每个数都由这里算出；tests/bond-model.test.mjs 用独立算例和文献值校验。
import { v, add, sub, norm, crystals, nearestShell } from './crystal-model.js?v=0.15.1';
import { ELEMENTS } from './bond-data.js?v=0.15.1';

// ---------- 常数（CODATA 2018） ----------
export const CONST = { e: 1.602176634e-19, eps0: 8.8541878128e-12, NA: 6.02214076e23, CAL: 4184 };
export const KJ_PER_EV = CONST.e * CONST.NA / 1000; // 96.485：每个原子 1 eV 对应的 kJ/mol
export const KCAL_PER_EV = CONST.e * CONST.NA / CONST.CAL; // 23.06：对应的热化学卡
export const KE_KJ_A = CONST.e ** 2 / (4 * Math.PI * CONST.eps0) * 1e10 * CONST.NA / 1000; // e²/4πε₀ = 1389.35 kJ·Å/mol

// ---------- 两原子间的势能与作用力（笔记 p12） ----------
// u(r) = −A/rᵐ + B/rⁿ。取 r₀ 为长度单位、势阱深度 |u(r₀)| 为能量单位，于是 A = n/(n−m)、B = m/(n−m)，形状只由 m、n 决定。
export function pairPotential(m, n) {
  if (!(n > m && m > 0)) return null;
  const u = (r) => (m * r ** -n - n * r ** -m) / (n - m);
  const f = (r) => m * n * (r ** -(n + 1) - r ** -(m + 1)) / (n - m); // f = −du/dr：正为排斥，负为吸引
  const rm = ((n + 1) / (m + 1)) ** (1 / (n - m)); // f 的极小点：引力最大处
  return { m, n, u, f, r0: 1, u0: -1, rm, fm: f(rm), tensile: -f(rm), k: m * n }; // k = u''(r₀)：阱底的曲率
}

// 势能井里的双原子模拟：右侧原子单位质量，受 f(r)、恒定外拉力 F（以阱深的力单位计）和阻尼。
// 半隐式欧拉；撞进排斥壁（u = 40 处）按弹性反弹处理，加速度限幅，保证怎么拖都不会数值爆炸。
export const WELL_WALL = 40;
export function wallRadius(pot, level = WELL_WALL) {
  let lo = 0.02, hi = 1;
  for (let i = 0; i < 60; i += 1) { const mid = (lo + hi) / 2; if (pot.u(mid) > level) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
export function stepPair(s, pot, { F = 0, gamma = 0.45, dt = 0.004, steps = 6 } = {}) {
  const wall = wallRadius(pot);
  for (let i = 0; i < steps; i += 1) {
    const a = Math.max(-60, Math.min(60, pot.f(s.r) + F - gamma * s.v));
    s.v += a * dt;
    s.r += s.v * dt;
    if (s.r < wall) { // 撞进排斥壁：壁内的力太陡，逐步积分跟不上，按能量守恒直接弹开
      const extra = Math.max(0, pot.u(s.r) - pot.u(wall));
      s.r = wall; s.v = Math.sqrt(s.v * s.v + 2 * extra);
    }
  }
  // 被拉断：过了 rₘ 还能一直往外走，说明外力超过了抗张强度；飞出画面就停在最远处
  if (s.r > 2) s.broken = true;
  if (s.r > 2.6) { s.r = 2.6; s.v = 0; }
  return s;
}
// 结合能的三种单位（笔记 p11：kcal/mol、kJ/mol、eV/atom）
export const convertEnergy = (ev) => ({ ev, kj: ev * KJ_PER_EV, kcal: ev * KCAL_PER_EV });

// ---------- 离子晶体的三种结构 ----------
// 长度都取最近邻距离 r₀ 为单位，参考离子（正离子）放在原点。晶胞边长：NaCl r₀ = a/2；CsCl r₀ = √3a/2；闪锌矿 r₀ = √3a/4
const SQ3 = Math.sqrt(3);
export const IONIC_TYPES = {
  nacl: { label: 'NaCl 型', a: 2, pair: 'NaCl', offset: '沿 [100] 错开 a/2' },
  cscl: { label: 'CsCl 型', a: 2 / SQ3, pair: 'CsCl', offset: '正离子移到负离子立方体的体心' },
  zns: { label: 'ZnS 型', a: 4 / SQ3, pair: 'ZnS', offset: '沿体对角线 [111] 错开 a/4' }
};
// 以原点为中心、边长 2N·(a/2) 的方块里的全部离子：[x, y, z, q]
function ions(type, N) {
  const out = [], a = IONIC_TYPES[type].a;
  const even = (x) => ((x % 2) + 2) % 2 === 0;
  for (let i = -N; i <= N; i += 1) for (let j = -N; j <= N; j += 1) for (let k = -N; k <= N; k += 1) {
    if (type === 'nacl') out.push([i, j, k, even(i + j + k) ? 1 : -1]);
    else if (type === 'cscl') { out.push([i * a, j * a, k * a, 1]); out.push([(i + 0.5) * a, (j + 0.5) * a, (k + 0.5) * a, -1]); }
    else if (even(i + j + k)) { out.push([i * a / 2, j * a / 2, k * a / 2, 1]); out.push([(i / 2 + 0.25) * a, (j / 2 + 0.25) * a, (k / 2 + 0.25) * a, -1]); } // B = A 子格整体平移 (¼,¼,¼)a
  }
  return out;
}
// 按到参考离子的距离一层层加：每层有几个正、几个负离子，这层贡献多少，累加是多少（−Σ q/r）
export function madelungShells(type, count = 8) {
  const byD = new Map();
  ions(type, 6).forEach(([x, y, z, q]) => {
    if (!(x || y || z)) return;
    const d = Math.hypot(x, y, z), key = d.toFixed(6);
    if (!byD.has(key)) byD.set(key, { d, plus: 0, minus: 0 });
    const s = byD.get(key);
    if (q > 0) s.plus += 1; else s.minus += 1;
  });
  let sum = 0;
  return [...byD.values()].sort((a, b) => a.d - b.d).slice(0, count).map((s) => {
    const term = (s.plus - s.minus) / s.d;
    sum += term;
    return { ...s, term, partial: -sum };
  });
}
const cubeCache = new Map();
// 画图用：以参考离子为中心、各坐标绝对值都不超过 radius 的离子块（d = 到参考离子的距离，m = 各坐标绝对值的最大值）
export function ionBlock(type, radius = 4) {
  return ions(type, 10).filter(([x, y, z]) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= radius + 1e-9)
    .map(([x, y, z, q]) => ({ x, y, z, q, d: Math.hypot(x, y, z), m: Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) }));
}
// 一块一块地加：整块离子（expanding cube），或 Evjen 的中性块——面上的离子算一半、棱上算四分之一、角上算八分之一
export function madelungCubes(type, count = 6, neutral = false) {
  const key = `${type}|${count}|${neutral}`;
  if (cubeCache.has(key)) return cubeCache.get(key);
  const all = ions(type, 14), out = [];
  for (let n = 1; n <= count; n += 1) {
    const R = n * IONIC_TYPES[type].a / 2;
    let sum = 0;
    for (const [x, y, z, q] of all) {
      if (!(x || y || z) || Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > R + 1e-9) continue;
      const w = neutral ? [x, y, z].reduce((p, c) => p * (Math.abs(Math.abs(c) - R) < 1e-9 ? 0.5 : 1), 1) : 1;
      sum += q * w / Math.hypot(x, y, z);
    }
    out.push({ n, R, partial: -sum });
  }
  cubeCache.set(key, out);
  return out;
}
// 互补误差函数：|x| ≤ 4 用幂级数，更大的用渐近展开（erfc(4) ≈ 1.5e-8，再大对求和已无影响）
export function erfc(x) {
  if (x >= 4) {
    const t = 1 / (2 * x * x);
    let term = 1, s = 1;
    for (let n = 1; n <= Math.floor(x * x) && n < 12; n += 1) { term *= -(2 * n - 1) * t; s += term; }
    return Math.exp(-x * x) / (x * Math.sqrt(Math.PI)) * s;
  }
  let term = x, s = x; // erf(x)·√π/2 = Σ (−1)ⁿ x^(2n+1)/(n!(2n+1))
  for (let n = 1; n <= 80; n += 1) { term *= -x * x / n; s += term / (2 * n + 1); }
  return 1 - 2 * s / Math.sqrt(Math.PI);
}
// Ewald 求和：马德隆常数的精确值，收敛快、与求和顺序无关。
// φ = Σ qⱼ erfc(ηrⱼ)/rⱼ + (4π/V) Σ S(G)e^(−G²/4η²)/G²，μ = −φ
export function madelungEwald(type) {
  const a = IONIC_TYPES[type].a, V = a ** 3, eta = 3 / a;
  let real = 0;
  ions(type, 6).forEach(([x, y, z, q]) => {
    if (!(x || y || z)) return;
    const d = Math.hypot(x, y, z);
    real += q * erfc(eta * d) / d;
  });
  const cell = ions(type, 1).filter(([x, y, z]) => x >= -1e-9 && y >= -1e-9 && z >= -1e-9 && Math.max(x, y, z) <= a - 1e-9);
  let recip = 0;
  for (let h = -8; h <= 8; h += 1) for (let k = -8; k <= 8; k += 1) for (let l = -8; l <= 8; l += 1) {
    if (!(h || k || l)) continue;
    const G2 = (2 * Math.PI / a) ** 2 * (h * h + k * k + l * l);
    let S = 0;
    cell.forEach(([x, y, z, q]) => { S += q * Math.cos(2 * Math.PI * (h * x + k * y + l * z) / a); });
    recip += S * Math.exp(-G2 / (4 * eta * eta)) / G2;
  }
  return -(real + 4 * Math.PI / V * recip - 2 * eta / Math.sqrt(Math.PI)); // 末项是参考离子对自身高斯电荷云的自能
}

// ---------- 两套子格、配位数 ----------
const NEIGH = { fcc: '面心立方', sc: '简单立方', bcc: '体心立方' };
// crystal-model 里 A、B 两套基元对应的离子
export const ION_NAMES = { nacl: ['Cl⁻', 'Na⁺'], cscl: ['Cl⁻', 'Cs⁺'], zns: ['S²⁻', 'Zn²⁺'] };
// 一套子格自己的最近邻：从这套的第一个原子出发数（12 个是面心立方，6 个是简单立方，8 个是体心立方）
function bravaisOf(points) {
  const b0 = points[0];
  let best = Infinity, n = 0;
  for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) for (let k = -2; k <= 2; k += 1) points.forEach((b) => {
    const d = norm(add(sub(b, b0), v(i, j, k)));
    if (d < 1e-9) return;
    if (d < best - 1e-9) { best = d; n = 1; } else if (Math.abs(d - best) < 1e-9) n += 1;
  });
  const type = n === 12 ? 'fcc' : n === 6 ? 'sc' : n === 8 ? 'bcc' : 'other';
  return { nn: n, dist: best, type, name: NEIGH[type] };
}
// 把化合物拆成两套子格：各自是什么格子、错开多少、一个正离子周围最近有几个负离子
export function sublattices(type) {
  const def = crystals[type], groups = { A: [], B: [] };
  def.basis.forEach((b, i) => groups[def.basisKinds[i]].push(b));
  let offset = null, best = Infinity, cn = 0;
  const better = (p, q) => p.x + p.y + p.z > q.x + q.y + q.z;
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) groups.B.forEach((b) => {
    const p = add(b, v(i, j, k)), d = norm(p);
    if (d < best - 1e-9) { best = d; offset = p; cn = 1; }
    else if (Math.abs(d - best) < 1e-9) { cn += 1; if (better(p, offset)) offset = p; } // 等距的几个里取分量非负的那个作代表
  });
  const label = (p) => `[${['x', 'y', 'z'].map((c) => Math.round(p[c] / best)).join(' ')}]`; // 以最近邻间距为单位
  return { a: { ...bravaisOf(groups.A), count: groups.A.length }, b: { ...bravaisOf(groups.B), count: groups.B.length }, offset, offsetDir: label(offset), shift: best, r0: best, cn };
}

// ---------- 金刚石的共价键 ----------
// 一个原子（B 子格上的）伸出的四根键：指向周围四个 A 子格原子，两两夹角相同
export function diamondBonds() {
  const def = crystals.diamond, b = def.basis[4], cands = [];
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) def.basis.slice(0, 4).forEach((a) => cands.push(add(sub(a, b), v(i, j, k))));
  const len = Math.min(...cands.map(norm)), seen = new Set();
  const bonds = cands.filter((p) => Math.abs(norm(p) - len) < 1e-9).filter((p) => { const key = ['x', 'y', 'z'].map((c) => p[c].toFixed(6)).join(); if (seen.has(key)) return false; seen.add(key); return true; });
  const unitB = bonds.map((p) => ({ x: p.x / len, y: p.y / len, z: p.z / len }));
  const angles = [];
  for (let i = 0; i < unitB.length; i += 1) for (let j = i + 1; j < unitB.length; j += 1) {
    angles.push(Math.acos(unitB[i].x * unitB[j].x + unitB[i].y * unitB[j].y + unitB[i].z * unitB[j].z) * 180 / Math.PI);
  }
  return { bonds: unitB, length: len, angle: angles[0], angles };
}
// 几种金属结构的最近邻数：直接数晶体模型里离原点最近的原子（fcc 同层 6 + 上下各 3；hcp 同层 6 + 上下各 3；bcc 8）
export function metalCoordination() {
  return ['fcc', 'hcp', 'bcc'].map((t) => ({ type: t, nn: nearestShell(t).points.length, dist: nearestShell(t).distance }));
}

// ---------- 负电性（笔记 p16） ----------
// x = 0.18 ×（电离能 + 亲和能），单位 eV
export const electronegativity = (iKJ, aKJ) => 0.18 * (iKJ + aKJ) / KJ_PER_EV;
export const ELEMENT_TABLE = ELEMENTS
  .filter((e) => e[4] !== null)
  .map(([sym, name, period, group, I, A]) => ({ sym, name, period, group, I: I / KJ_PER_EV, A: A / KJ_PER_EV, x: electronegativity(I, A) }));

// 周期表上的趋势与例外：同行从左到右 I 增大、同族从上到下 I 减小是总趋势；数据里不满足的地方如实列出来
export function trendExceptions(key = 'I') {
  const rows = new Map(), cols = new Map(), out = [];
  ELEMENT_TABLE.forEach((e) => { (rows.get(e.period) ?? rows.set(e.period, []).get(e.period)).push(e); (cols.get(e.group) ?? cols.set(e.group, []).get(e.group)).push(e); });
  rows.forEach((list) => list.sort((a, b) => a.group - b.group).forEach((e, i) => { if (i && e[key] < list[i - 1][key]) out.push({ dir: '行', from: list[i - 1], to: e }); }));
  cols.forEach((list) => list.sort((a, b) => a.period - b.period).forEach((e, i) => { if (i && e[key] > list[i - 1][key]) out.push({ dir: '族', from: list[i - 1], to: e }); }));
  return out;
}

// ---------- 离子晶体的结合能（笔记 p14） ----------
// E_b = |U₀| = N μ z²e² / (8πε₀ r₀) · (1 − 1/n)，N 取离子数；一摩尔化学式单元里有 2N_A 个离子。
export function ionicCohesion({ mu, z = 1, r0, n }) {
  const coulomb = KE_KJ_A * mu * z * z / r0; // 库仑项 μz²e²/(4πε₀r₀)，kJ/mol
  // U(r) = −μz²e²/(4πε₀r) + B/rⁿ，平衡时排斥项正好是库仑项的 1/n
  const U = (r) => -coulomb * r0 / r + coulomb / n * (r0 / r) ** n;
  return { coulomb, Eb: coulomb * (1 - 1 / n), perPair_eV: coulomb * (1 - 1 / n) / KJ_PER_EV, U, B: coulomb * r0 ** (n - 1) / n };
}

// ---------- 立方体的对称操作 ----------
const det3 = (R) => R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
// 绕单位轴 n 转 deg 度的旋转矩阵（Rodrigues 公式）
export function rotationMatrix(axis, deg) {
  const L = Math.hypot(...axis), [x, y, z] = axis.map((c) => c / L);
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c]
  ];
}
export const matKey = (R) => R.map((row) => row.map((x) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(6)).join(',')).join(';');
// 把立方体映回自身的矩阵：每行、每列恰好一个 ±1，其余为 0
export const mapsCubeOntoItself = (R) => R.every((row) => row.filter((x) => Math.abs(x) > 1e-6).length === 1 && Math.abs(row.reduce((a, b) => a + Math.abs(b), 0) - 1) < 1e-6)
  && [0, 1, 2].every((c) => Math.abs(R[0][c]) + Math.abs(R[1][c]) + Math.abs(R[2][c]) - 1 < 1e-6);
// 给一个把立方体映回自身的矩阵归类（按笔记 p10 的四类）。
// 带反演的（行列式 −1）先乘 −1 化成纯转动再归类，转轴不变，只是对应的对称素换成 n̄。
export function classifyCubeOp(R) {
  const det = Math.round(det3(R)), P = det < 0 ? R.map((row) => row.map((x) => -x)) : R;
  const tr = P[0][0] + P[1][1] + P[2][2], angle = Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2))) * 180 / Math.PI;
  const round = (x) => Math.round(x * 1e6) / 1e6;
  let axis, group;
  if (angle < 1e-6) { axis = null; group = '不动'; }
  else if (Math.abs(angle - 180) < 1e-6) {
    axis = P.map((row, i) => round(Math.sqrt(Math.max(0, (row[i] + 1) / 2)))); // 转 180° 时 R = 2nnᵀ − I
    const lead = axis.findIndex((c) => Math.abs(c) > 1e-6);
    if (lead === 0 && P[0][1] < 0) axis[1] *= -1;
    if (lead <= 1 && P[lead][2] < 0) axis[2] *= -1;
    group = axis.filter((c) => Math.abs(c) > 1e-6).length === 1 ? '立方轴' : '面对角线';
  } else {
    axis = [round(P[2][1] - P[1][2]), round(P[0][2] - P[2][0]), round(P[1][0] - P[0][1])]; // 反对称部分 2sinθ·n
    if (axis.find((c) => Math.abs(c) > 1e-6) < 0) axis = axis.map((c) => -c);
    axis = axis.map((c) => round(c / Math.hypot(...axis)));
    group = Math.abs(angle - 120) < 1e-6 ? '体对角线' : '立方轴';
  }
  const kind = axis === null ? 'E' : Math.abs(angle - 120) < 1e-6 ? 'C3' : Math.abs(angle - 90) < 1e-6 ? 'C4' : group === '立方轴' ? 'C2' : "C2'";
  const SYM = { E: '不动', C4: '4 重旋转轴', C2: '2 重旋转轴', "C2'": '2 重旋转轴', C3: '3 重旋转轴' };
  const SYM_I = { E: '反演中心', C4: '4̄ 轴', C2: '2̄ 轴', "C2'": '2̄ 轴', C3: '3̄ 轴' };
  return { key: matKey(R), det, kind, angle: round(angle), axis, group, inverted: det < 0, sym: (det < 0 ? SYM_I : SYM)[kind] };
}
// 判定一个矩阵是不是立方体的对称操作，并量出转后顶点与原顶点的最大偏差（0 = 完全重合）
export function cubeOp(R) {
  const V = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => [x, y, z]))).map((p) => p.map((c) => c - 0.5));
  let miss = 0;
  V.forEach((p) => {
    const q = [0, 1, 2].map((i) => R[i][0] * p[0] + R[i][1] * p[1] + R[i][2] * p[2]);
    miss = Math.max(miss, Math.min(...V.map((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]))));
  });
  return { ...classifyCubeOp(R), ok: miss < 1e-6, miss };
}
// 全部 24 个转动对称操作（行列式为 +1 的带符号置换矩阵），与求和顺序无关的独立枚举
export function cubeRotations() {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], out = [];
  for (const p of perms) for (let s = 0; s < 8; s += 1) {
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    p.forEach((c, i) => { R[i][c] = (s >> i & 1) ? -1 : 1; });
    if (Math.abs(det3(R) - 1) < 1e-9) out.push({ R, ...cubeOp(R) });
  }
  return out;
}
export const CUBE_AXES = [
  ...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => ({ axis: a, family: '立方轴', angles: [90, 180, 270] })),
  ...[[1, 1, 0], [-1, 1, 0], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]].map((a) => ({ axis: a, family: '面对角线', angles: [180] })),
  ...[[1, 1, 1], [-1, 1, 1], [1, -1, 1], [1, 1, -1]].map((a) => ({ axis: a, family: '体对角线', angles: [120, 240] }))
];
// 这些轴看起来也“穿过”立方体，但绕它们转（除了 0°）立方体回不到自己
export const CUBE_DECOYS = [[2, 1, 0], [2, 1, 1], [2, 2, 1]].map((a) => ({ axis: a, family: '不是对称轴', angles: [] }));
export const axisLabel = (a) => `[${a.map((c) => (c < 0 ? '1̄' : c)).join(' ')}]`;
export function cubeOpList(inverted = false) {
  const M = inverted ? -1 : 1;
  const one = (axis, family, deg, axisLabel) => {
    const R = rotationMatrix(axis, deg).map((row) => row.map((x) => x * M));
    return { ...cubeOp(R), axis, axisLabel, family, deg }; // axis 放在后面：保留 CUBE_AXES 里那个数组的引用，页面按轴找操作要用
  };
  // 轴不分正反共 13 条，每条按笔记给的转角各转一次；再加上「不动」
  return [one([0, 0, 1], '不动', 0, '—'), ...CUBE_AXES.flatMap(({ axis, family, angles }) => angles.map((deg) => one(axis, family, deg, axisLabel(axis))))];
}
// 笔记的四类各应有多少个
export const CUBE_CLASSES = [
  { group: '立方轴', angles: '90°、180°、270°', count: 9 },
  { group: '面对角线', angles: '180°', count: 6 },
  { group: '体对角线', angles: '120°、240°', count: 8 },
  { group: '不动', angles: '0°', count: 1 }
];
