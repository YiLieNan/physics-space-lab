// band-model.js —— 能带理论的纯数学层（笔记第四章 p34–40）：布洛赫定理、平面波展开、紧束缚近似、
// 态密度与费米面、满带不导电。只做计算，不碰 DOM。
// 单位：ħ = m = a = 1（能量单位 ħ²/(ma²)，波矢单位 1/a，晶体周期 a = 1）。全部是确定性计算。
const PI = Math.PI, TAU = 2 * PI;
const cplx = (re, im = 0) => ({ re, im });

// ---------- 布洛赫定理：ψ(x + a) = e^(ika) ψ(x) ----------
// 候选波函数，x 在一个周期内取样。sum 是把一个局域的「原子波函数」f 搬到每个格点上再叠加
const bump = (u) => Math.exp(-((u / 0.16) ** 2));
export const CANDIDATES = [
  { id: 'sin', tex: 'ψ(x) = sin(πx/a)', psi: (x) => cplx(Math.sin(PI * x)) },
  { id: 'icos', tex: 'ψ(x) = i·cos(3πx/a)', psi: (x) => cplx(0, Math.cos(3 * PI * x)) },
  { id: 'sum', tex: 'ψ(x) = Σₙ f(x − na)', psi: (x) => { let s = 0; for (let n = -2; n <= 2; n += 1) s += bump(x - n); return cplx(s); } },
  { id: 'mix', tex: 'ψ(x) = sin(πx/a) + sin(2πx/a)', psi: (x) => cplx(Math.sin(PI * x) + Math.sin(TAU * x)) },
  { id: 'cos32', tex: 'ψ(x) = cos(3πx/2a)', psi: (x) => cplx(Math.cos(1.5 * PI * x)) }
];
// 把下一个原胞的波函数乘上 e^(−ik)，和这个原胞比：在一个周期的取样点上的最大偏差（除以波函数的最大模长）
export function blochResidual(psi, k, n = 48) {
  let worst = 0, peak = 0;
  const cs = Math.cos(k), sn = Math.sin(k);
  for (let i = 0; i < n; i += 1) {
    const x = (i + 0.5) / n, p = psi(x), q = psi(x + 1);
    peak = Math.max(peak, Math.hypot(p.re, p.im));
    worst = Math.max(worst, Math.hypot(q.re - (cs * p.re - sn * p.im), q.im - (sn * p.re + cs * p.im)));
  }
  return worst / peak;
}
// 找出让偏差最小的 k：先粗扫一圈，再在最小点两侧收窄。k 折回 (−π, π]
export function solveBlochK(psi) {
  let best = { k: 0, err: Infinity };
  const step = TAU / 240;
  for (let k = 0; k < TAU; k += step) { const e = blochResidual(psi, k); if (e < best.err) best = { k, err: e }; }
  let a = best.k - step, b = best.k + step;
  for (let i = 0; i < 40; i += 1) {
    const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
    if (blochResidual(psi, m1) < blochResidual(psi, m2)) b = m2; else a = m1;
  }
  const k = (a + b) / 2, err = blochResidual(psi, k), kk = k > PI ? k - TAU : k;
  return { k: kk, err, ok: err < 1e-4, phase: [Math.cos(kk), Math.sin(kk)], family: [-2, -1, 0, 1, 2].map((n) => kk + n * TAU) };
}

// ---------- 实对称矩阵的本征值和本征向量（循环雅可比法）----------
export function jacobiEigen(input) {
  const n = input.length, a = input.map((r) => Float64Array.from(r));
  // v[i][j]：第 i 个基向量在第 j 个本征向量里的分量
  const v = Array.from({ length: n }, (_, i) => { const col = new Float64Array(n); col[i] = 1; return col; });
  let scale = 1;
  for (let i = 0; i < n; i += 1) scale = Math.max(scale, Math.abs(a[i][i]));
  for (let sweep = 0; sweep < 60; sweep += 1) {
    let off = 0;
    for (let p = 0; p < n; p += 1) for (let q = p + 1; q < n; q += 1) off += a[p][q] * a[p][q];
    if (off < 1e-22 * scale * scale) break;
    for (let p = 0; p < n - 1; p += 1) for (let q = p + 1; q < n; q += 1) {
      const apq = a[p][q];
      if (Math.abs(apq) < 1e-16 * (Math.abs(a[p][p]) + Math.abs(a[q][q]) + 1)) continue;
      const tau = (a[q][q] - a[p][p]) / (2 * apq);
      const t = (tau >= 0 ? 1 : -1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
      const cs = 1 / Math.sqrt(1 + t * t), sn = t * cs;
      a[p][p] -= t * apq; a[q][q] += t * apq; a[p][q] = a[q][p] = 0;
      for (let i = 0; i < n; i += 1) {
        if (i === p || i === q) continue;
        const aip = a[i][p], aiq = a[i][q];
        a[i][p] = a[p][i] = cs * aip - sn * aiq;
        a[i][q] = a[q][i] = sn * aip + cs * aiq;
      }
      for (let i = 0; i < n; i += 1) {
        const vip = v[i][p], viq = v[i][q];
        v[i][p] = cs * vip - sn * viq; v[i][q] = sn * vip + cs * viq;
      }
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[i][i] - a[j][j]);
  return { values: order.map((i) => a[i][i]), vectors: order.map((j) => Float64Array.from({ length: n }, (_, i) => v[i][j])) };
}

// ---------- 平面波展开：弱周期势里的薛定谔方程 ----------
// V = [V₁, V₂, …] 是周期势 V(x) = 2Σ Vₙcos(2πnx) 的傅里叶分量（平均值为 0）。
// 波函数展开成 e^(i(k + 2πm)x)（m = −M…M），H_mm = (k + 2πm)²/2、H(m, m±n) = Vₙ，对角化得到能级（从小到大）
export function planeWaves(V, k, M = 6, wantVectors = false) {
  const n = 2 * M + 1, A = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i += 1) {
    A[i][i] = ((k + TAU * (i - M)) ** 2) / 2;
    V.forEach((v, j) => { if (i + j + 1 < n) { A[i][i + j + 1] = v; A[i + j + 1][i] = v; } });
  }
  const { values, vectors } = jacobiEigen(A);
  return wantVectors ? { values, vectors } : values;
}
// 区边界 k = π/a 上最低两条带之间的禁带
export const zoneGap = (V, M = 6) => { const e = planeWaves(V, PI, M); return e[1] - e[0]; };
// 区边界附近的二能级公式：自由电子的两支抛物线在 k = G/2 相交，耦合 V₁ 把它们推开
export const twoLevel = (k, V1) => {
  const e1 = (k * k) / 2, e2 = ((k - TAU) ** 2) / 2;
  return [(e1 + e2) / 2 - Math.sqrt(((e1 - e2) / 2) ** 2 + V1 * V1), (e1 + e2) / 2 + Math.sqrt(((e1 - e2) / 2) ** 2 + V1 * V1)];
};
// 最低一条带的宽度：k = 0 和 k = π 处最低本征值之差
export const lowestBand = (V, M = 6) => { const a = planeWaves(V, 0, M)[0], b = planeWaves(V, PI, M)[0]; return { width: b - a, bottom: a, top: b }; };
// 基态波函数在多大范围内铺开：反参与比 Σ|ψ|⁴ / (Σ|ψ|²)² 越大，电子越局域在少数几个平面波上
export function inverseParticipation(vec) { let s1 = 0, s2 = 0; for (const v of vec) { const p = v * v; s1 += p; s2 += p * p; } return s2 / (s1 * s1); }

// ---------- 紧束缚近似 ----------
// 开链（两端各少一个邻居）的 N 个原子能级 Eⱼ = −2t·cos(jπ/(N+1))，j = 1…N，从小到大
export const chainLevels = (N, t = 1) => Array.from({ length: N }, (_, i) => -2 * t * Math.cos((PI * (i + 1)) / (N + 1))).sort((x, y) => x - y);
export const maxSpacing = (levels) => { let m = 0; for (let i = 1; i < levels.length; i += 1) m = Math.max(m, levels[i] - levels[i - 1]); return m; };
// 简立方晶格的 s 带（εₛ − J₀ 取作 0）：E = −2J₁(cos k₁ + cos k₂ + cos k₃)，k 在第一布里渊区 [−π, π]³
export const scBand = (kx, ky, kz, J = 1) => -2 * J * (Math.cos(kx) + Math.cos(ky) + Math.cos(kz));
export const SC_POINTS = { 'Γ': [0, 0, 0], 'X': [PI, 0, 0], 'M': [PI, PI, 0], 'R': [PI, PI, PI] };
// 三对角实对称矩阵的本征值（隐式 QL，Numerical Recipes 的 tqli，只要本征值）。
// 没有用斯特姆序列数个数：它在主元恰好为零的地方会差 1
export function tridiagEigen(diag, offIn) {
  const n = diag.length, d = Float64Array.from(diag), e = new Float64Array(n);
  for (let i = 1; i < n; i += 1) e[i - 1] = offIn[i - 1];
  for (let l = 0; l < n; l += 1) {
    let iter = 0;
    for (;;) {
      let m = l;
      for (; m < n - 1; m += 1) { const dd = Math.abs(d[m]) + Math.abs(d[m + 1]); if (Math.abs(e[m]) + dd === dd) break; }
      if (m === l) break;
      iter += 1;
      if (iter > 60) break;
      let g = (d[l + 1] - d[l]) / (2 * e[l]);
      let r = Math.hypot(g, 1);
      g = d[m] - d[l] + e[l] / (g + (g >= 0 ? r : -r));
      let s = 1, c = 1, p = 0, i;
      for (i = m - 1; i >= l; i -= 1) {
        const f = s * e[i], b = c * e[i];
        r = Math.hypot(f, g);
        e[i + 1] = r;
        if (r === 0) { d[i + 1] -= p; e[m] = 0; break; }
        s = f / r; c = g / r;
        g = d[i + 1] - p;
        r = (d[i] - g) * s + 2 * c * b;
        p = s * r;
        d[i + 1] = g + p;
        g = c * r - b;
      }
      if (r === 0 && i >= l) continue;
      d[l] -= p; e[l] = g; e[m] = 0;
    }
  }
  return Array.from(d).sort((a, b) => a - b);
}
// 无序链：原子位置偏离格点 δ（以 a 为单位），跃迁随距离指数衰减，在位能也有起伏。能带还在，只是边沿变模糊
export function disorderChain(delta, N = 240, seed = 20261212) {
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const diag = new Float64Array(N), off = new Float64Array(N - 1);
  for (let i = 0; i < N; i += 1) {
    diag[i] = delta * (rnd() * 2 - 1);
    if (i) { const d = Math.max(0.2, 1 + delta * (rnd() * 2 - 1)); off[i - 1] = -Math.exp(-2 * (d - 1)); }
  }
  return { diag, off, N };
}
export const chainEnergies = (ch) => tridiagEigen(ch.diag, ch.off);
// 把一组排好序的能量数进 [lo, hi] 上的 bins 个等宽格子
export function histogramOf(sorted, bins, lo, hi) {
  const h = new Array(bins).fill(0);
  for (const e of sorted) { if (e < lo || e >= hi) continue; h[Math.min(bins - 1, Math.floor(((e - lo) / (hi - lo)) * bins))] += 1; }
  return h;
}

// ---------- 能态密度与费米面 ----------
// 一维紧束缚链的闭式态密度（每个原子、每个自旋）g(E) = 1/(π√(4t² − E²))
export const chainDOS = (E, t = 1) => (Math.abs(E) < 2 * t ? 1 / (PI * Math.sqrt(4 * t * t - E * E)) : 0);
// 周期边界的一维链：N 个等距的 k 点，把能级数进 [−2, 2] 的 bins 个格子里（每个格子里的态数）
export function chainHistogramTB(N, bins) {
  const h = new Array(bins).fill(0);
  for (let l = 0; l < N; l += 1) {
    const E = -2 * Math.cos(-PI + (TAU * (l + 0.5)) / N), i = Math.min(bins - 1, Math.max(0, Math.floor(((E + 2) / 4) * bins)));
    h[i] += 1;
  }
  return h;
}
// 三维简立方 s 带：n³ 个 k 点的能量，从小到大排好（每个点一个态，自旋另算）
export function scEnergies(n = 40) {
  const out = new Float64Array(n * n * n);
  for (let a = 0, i = 0; a < n; a += 1) for (let b = 0; b < n; b += 1) for (let c = 0; c < n; c += 1) { out[i] = scBand(-PI + (TAU * a) / n, -PI + (TAU * b) / n, -PI + (TAU * c) / n); i += 1; }
  return out.sort();
}
// 排好序的能量里，低于 E 的比例
export function fractionBelow(sorted, E) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < E) lo = m + 1; else hi = m; }
  return lo / sorted.length;
}
// 费米能级：让 fill 比例的态落在它以下
export const fermiLevel = (sorted, fill) => sorted[Math.min(sorted.length - 1, Math.floor(fill * sorted.length))];

// ---------- 满带不导电 ----------
// 周期边界的一维链有 N 个等距的 k 点（偶数 N，关于 k = 0 对称），occ[k] = 1 表示这个态上有电子。
// 电场让每个电子的 k 同步挪动 delta；速度 v = sin k（以 2t/ħ 计）。返回全部电子的平均速度，再除以填充比例
export function meanVelocity(occ, delta) {
  const N = occ.length;
  let s = 0, n = 0;
  for (let i = 0; i < N; i += 1) {
    if (!occ[i]) continue;
    n += 1; s += Math.sin(-PI + (TAU * (i + 0.5)) / N + delta);
  }
  return n ? s / n : 0;
}
// 从能量最低的 k = 0 往两边对称地填，填到 fill 比例
export function fillSlots(N, fill) {
  const occ = new Uint8Array(N), order = Array.from({ length: N }, (_, i) => i).sort((i, j) => Math.cos((TAU * (i + 0.5)) / N) - Math.cos((TAU * (j + 0.5)) / N) || i - j);
  for (let n = 0; n < Math.round(fill * N); n += 1) occ[order[n]] = 1;
  return occ;
}

// ---------- 能带的叫法 ----------
// bands = [{ lo, hi, fill }]（从低到高），fill = 0 空带、1 满带、中间 = 部分占据。
// 价带 = 有电子的最高一条带；导带 = 没填满的带（空带一旦进了电子也叫导带）；禁带 = 最高有电子的带和它上面最近的带之间的能量间隔
export function describeBands(bands) {
  const sorted = bands.map((b, i) => ({ ...b, i })).sort((a, b) => a.lo - b.lo || a.hi - b.hi);
  let top = -1;
  sorted.forEach((b, i) => { if (b.fill > 0) top = i; });
  // 只有这一条带上有电子、又没填满（比如一价金属）：它既是价带，也直接成了导带
  const names = sorted.map((b, i) => {
    const full = b.fill >= 1, empty = b.fill <= 0, tag = full ? '满带' : empty ? '空带' : '未满带';
    if (!full && !empty) return { ...b, tag, name: i === top && top === 0 ? '价带没填满 · 导电' : '导带（未满）· 导电' };
    if (i === top) return { ...b, tag, name: '满带 · 价带' };
    if (full) return { ...b, tag, name: '满带' };                                    // 最高占据带下面已经填满的带
    return { ...b, tag, name: i === top + 1 ? '空带（电子进来就是导带）' : '空带' };
  });
  const upper = sorted[top + 1];
  const gap = top >= 0 && upper ? { lo: sorted[top].hi, hi: upper.lo, width: +(upper.lo - sorted[top].hi).toFixed(6) } : null;
  return {
    bands: names, gap, top,
    conducts: sorted.some((b) => b.fill > 0 && b.fill < 1)
  };
}
// 导体的三种形式：两条能容纳 2 个电子的带，第二条的带底比第一条的带顶低 overlap；每个原胞 n 个价电子
export function fillTwoBands(n, overlap) {
  const start = 1 - overlap, ef = n / 2 <= start ? n / 2 : (n + 2 * start) / 4;
  const f1 = Math.min(1, ef), f2 = Math.min(1, Math.max(0, ef - start));
  return { ef, occ: [f1, f2], conducts: (f1 > 0 && f1 < 1) || (f2 > 0 && f2 < 1) };
}
