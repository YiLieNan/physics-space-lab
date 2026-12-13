// semi-model.js —— 半导体的纯数学层（笔记第五章 p42–46）：能带结构与导电性、本征光吸收、
// 直接与间接带隙、复合发光、有效质量、施主与受主。只做计算，不碰 DOM。
// 能量单位 eV，长度单位 nm，温度单位 K，载流子浓度单位 cm⁻³。
export const HC = 1239.841984;            // hc（λ₀ = 2πħc/E_g = hc/E_g）
export const HBAR_C = 197.3269804;        // ħc，nm·eV；光子波矢 k = E/(ħc)
export const KB = 8.617333262e-5;         // 玻尔兹曼常数 eV/K
export const RY = 13.605693122994;        // 氢原子基态能量 eV

// 笔记 p42：电阻率 10⁻⁸ Ω·m 以下是导体，10⁸ Ω·m 以上是绝缘体
// （铜的 1.7×10⁻⁸ 正好贴在这条线上；所以分界只是数量级上的说法）
export const classifyResistivity = (rho) => (rho < 1e-8 ? '导体' : rho > 1e8 ? '绝缘体' : '半导体');
export const RESISTIVITY = [
  { name: '铜', rho: 1.7e-8, cls: '导体', edge: true }, { name: '锗（本征）', rho: 0.47, cls: '半导体' },
  { name: '硅（本征）', rho: 2.3e3, cls: '半导体' }, { name: '普通玻璃', rho: 1e11, cls: '绝缘体' }, { name: '金刚石', rho: 1e13, cls: '绝缘体' }
];
// 热激发只看指数因子：越过禁带的份额 ∝ e^(−E_g/2k_BT)
export const thermalFactor = (eg, T) => Math.exp(-eg / (2 * KB * T));

// 材料参数（室温，Sze / Neamen 教材里的常用值）。mc、mv：电子和空穴的导电有效质量（以 m₀ 计）；mdos：电子的态密度有效质量，估类氢杂质电离能用；空穴的两种质量由 hh、lh 算出；dop：[名称, 电离能 eV, donor/acceptor]
export const conductivityMass = (list) => 3 / list.reduce((s, m) => s + 1 / m, 0);
// 重、轻空穴合在一起：导电质量 3/Σ(1/m)，态密度质量 (Σ m^(3/2))^(2/3)
export const dosMass = (list) => list.reduce((s, m) => s + m ** 1.5, 0) ** (2 / 3);
export const SEMI = [
  { id: 'si', name: 'Si 硅', eg: 1.12, kind: 'indirect', eg0: 1.17, a: 0.543, kmin: 0.85, mc: 0.26, mdos: 1.08, hh: 0.49, lh: 0.16, un: 1450, up: 470, eps: 11.7, nc300: 2.8e19, nv300: 1.04e19,
    dop: [['P 磷 · 施主', 0.045, 'donor'], ['As 砷 · 施主', 0.050, 'donor'], ['B 硼 · 受主', 0.045, 'acceptor']], phonon: 0.018 },
  { id: 'ge', name: 'Ge 锗', eg: 0.66, kind: 'indirect', eg0: 0.74, a: 0.566, kmin: 0.866, mc: 0.12, mdos: 0.22, hh: 0.28, lh: 0.043, un: 3900, up: 1900, eps: 16.0, nc300: 1.04e19, nv300: 6.0e18,
    dop: [['P 磷 · 施主', 0.012, 'donor'], ['B 硼 · 受主', 0.010, 'acceptor']], phonon: 0.008 },
  { id: 'gaas', name: 'GaAs 砷化镓', eg: 1.42, kind: 'direct', eg0: 1.52, a: 0.565, kmin: 0, mc: 0.067, mdos: 0.067, hh: 0.45, lh: 0.082, un: 8500, up: 400, eps: 12.9, nc300: 4.7e17, nv300: 7.0e18,
    dop: [['Si 硅 · 施主', 0.006, 'donor'], ['Zn 锌 · 受主', 0.031, 'acceptor']], phonon: 0.030 }
].map((m) => ({ ...m, mv: conductivityMass([m.hh, m.lh]), mvdos: dosMass([m.hh, m.lh]) }));
// 只用到带隙的材料（本征吸收、发光）
export const GAPS = [
  { name: 'InSb', eg: 0.17, kind: 'direct' }, { name: 'Ge', eg: 0.66, kind: 'indirect' }, { name: 'Si', eg: 1.12, kind: 'indirect' },
  { name: 'InP', eg: 1.34, kind: 'direct' }, { name: 'GaAs', eg: 1.42, kind: 'direct' }, { name: 'GaP', eg: 2.26, kind: 'indirect' },
  { name: 'CdS', eg: 2.42, kind: 'direct' }, { name: 'GaN', eg: 3.4, kind: 'direct' }, { name: '金刚石', eg: 5.47, kind: 'indirect' }
];

// ---------- 本征光吸收 ----------
// 本征吸收限 λ₀ = 2πħc/E_g：能发生本征吸收的最长波长
export const edgeWavelength = (eg) => HC / eg;
export const photonEnergy = (nm) => HC / nm;
export const absorbed = (photon, eg) => photon >= eg;
// 光子的波矢（nm⁻¹）小得可以忽略：所以直接带隙里跃迁前后 k 不变
export const photonK = (ev) => ev / HBAR_C;
export const zoneK = (a) => Math.PI / a;
// 间接带隙：光子出能量、声子出动量。吸收一个声子，光子至少要有 E_g − ħΩ；发出一个声子，至少 E_g + ħΩ
export const indirectChannels = (eg, phonon) => ({ withAbsorb: eg - phonon, withEmit: eg + phonon });
// 波长（nm）大致对应的可见光颜色；可见光之外返回 null。分段线性近似，只为着色
export function wavelengthColor(nm) {
  if (!(nm >= 380 && nm <= 780)) return null;
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else r = 1;
  const fade = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1;
  return [r, g, b].map((v) => Math.round(255 * Math.min(1, v) * fade));
}
export const rgbCss = ([r, g, b], a = 1) => `rgba(${r},${g},${b},${a})`;

// ---------- 有效质量 ----------
// 一维紧束缚带 E = −2t·cos k 的曲率质量（ħ = a = 1）：m* = 1/(2t·cos k)，带底为正、带顶为负
export const tbMass = (k, t = 1) => 1 / (2 * t * Math.cos(k));
// 类氢杂质：施主（受主）能级的电离能 E_d = 13.6 eV × m*/εr²——介电常数把库仑引力削弱，有效质量把惯性减小
export const hydrogenEd = (m, eps) => (RY * m) / (eps * eps);

// ---------- 掺杂半导体的电离 ----------
// 施主浓度 nd、电离能 ed、温度 T。导带态密度 Nc ∝ T^(3/2)，施主基态简并度 g = 2。
// 电中性 n = Nd⁺：n = Nc·e^x，Nd⁺ = nd/(1 + g·e^(x + q))，其中 x = (E_F − E_c)/kT、q = E_d/kT。对 x 用二分法求解
export function donorIonization({ nd, ed, T, nc300 = 2.8e19, g = 2 }) {
  const kt = KB * T, nc = nc300 * (T / 300) ** 1.5, q = ed / kt;
  const f = (x) => nc * Math.exp(x) - nd / (1 + g * Math.exp(x + q));     // x 越大 f 越大
  let lo = -80, hi = 0;
  for (let i = 0; i < 80; i += 1) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
  const x = (lo + hi) / 2, ion = nd / (1 + g * Math.exp(x + q));
  return { frac: ion / nd, n: ion, efBelowEc: -x * kt };
}
