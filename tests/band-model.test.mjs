import assert from 'node:assert/strict';
import {
  CANDIDATES, blochResidual, solveBlochK, jacobiEigen, planeWaves, zoneGap, twoLevel, lowestBand, inverseParticipation,
  chainLevels, maxSpacing, scBand, SC_POINTS, disorderChain, chainEnergies, histogramOf,
  chainDOS, chainHistogramTB, scEnergies, fractionBelow, fermiLevel,
  meanVelocity, fillSlots, describeBands, fillTwoBands
} from '../public/js/band-model.js';
import {
  HC, HBAR_C, KB, RY, classifyResistivity, RESISTIVITY, thermalFactor, conductivityMass, SEMI, GAPS,
  edgeWavelength, photonEnergy, absorbed, photonK, zoneK, indirectChannels, wavelengthColor, rgbCss, tbMass, hydrogenEd, donorIonization
} from '../public/js/semi-model.js';

const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) < eps, `${msg} ${a} ≠ ${b}`);
const PI = Math.PI, TAU = 2 * PI;
const cand = (id) => CANDIDATES.find((c) => c.id === id);

// ================= band-model：布洛赫定理 =================
// 笔记 p36 的习题：sin(πx/a) 与 i·cos(3πx/a) 平移一个周期都变成 −ψ，e^(ika) = −1；Σf(x − na) 不变，e^(ika) = 1
let r = solveBlochK(cand('sin').psi);
assert.ok(r.ok && Math.abs(Math.abs(r.k) - PI) < 1e-6, `sin：k = ${r.k}`);
close(r.phase[0], -1, 1e-9, 'sin：e^(ika) = −1'); close(r.phase[1], 0, 1e-9);
r = solveBlochK(cand('icos').psi);
assert.ok(r.ok && Math.abs(Math.abs(r.k) - PI) < 1e-6, `i·cos(3πx/a)：k = ${r.k}`);
assert.ok(r.family.some((k) => Math.abs(k + 3 * PI) < 1e-6), 'k = −3π/a 是同一个态');
r = solveBlochK(cand('sum').psi);
assert.ok(r.ok && Math.abs(r.k) < 1e-9, `Σf(x − na)：k = ${r.k}`);
assert.ok(r.family.every((k, i) => Math.abs(k - (i - 2) * TAU) < 1e-9), 'k = 0, ±2π/a, ±4π/a');
for (const id of ['mix', 'cos32']) { r = solveBlochK(cand(id).psi); assert.ok(!r.ok && r.err > 0.2, `${id} 不是布洛赫函数：err = ${r.err}`); }
close(blochResidual(cand('sin').psi, PI), 0, 1e-12, 'sin 配 k = π/a');
assert.ok(blochResidual(cand('sin').psi, 0) > 0.99 && blochResidual(cand('sin').psi, PI / 2) > 0.99, 'k 配错了偏差接近 1');
close(blochResidual(cand('icos').psi, 3 * PI), 0, 1e-12, 'k = 3π/a 与 k = π/a 等价');

// ================= 雅可比本征值 =================
{
  const d = jacobiEigen([[3, 0, 0], [0, -1, 0], [0, 0, 2]]);
  assert.deepEqual(d.values, [-1, 2, 3]); assert.deepEqual([...d.vectors[1]], [0, 0, 1]);
  const t = jacobiEigen([[2, 1], [1, 2]]);
  assert.deepEqual(t.values, [1, 3]); close(t.vectors[0][0] * t.vectors[0][0], 0.5, 1e-12); close(t.vectors[0][0] + t.vectors[0][1], 0, 1e-12);
  // 6×6 随机对称矩阵：A v = λ v、v 正交归一、迹不变
  let s = 7; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const n = 6, A = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i += 1) for (let j = i; j < n; j += 1) A[i][j] = A[j][i] = rnd() * 10 - 5;
  const e = jacobiEigen(A);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) close(A[i].reduce((acc, a, k) => acc + a * e.vectors[j][k], 0), e.values[j] * e.vectors[j][i], 1e-9, 'A v = λ v');
    for (let l = 0; l < n; l += 1) close(e.vectors[j].reduce((acc, v, k) => acc + v * e.vectors[l][k], 0), j === l ? 1 : 0, 1e-10, 'v·v');
  }
  close(e.values.reduce((a, b) => a + b, 0), A.reduce((acc, row, i) => acc + row[i], 0), 1e-9, '迹');
}

// ================= 近自由电子：平面波展开 =================
{
  const free = (k, M) => Array.from({ length: 2 * M + 1 }, (_, i) => ((k + TAU * (i - M)) ** 2) / 2).sort((a, b) => a - b);
  for (const k of [0, 0.7, 2.9]) planeWaves([], k, 5).forEach((e, i) => close(e, free(k, 5)[i], 1e-9, 'V = 0：回到自由电子'));
  for (const v of [0.05, 0.2, 0.5]) {
    const gap = zoneGap([v]);
    assert.ok(Math.abs(gap - 2 * v) < 0.03 * 2 * v, `区边界禁带 ≈ 2|V₁|：V₁ = ${v}，gap = ${gap}`);
  }
  // 第二个区边界（k = 2π/a）张开 2|V₂|
  const g2 = planeWaves([0.1, 0.05], TAU, 8);
  assert.ok(Math.abs((g2[2] - g2[1]) - 0.1) < 0.004, `第二禁带 ≈ 2|V₂|：${g2[3] - g2[2]}`);
  // 独立算法互相校验：区边界附近的二能级公式
  for (let k = 0.5 * PI; k < 0.99 * PI; k += 0.13) {
    const exact = planeWaves([0.1], k), approx = twoLevel(k, 0.1);
    assert.ok(Math.abs(exact[0] - approx[0]) < 1e-3 && Math.abs(exact[1] - approx[1]) < 1e-3, `二能级公式 k = ${k}`);
  }
  // 势越强：带越窄、禁带越宽（从近自由走向紧束缚）
  const weak = lowestBand([0.2]), strong = lowestBand([40]);
  close(weak.width, (PI * PI) / 2 - 0.2, 0.02, '弱势：最低带从 0 到 ㏀²/2 − V₁，宽度由动能决定、禁带才是 2V₁');
  assert.ok(strong.width / zoneGap([40]) < 0.2, '强势：窄带、宽禁带');
  assert.ok(strong.width < weak.width / 10, '强势：带更窄');
  // 区边界的两个驻波：低能态的电子密度堆在势阱里（x = a/2），高能态堆在势垒上（x = 0）
  const edge = planeWaves([3], PI, 8, true), M = 8;
  const density = (vec, x) => { let re = 0; for (let i = 0; i < vec.length; i += 1) re += vec[i] * Math.cos(TAU * (i - M) * x); return re * re; };
  const lo = edge.vectors[0], hi = edge.vectors[1];
  let inWell = 0, onHill = 0;
  for (let j = 0; j < 400; j += 1) { const x = j / 400; inWell += density(lo, x) * Math.cos(TAU * x); onHill += density(hi, x) * Math.cos(TAU * x); }
  assert.ok(inWell < -0.1 * 200 && onHill > 0.1 * 200, '⟨|ψ|²cos(2πx)⟩：低能态为负、高能态为正');
  assert.ok(edge.values[1] - edge.values[0] > 5.9, '两个驻波之间就是禁带');
}

// ================= 紧束缚近似 =================
{
  const lv = chainLevels(20);
  assert.equal(lv.length, 20);
  lv.forEach((e, i) => close(e, -2 * Math.cos((PI * (i + 1)) / 21), 1e-12));
  assert.ok(maxSpacing(chainLevels(200)) < maxSpacing(lv) / 8, '原子越多，相邻能级越密');
  close(scBand(0, 0, 0), -6, 1e-12, 'Γ'); close(scBand(PI, 0, 0), -2, 1e-12, 'X'); close(scBand(PI, PI, PI), 6, 1e-12, 'R'); close(scBand(PI, PI, 0), 2, 1e-12, 'M');
  Object.entries(SC_POINTS).forEach(([name, k]) => close(scBand(...k), -2 * (Math.cos(k[0]) + Math.cos(k[1]) + Math.cos(k[2])), 1e-12, name));
  close(scBand(...SC_POINTS.R) - scBand(...SC_POINTS['Γ']), 12, 1e-12, '带宽 12J₁');       // 笔记 p39
  // 无序 = 0 的链就是开链：隐式 QL 求出的本征值和闭式能级是两套算法
  const ch = disorderChain(0, 120), closed = chainLevels(120, 1);
  chainEnergies(ch).forEach((e, i) => close(e, closed[i], 1e-10, `第 ${i} 个能级`));
  const am = chainEnergies(disorderChain(0.3, 240));
  assert.equal(am.length, 240); assert.ok(am[0] > -7 && am[239] < 7, '能带还在，只是边沿变模糊');
  assert.ok(Math.abs(am.filter((e) => e < 0).length / 240 - 0.5) < 0.03, '无序链的能级仍然上下对称');
  assert.equal(histogramOf(am, 40, -7, 7).reduce((a, b) => a + b, 0), 240);
}

// ================= 能态密度与费米面 =================
{
  const N = 2400, h = chainHistogramTB(N, 40), disc = (E) => (1 / PI) * Math.asin(Math.max(-1, Math.min(1, E / 2)));
  h.forEach((n, i) => close(n, N * (disc(-2 + 0.1 * (i + 1)) - disc(-2 + 0.1 * i)), 2, '一维链的直方图对闭式积分'));
  close(chainDOS(0), 1 / (PI * 2), 1e-12); assert.ok(chainDOS(1.999) > 5 && chainDOS(1.9999) > chainDOS(1.999) && chainDOS(2.1) === 0, '带边发散、带外为零');
  const e = scEnergies(12);
  close(e[0], -6, 1e-12); close(e[e.length - 1], 6, 1e-12); close(fractionBelow(e, 0.3) + fractionBelow(e, -0.3), 1, 1e-12, '半满时 E_F = 0');
  close(fermiLevel(e, 0.5), 0, 0.05); assert.equal(histogramOf(e, 10, -6.1, 6.1).reduce((a, b) => a + b, 0), e.length);
  // Γ 点附近 E + 6J₁ ∝ k²：低填充时态的数目 ∝ (E + 6J₁)^(3/2)
  const f = scEnergies(72), r = fractionBelow(f, -5.5) / fractionBelow(f, -4);
  assert.ok(Math.abs(r - 0.125) < 0.02, `低填充 N(E) ∝ E^(3/2)：比值 ${r}`);
}

// ================= 满带不导电 =================
{
  const N = 24, full = fillSlots(N, 1), half = fillSlots(N, 0.5);
  assert.equal(full.reduce((a, b) => a + b, 0), N); assert.equal(half.reduce((a, b) => a + b, 0), 12);
  for (const d of [0, 0.3, 1.7, 4, 50]) close(meanVelocity(full, d), 0, 1e-13, '满带：怎么挪速度和都是 0');
  close(meanVelocity(half, 0), 0, 1e-13); close(meanVelocity(half, PI), 0, 1e-13, '挪了半个周期：分布和原来一样');
  close(meanVelocity(half, 0.3), (Math.sin(0.3) / 12) / Math.sin(PI / 24), 1e-12, "半满带挪 0.3：平均速度有闭式"); assert.ok(meanVelocity(half, 0.3) > 0.15 && meanVelocity(half, -0.3) < -0.15, '半满带挪一点：有净速度，方向跟着电场');
  half.forEach((o, i) => assert.equal(o, i >= 6 && i < 18 ? 1 : 0, '半满带：|k| < π/2 的态被占'));
}

// 平面波截断：M 加大后禁带收敛（0.22.0 的「平面波数量」滑块靠这个保证）
{
  const g2 = zoneGap([0.3, 0.2], 2), g16 = zoneGap([0.3, 0.2], 16);
  assert.ok(Math.abs(g2 - g16) < 1e-3, `禁带随 M 收敛：M=2 ${g2} vs M=16 ${g16}`);
}

// ================= 能带的叫法 / 导体的三种形式 =================
{
  let d = describeBands([{ lo: 0, hi: 1, fill: 1 }, { lo: 1.5, hi: 2.5, fill: 0 }]);
  assert.equal(d.conducts, false); assert.equal(d.bands[0].name, '满带 · 价带'); assert.equal(d.bands[1].name, '空带（电子进来就是导带）');
  close(d.gap.width, 0.5, 1e-12); close(d.gap.lo, 1, 1e-12);
  d = describeBands([{ lo: 0, hi: 1, fill: 0.5 }, { lo: 1.5, hi: 2.5, fill: 0 }]);
  assert.equal(d.conducts, true); assert.equal(d.bands[0].name, '价带没填满 · 导电');
  d = describeBands([{ lo: 0, hi: 1, fill: 1 }, { lo: 1.5, hi: 2.5, fill: 0.2 }]);
  assert.equal(d.conducts, true); assert.equal(d.bands[1].name, '导带（未满）· 导电'); assert.equal(d.bands[0].name, '满带', '最高占据带下面填满的带叫满带，不是空带'); assert.equal(d.top, 1);
  d = describeBands([{ lo: 0, hi: 1, fill: 1 }, { lo: 1.6, hi: 2.6, fill: 0.5 }, { lo: 3, hi: 3.9, fill: 0 }]);
  assert.deepEqual(d.bands.map((b) => b.name), ['满带', '导带（未满）· 导电', '空带（电子进来就是导带）']); assert.equal(d.top, 1); close(d.gap.width, 0.4, 1e-12);
  d = describeBands([{ lo: 0, hi: 1, fill: 0 }]);
  assert.equal(d.conducts, false); assert.equal(d.gap, null);
  assert.deepEqual(fillTwoBands(1, 0).occ, [0.5, 0]); assert.equal(fillTwoBands(1, 0).conducts, true, '一价：半满带');
  assert.deepEqual(fillTwoBands(2, 0).occ, [1, 0]); assert.equal(fillTwoBands(2, 0).conducts, false, '二价不交叠：满带 + 空带');
  assert.ok(Math.abs(fillTwoBands(2, 0.3).occ[0] - 0.85) < 1e-12 && Math.abs(fillTwoBands(2, 0.3).occ[1] - 0.15) < 1e-12); assert.equal(fillTwoBands(2, 0.3).conducts, true, '二价交叠：两条都没满');
  assert.deepEqual(fillTwoBands(4, 0.5).occ, [1, 0.75]); assert.equal(fillTwoBands(4, 0.5).conducts, true);
}

// ================= semi-model：本征光吸收 =================
close(edgeWavelength(1.12), 1107, 1, 'Si 吸收限'); close(edgeWavelength(1.42), 873, 1, 'GaAs'); close(edgeWavelength(5.47), 226.6, 0.5, '金刚石在紫外');
close(photonEnergy(500), HC / 500, 1e-12); assert.equal(absorbed(1.0, 1.12), false); assert.equal(absorbed(1.2, 1.12), true);
close(photonK(1), 0.0050677, 1e-6, '1 eV 光子的波矢'); close(zoneK(0.543), 5.784, 0.01, 'Si 的区边界');
assert.ok(photonK(1.12) / zoneK(0.543) < 0.001, '光子波矢不到区边界的 0.1%');
close(indirectChannels(1.12, 0.018).withAbsorb, 1.102, 1e-12); close(indirectChannels(1.12, 0.018).withEmit, 1.138, 1e-12);
assert.ok(wavelengthColor(400)[2] > wavelengthColor(400)[0], '紫'); assert.ok(wavelengthColor(550)[1] > wavelengthColor(550)[0], '绿');
assert.ok(wavelengthColor(650)[0] > 200 && wavelengthColor(650)[1] < 60, '红'); assert.equal(wavelengthColor(900), null); assert.equal(wavelengthColor(200), null);
assert.equal(rgbCss([1, 2, 3]), 'rgba(1,2,3,1)');
GAPS.forEach((m) => assert.ok(edgeWavelength(m.eg) > 200 && edgeWavelength(m.eg) < 8000));

// ================= 有效质量与类氢杂质 =================
close(tbMass(0), 0.5, 1e-12); close(tbMass(PI), -0.5, 1e-12); close(tbMass(0.3, 2), 0.25 / Math.cos(0.3), 1e-12);
{
  const h = 1e-4, curv = (-2 * Math.cos(0.3 + h) + 4 * Math.cos(0.3) - 2 * Math.cos(0.3 - h)) / (h * h);   // 数值二阶导
  close(1 / tbMass(0.3), curv, 1e-6, 'm* = 1/(d²E/dk²)');
}
close(hydrogenEd(1, 1), RY, 1e-12);
close(conductivityMass([0.98, 0.19, 0.19]), 0.26, 0.002, 'Si 电子导电质量'); close(conductivityMass([1.64, 0.082, 0.082]), 0.12, 0.002, 'Ge');
close(conductivityMass([0.49, 0.16]), SEMI[0].mv, 0.002, 'Si 空穴'); close(conductivityMass([0.28, 0.043]), SEMI[1].mv, 0.002, 'Ge 空穴'); close(conductivityMass([0.45, 0.082]), SEMI[2].mv, 0.002, 'GaAs 空穴');
close(conductivityMass([0.49, 0.16]), SEMI[0].mv, 0.002, 'Si 空穴'); close(conductivityMass([0.28, 0.043]), SEMI[1].mv, 0.002, 'Ge 空穴'); close(conductivityMass([0.45, 0.082]), SEMI[2].mv, 0.002, 'GaAs 空穴');
// 类氢估计：施主用电子的态密度质量，受主用空穴的态密度质量，都落在实测值的 3 倍以内（同一数量级）
SEMI.forEach((m) => m.dop.forEach(([name, ed, kind]) => {
  const pred = hydrogenEd(kind === 'donor' ? m.mdos : m.mvdos, m.eps);
  assert.ok(pred / ed > 0.33 && pred / ed < 3, `${m.name} ${name}：类氢估计 ${pred.toFixed(4)} eV，实测 ${ed} eV`);
}));

// ================= 掺杂电离 =================
{
  const si = SEMI[0], room = donorIonization({ nd: 1e16, ed: 0.045, T: 300, nc300: si.nc300 }), cold = donorIonization({ nd: 1e16, ed: 0.045, T: 40, nc300: si.nc300 });
  assert.ok(room.frac > 0.99, `室温施主几乎全部电离：${room.frac}`); close(room.n / 1e16, room.frac, 1e-9, 'n = Nd⁺');
  assert.ok(cold.frac < 0.2, `低温载流子冻结：${cold.frac}`);
  assert.ok(cold.frac < donorIonization({ nd: 1e16, ed: 0.045, T: 150, nc300: si.nc300 }).frac, '温度越高电离越多');
  assert.ok(donorIonization({ nd: 1e16, ed: 0, T: 300, nc300: si.nc300 }).frac > 0.99, '电离能为零：几乎全部电离');
  assert.ok(donorIonization({ nd: 1e16, ed: 0.3, T: 300, nc300: si.nc300 }).frac < 0.15, '深能级：室温下大部分没电离');
  assert.ok(room.efBelowEc > 0 && room.efBelowEc < 0.3, '费米能级在导带底之下');
}

// ================= 能带结构与导电性 =================
assert.equal(classifyResistivity(1e-9), '导体'); assert.equal(classifyResistivity(1e3), '半导体'); assert.equal(classifyResistivity(1e10), '绝缘体');
RESISTIVITY.filter((m) => !m.edge).forEach((m) => assert.equal(classifyResistivity(m.rho), m.cls, m.name));   // 铜贴在分界线上，不参加分类
close(thermalFactor(1.12, 300), Math.exp(-1.12 / (2 * KB * 300)), 1e-20);
assert.ok(thermalFactor(1.12, 300) > 1e10 * thermalFactor(5, 300), '禁带从 1.12 涨到 5 eV，热激发少了十个数量级以上');
assert.ok(thermalFactor(0.1, 300) > 0.1 && thermalFactor(1.12, 300) < 1e-9);
SEMI.forEach((m) => { assert.ok(m.un > m.up); assert.ok(edgeWavelength(m.eg) > 850); });
console.log('band-model + semi-model 测试全部通过');
