import assert from 'node:assert/strict';
import {
  solveTridiagonal, cabs, monoOmega2, monoOmega, monoLimits, monoGroupVelocity, aliasPair,
  bornKarman, ringCloses, ringWave, diatomicOmega2, diatomicOmega, diatomicLimits, diatomicMode, diatomicQ,
  passBands, bandIndex, waveInfo, dampingAt, drivenChain, monoMasses, diMasses, measureDecay,
  atomsPerCell, CELL_ATOMS, cellAtomCount, branchCount,
  MORSE, morseU, harmonicBeta, harmonicU, turningPoints, harmonicTurning, levelEnergy, notesExample,
  reciprocalCell, bzVolume, HUANG, reducedMass, huangCoeffs, huangSummary, opticalDirect, ionicPolarization, depolarizationField,
  huangEpsilon, NACL, lstPredictLO, neutronK, neutronWavelength, photonK, photonEnergy, MODEL_CHAIN, chainQMax, chainG, chainPhonon,
  PROBES, probeEnergy, probeWavevector, scatter, bestScatter, reachableFraction, probeVerdict
} from '../public/js/latt-model.js';
import { crystals, cellVectors, primitiveVectors, reciprocalVectors, cellVolume } from '../public/js/crystal-model.js';

const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) < eps, `${msg} ${a} ≠ ${b}`);
const S2 = Math.sqrt(2), S3 = Math.sqrt(3), PI = Math.PI, TAU = 2 * PI;

// ---------- 单原子链：两种写法等价、极限值、声速 ----------
for (const q of [-3.1, -1.7, -0.4, 0, 0.3, 1.2, 2.9, 3.14]) {
  close(monoOmega2(q), 4 * Math.sin(q / 2) ** 2, 1e-12, 'ω² = (4β/m)sin²(q/2)');
  close(monoOmega2(q), monoOmega2(-q), 1e-12, '偶函数');
  close(monoOmega2(q), monoOmega2(q + TAU), 1e-12, '周期 2π/a');
}
const ML = monoLimits();
close(ML.omegaMax, 2, 1e-12, 'ωmax = 2√(β/m)');
close(monoOmega(PI), ML.omegaMax, 1e-12, '区边界最高频');
close(monoOmega(0), 0, 1e-12);
close(monoOmega(PI / 2), S2, 1e-12, '笔记 q = π/2a：ω = √(4β/m)·sin(π/4)');
// 长波极限 ω ≈ (√(β/m)) q；群速度 dω/dq = √(β/m) cos(q/2)
for (const q of [1e-3, 1e-4]) close(monoOmega(q) / q, 1, 1e-6, '长波极限斜率 = 声速');
close(monoGroupVelocity(0), 1, 1e-12);
close(monoGroupVelocity(PI), 0, 1e-12, '区边界群速度为 0（驻波）');
close((monoOmega(1.0001) - monoOmega(0.9999)) / 0.0002, monoGroupVelocity(1), 1e-7, '群速度 = 数值导数');

// ---------- 两种波长：q 与 q + 2π/a 在原子上给出同一组位移 ----------
{
  const q = PI / 2;                                  // 笔记 p19：λ₁ = 4a
  const p = aliasPair(q);
  close(p.lambda1, 4, 1e-12, 'λ₁ = 2π/q = 4a');
  close(p.lambda2, 0.8, 1e-12, 'λ₂ = 2π/(q + 2π/a) = 4a/5');
  close(p.omega, p.omega2, 1e-12, '两种波长对应同一个频率');
  for (let n = 0; n < 12; n += 1) close(Math.cos(q * n), Math.cos(p.q2 * n), 1e-10, '原子位置上位移相同');
  let differs = 0;
  for (let n = 1; n < 12; n += 1) if (Math.abs(Math.cos(p.q2 * (n - 0.5)) - Math.cos(q * (n - 0.5))) > 1e-3) differs += 1;
  assert.ok(differs >= 6, '原子之间两条曲线并不重合');
}

// ---------- 玻恩–卡门：恰好 N 个分立波数，落在第一布里渊区 ----------
for (const N of [6, 7, 8, 9, 12, 13, 24, 101, 200]) {
  const ls = bornKarman(N);
  assert.equal(ls.length, N, `N = ${N} 个波数`);
  assert.equal(new Set(ls).size, N);
  for (const l of ls) {
    const q = TAU * l / N;                           // q = 2πl/(Na)
    assert.ok(q > -PI - 1e-12 && q <= PI + 1e-12, '落在第一布里渊区');
    close(Math.cos(N * q), 1, 1e-9, 'e^{iNqa} = 1（实部）');
    close(Math.sin(N * q), 0, 1e-9, 'e^{iNqa} = 1（虚部）');
  }
}
assert.deepEqual(bornKarman(8), [0, 1, 2, 3, 4, -1, -2, -3]);
assert.deepEqual(bornKarman(7), [0, 1, 2, 3, -1, -2, -3]);
// 整数 l 才能首尾相接：环上第 0 个与第 N 个原子是同一个
for (const l of bornKarman(12)) close(ringWave(l, 12, 12, 0.7), ringWave(l, 0, 12, 0.7), 1e-12, '首尾相接');
close(ringWave(2.4, 12, 12, 0.7), Math.cos(2.4 * TAU - 0.7), 1e-12, '非整数 l 接缝对不上');
assert.equal(ringCloses(3).ok, true); assert.equal(ringCloses(-2.5).ok, false);
close(ringCloses(2.3).seam, 0.3 * TAU, 1e-9, '接缝处差的角度');

// ---------- 双原子链 ----------
const DL = diatomicLimits(1, 2, 1);
close(DL.wAMax, 1, 1e-12, '(ω₋)max = √(2β/M)');
close(DL.wOMin, S2, 1e-12, '(ω₊)min = √(2β/m)');
close(DL.wOMax, S3, 1e-12, '(ω₊)max = √(2β(m+M)/(mM))');
close(diatomicOmega2(0, 'acoustic'), 0, 1e-12);
close(diatomicOmega2(0, 'optical'), S3 * S3, 1e-12);
close(diatomicOmega2(PI / 2, 'acoustic'), 1, 1e-12, '区边界声学支');
close(diatomicOmega2(PI / 2, 'optical'), 2, 1e-12, '区边界光学支');
// 与笔记写法逐项一致：ω² = s[1 ± √(1 − 4mM sin²q/(m+M)²)]
for (const [m, M] of [[1, 2], [1, 4], [2, 5], [3, 3]]) for (const q of [0, 0.3, 1.0, PI / 2]) for (const br of ['acoustic', 'optical']) {
  const s = (m + M) / (m * M), root = Math.sqrt(1 - 4 * m * M * Math.sin(q) ** 2 / (m + M) ** 2);
  close(diatomicOmega2(q, br, m, M, 1), s * (1 + (br === 'optical' ? root : -root)), 1e-12, '笔记 p24 公式');
}
// 长波极限声学支：ω ≈ √(2β/(m+M))·q（以最近邻间距 a 为单位）
close(diatomicOmega(1e-4, 'acoustic', 1, 4) / 1e-4, Math.sqrt(2 / 5), 1e-6, '声速');
close(diatomicLimits(1, 4).sound, Math.sqrt(0.4), 1e-12);
// 两支单调：声学支升、光学支降；任何 q 上光学支都不低于声学支
for (const [m, M] of [[1, 2], [1, 4]]) {
  for (let i = 0; i < 40; i += 1) {
    const q1 = (i / 40) * (PI / 2), q2 = ((i + 1) / 40) * (PI / 2);
    assert.ok(diatomicOmega2(q1, 'acoustic', m, M) < diatomicOmega2(q2, 'acoustic', m, M), '声学支单调升');
    assert.ok(diatomicOmega2(q1, 'optical', m, M) > diatomicOmega2(q2, 'optical', m, M), '光学支单调降');
    assert.ok(diatomicOmega2(q1, 'optical', m, M) >= diatomicOmega2(q1, 'acoustic', m, M) - 1e-12);
  }
}
// 两种原子的振幅
{
  const long = diatomicMode(1e-7, 'optical');
  close(long.ratio, -0.5, 1e-5, 'q → 0 光学支 B/A = −m/M：质心不动');
  close(1 * long.A + 2 * long.B, 0, 1e-5, 'mA + MB = 0');
  assert.equal(long.regime, 'com');
  close(diatomicMode(1e-7, 'acoustic').ratio, 1, 1e-6, 'q → 0 声学支同相');
  const edge = diatomicMode(PI / 2, 'acoustic');
  close(edge.A, 0, 1e-12, '区边界声学支：轻原子静止'); close(edge.B, 1, 1e-12, '重原子在动');
  assert.equal(edge.regime, 'heavy');
  const edgeO = diatomicMode(PI / 2, 'optical');
  close(edgeO.A, 1, 1e-12, '区边界光学支：轻原子在动'); close(edgeO.B, 0, 1e-12, '重原子静止');
  assert.equal(edgeO.regime, 'light');
  // 代回两套运动方程：−mω²A = 2β cos q · B − 2βA；−Mω²B = 2β cos q · A − 2βB
  for (const q of [0.2, 0.6, 1.1, 1.45]) for (const br of ['acoustic', 'optical']) for (const [m, M] of [[1, 2], [1, 4], [2, 3]]) {
    const md = diatomicMode(q, br, m, M);
    close(-m * md.omega2 * md.A, 2 * Math.cos(q) * md.B - 2 * md.A, 1e-9, '轻原子方程');
    close(-M * md.omega2 * md.B, 2 * Math.cos(q) * md.A - 2 * md.B, 1e-9, '重原子方程');
    close(md.ratio, (2 - m * md.omega2) / (2 * Math.cos(q)), 1e-6, 'B/A = (2β − mω²)/(2β cos q)');
  }
  close(diatomicMode(PI / 2, 'acoustic').group, 0, 1e-5, '区边界群速度为 0');
}
// M = m：频率隙闭合，双原子链退化成折叠的单原子链
{
  const eq = diatomicLimits(1, 1);
  close(eq.wAMax, eq.wOMin, 1e-12, '隙闭合');
  for (let i = 0; i <= 20; i += 1) {
    const q = (i / 20) * (PI / 2);
    close(diatomicOmega(q, 'acoustic', 1, 1), monoOmega(q), 1e-12, '声学支 = 单原子链前半段');
    close(diatomicOmega(q, 'optical', 1, 1), monoOmega(PI - q), 1e-12, '光学支 = 折回来的后半段');
  }
}
// 频率 → 波数（实 / 复）
{
  for (const om of [0.2, 0.7, 1.0, S2, 1.5, S3]) {
    const r = diatomicQ(om, 1, 2);
    assert.equal(r.propagating, true, `ω = ${om} 在通带里`);
    close(diatomicOmega2(r.re, r.branch, 1, 2), om * om, 1e-9, '反解回去还是这个频率');
  }
  assert.equal(diatomicQ(1.2, 1, 2).branch, 'gap');
  assert.equal(diatomicQ(1.2, 1, 2).propagating, false);
  close(diatomicQ(1.2, 1, 2).re, PI / 2, 1e-12);
  assert.ok(diatomicQ(1.2, 1, 2).im > 0, '频率隙里波数是复数');
  assert.equal(diatomicQ(1.9, 1, 2).branch, 'above');
  // 复波数代回色散关系仍然成立：sin(π/2 + iκ) = cosh κ
  const r = diatomicQ(1.2, 1, 2), s = 1.5;
  close(s - s * Math.sqrt(1 - 8 * Math.cosh(r.im) ** 2 / 9), 1.44, 1e-9, '复波数满足色散关系');
}

// ---------- 通带 / 阻带 ----------
assert.equal(bandIndex(0.5, 'mono'), 0); assert.equal(bandIndex(1.9, 'mono'), 0);
assert.equal(bandIndex(2.05, 'mono'), -1, '单原子链：高过 ωmax 就通不过（低通）');
assert.equal(bandIndex(0.8, 'di', 2), 0); assert.equal(bandIndex(1.6, 'di', 2), 1); assert.equal(bandIndex(1.2, 'di', 2), -1, '频率隙');
assert.equal(passBands('di', 2).length, 2);
assert.equal(waveInfo(1.0, 'mono').propagating, true);
close(waveInfo(1.0, 'mono').q.re, PI / 3, 1e-12, 'q = acos(2 − ω²)');
close(waveInfo(1.0, 'mono').lambda, 6, 1e-9, 'λ = 2π/(π/3) = 6a');
assert.equal(waveInfo(2.4, 'mono').propagating, false);
close(waveInfo(2.4, 'mono').q.im, Math.acosh(1.88), 1e-12, 'ω > ωmax：q = π + iκ，cosh κ = (ω²/β·m − 2)/2 = 1.88');
close(waveInfo(2.4, 'mono').decay, Math.exp(-Math.acosh(1.88)), 1e-12);
assert.equal(waveInfo(1.5, 'di', 2).branch, 'optical');

// ---------- 受驱链：真解方程 ----------
function residual(masses, om, opt) {
  const N = masses.length, amp = drivenChain(masses, om, opt), worst = { re: 0, im: 0 };
  assert.equal(amp.length, N + 1);
  close(cabs(amp[0]), 1, 1e-12, '0 号原子被驱动，振幅为 1');
  for (let n = 1; n <= N; n += 1) {
    const An = amp[n], Am = amp[n - 1], Ap = n < N ? amp[n + 1] : { re: 0, im: 0 }, g = om * dampingAt(n, N, opt);
    // βA_{n−1} − (2β − mω² − iωΓ)A_n + βA_{n+1} = 0
    worst.re = Math.max(worst.re, Math.abs(Am.re - (2 - masses[n - 1] * om * om) * An.re - g * An.im + Ap.re));
    worst.im = Math.max(worst.im, Math.abs(Am.im - (2 - masses[n - 1] * om * om) * An.im + g * An.re + Ap.im));
  }
  return { amp, worst };
}
{
  const opt = {};
  const mono = monoMasses(44), di = diMasses(44, 1, 2);
  for (const om of [0.4, 1.0, 1.9, 2.3]) { const w = residual(mono, om, opt).worst; close(w.re, 0, 1e-9, '单原子链方程实部'); close(w.im, 0, 1e-9, '虚部'); }
  for (const om of [0.8, 1.2, 1.6]) { const w = residual(di, om, opt).worst; close(w.re, 0, 1e-9, '双原子链方程实部'); close(w.im, 0, 1e-9, '虚部'); }

  const pass = drivenChain(mono, 1.0, opt);
  for (let n = 6; n <= 22; n += 1) assert.ok(Math.abs(cabs(pass[n]) - 1) < 0.02, `通带内振幅基本不变 ${n}: ${cabs(pass[n])}`);
  for (let n = 8; n <= 20; n += 1) {
    const dot = pass[n + 1].re * pass[n].re + pass[n + 1].im * pass[n].im;          // 相邻原子相位差 = qa
    const cross = pass[n].re * pass[n + 1].im - pass[n].im * pass[n + 1].re;      // = Im(conj(A_n)·A_{n+1})
    close(Math.atan2(cross, dot), PI / 3, 0.01, '相邻原子相位差 = qa');
  }
  const stop = drivenChain(mono, 2.4, opt);
  for (let n = 2; n <= 30; n += 1) assert.ok(cabs(stop[n]) < cabs(stop[n - 1]) + 1e-9, `阻带里逐个衰减 ${n}`);
  assert.ok(cabs(stop[14]) < 1e-3, '阻带里传不了几个原子就没');
  assert.ok(cabs(stop[44]) < 1e-12, '吸波段末端几乎不动');
  close(measureDecay(stop, 4, 12), Math.exp(-Math.acosh(1.88)), 0.01, '从解里量出的衰减率 = e^{−κ}');
  for (let n = 34; n < 44; n += 1) assert.ok(cabs(pass[n + 1]) < cabs(pass[n]), `吸波段 ${n}`);
  for (const [om, ok] of [[0.8, true], [1.2, false], [1.6, true]]) {
    const a20 = cabs(drivenChain(di, om, opt)[20]);
    if (ok) assert.ok(a20 > 0.8, `双原子链 ω = ${om} 应当传得过去：${a20}`); else assert.ok(a20 < 0.05, `频率隙 ω = ${om} 应当传不过去：${a20}`);
  }
  // 光学支里轻原子（奇数号）动得比重原子厉害，比值与公式 B/A 一致
  const op = drivenChain(di, 1.6, opt);
  close(cabs(op[20]) / cabs(op[21]), 0.4237, 0.03, '重/轻 振幅比');
  // 通用三对角求解器对照实数情形
  const c = (re) => ({ re, im: 0 });
  const real = solveTridiagonal([c(1), c(1), c(1)], [c(4), c(4), c(4)], [c(1), c(1), c(0)], [c(1), c(0), c(2)]);
  close(4 * real[0].re + real[1].re, 1, 1e-12); close(real[0].re + 4 * real[1].re + real[2].re, 0, 1e-12); close(real[1].re + 4 * real[2].re, 2, 1e-12);
}

// ---------- 3n 支 ----------
{
  const known = { sc: 1, bcc: 1, fcc: 1, hcp: 2, diamond: 2, nacl: 2, cscl: 2, zns: 2 };
  for (const t of Object.keys(crystals)) close(atomsPerCell(t), known[t], 1e-9, `${t} 每个原胞的原子数`);
  for (const e of CELL_ATOMS) if (e.model) close(cellAtomCount(e), atomsPerCell(e.model), 1e-12, `${e.name} 的原子数与晶体模型一致`);
  assert.deepEqual(CELL_ATOMS.map(cellAtomCount), [1, 2, 2, 2, 4, 5, 9]);
  for (const n of [1, 2, 4, 5, 9]) {
    const b = branchCount(n, 4);
    assert.equal(b.total, 3 * n); assert.equal(b.acoustic, 3); assert.equal(b.optical, 3 * n - 3); assert.equal(b.modes, 12 * n);
  }
  assert.equal(branchCount(2, 100).modes, 600);
  // 笔记 p27：n = 2 → 6 支 = 3 声学 + 3 光学；每个原胞 5 个原子 → 15 支，其中 12 支光学
  assert.deepEqual([branchCount(2).total, branchCount(2).optical, branchCount(5).total, branchCount(5).optical], [6, 3, 15, 12]);
}

// ---------- 简谐近似与能级 ----------
{
  close(morseU(0), 0, 1e-12, '阱底取为 0');
  assert.ok(morseU(2.5) > 0.9 && morseU(2.5) < MORSE.D, '往右拉到很远 → 趋近离解能 D');
  close(harmonicBeta(), 2 * 1.4 ** 2, 1e-12, 'β = U″(0)');
  close((morseU(1e-4) - 2 * morseU(0) + morseU(-1e-4)) / 1e-8, harmonicBeta(), 1e-5, '数值二阶导 = β');
  for (const x of [-0.2, -0.05, 0.05, 0.2]) close((morseU(x + 1e-6) - 2 * morseU(x) + morseU(x - 1e-6)) / 1e-12, harmonicBeta() * (2 * Math.exp(-2 * 1.4 * x) - Math.exp(-1.4 * x)), 1e-4, '数值二阶导 = 解析式 2Dα²(2e^{−2αx} − e^{−αx})');
  // 展开到三次项：U ≈ Dα²x² − Dα³x³ + …，偏差 ≈ Dα³|x|³（左侧偏硬、右侧偏软）
  for (const x of [-0.05, 0.05]) assert.ok(Math.abs(morseU(x) - harmonicU(x)) < 4e-4, '阱底附近 Morse ≈ 抛物线');
  assert.ok(morseU(-0.1) > harmonicU(-0.1) && morseU(0.1) < harmonicU(0.1), '左侧比抛物线陡、右侧比抛物线缓（不对称）');
  assert.ok(Math.abs(morseU(-0.1) - harmonicU(-0.1)) < 4e-3 && Math.abs(morseU(0.1) - harmonicU(0.1)) < 4e-3, '稍远一点仍然接近');
  for (const E of [0.05, 0.2, 0.5]) {
    const [l, r] = turningPoints(E);
    close(morseU(l), E, 1e-9, '转折点上是真实势'); close(morseU(r), E, 1e-9, '另一侧转折点');
    assert.ok(l < 0 && r > 0); assert.ok(r > -l, '右侧（离解那侧）拐得晚 → 不对称');
  }
  close(harmonicTurning(0.5), Math.sqrt(1 / 3.92), 1e-12);
  close(levelEnergy(0), 0.05, 1e-12, '零点能 ½ħω');
  close(levelEnergy(3), 0.35, 1e-12);
  for (let n = 0; n < 9; n += 1) close(levelEnergy(n + 1) - levelEnergy(n), 0.1, 1e-12, '能级等间距');
}

// ---------- 笔记 p26 数值例题 ----------
{
  const r = notesExample();
  close(r.acousticMax / 1e13, 3.0, 0.05, '(ω₋)max ≈ 3×10¹³');
  close(r.opticalMin / 1e13, 6.0, 0.1, '(ω₊)min ≈ 6×10¹³');
  close(r.opticalMax / 1e13, 6.7, 0.1, '(ω₊)max ≈ 6.7×10¹³');
  close(r.opticalMax / r.acousticMax, Math.sqrt(5), 1e-12, '比值 √5');
  close(r.opticalMin / r.acousticMax, 2, 1e-12, '比值 √(M/m)');
}
// ---------- 布里渊区的体积（笔记 p28） ----------
{
  const expect = { sc: [1, 2 * PI], bcc: [4, 4 * PI], fcc: [2, 4 * PI] };          // [常规胞里的倒格点数, 常规胞边长]
  for (const t of ['sc', 'bcc', 'fcc']) {
    const c = reciprocalCell(t);
    close(c.points, expect[t][0], 1e-12, `${t} 倒格子常规胞里的格点数`); close(c.side, expect[t][1], 1e-12);
    // 两条独立的路：数格点 → V_常规胞 / 点数；正倒格子基矢的矢量运算 → (2π)³/Ω
    // Ω = 原胞体积 = 常规胞体积 / 常规胞里的原子数（体心立方 2 个、面心立方 4 个）
    close(bzVolume(t), (crystals[t].atoms * TAU ** 3) / cellVolume(cellVectors(t, 1)), 1e-9, `${t}：V_BZ = (2π)³/Ω`);
    close(bzVolume(t), cellVolume(reciprocalVectors(primitiveVectors(t, 1))), 1e-6, `${t}：与 crystal-model 的倒格子原胞体积一致`);
    close(c.volume, c.points * bzVolume(t), 1e-6, '布里渊区把常规胞分完');
  }
  close(bzVolume('fcc') / (4 * PI) ** 3, 0.5, 1e-12, '面心立方：第一布里渊区是 (4π/a)³ 的一半');
  close(bzVolume('bcc') / (4 * PI) ** 3, 0.25, 1e-12, '体心立方：是 (4π/a)³ 的四分之一');
  assert.throws(() => reciprocalCell('hcp'));
}

// ---------- 黄昆方程（笔记 p28） ----------
{
  const sets = [HUANG, { Z: 2, k: 1, M: 2, m: 1, Omega: 1, epsInf: 2.5 }, { Z: 1, k: 3, M: 5, m: 2, Omega: 4, epsInf: 1.5 }, { Z: 0.5, k: 0.4, M: 1, m: 3, Omega: 0.7, epsInf: 6 }];
  for (const p of sets) {
    const s = huangSummary(p), mu = reducedMass(p.M, p.m);
    close(s.b11, -p.k / mu, 1e-12, 'b₁₁ = −ω_TO²'); close(s.b12, p.Z / Math.sqrt(mu * p.Omega), 1e-12);
    close(s.b12, s.b21, 1e-12, 'b₁₂ = b₂₁'); close(s.b22, p.epsInf - 1, 1e-12);
    const d = opticalDirect(p);
    close(s.wTO, d.wTO, 1e-12, '横光学波：没有电场'); close(s.wLO, d.wLO, 1e-12, '纵光学波：直接解牛顿方程');
    close(s.wLO ** 2, s.wTO ** 2 + (p.Z * p.Z) / (mu * p.Omega * p.epsInf), 1e-12, 'LO² = TO² + Z²/(μΩε_∞)');
    assert.ok(s.wLO > s.wTO || p.Z === 0, '纵光学波的频率更高');
    close(s.eps0 / s.epsInf, s.wLO ** 2 / s.wTO ** 2, 1e-10, 'LST 关系：ε(0)/ε(∞) = ω_LO²/ω_TO²');
    // 两个方程里的交叉系数：W = √(μ/Ω)·u，离子极化 P = Z·u/Ω = b₂₁W，电场对离子的作用折合到 W 上是 b₁₂E
    const W = 0.37, u = W * Math.sqrt(p.Omega / mu);
    close(ionicPolarization(u, p), s.b21 * W, 1e-12, 'P = b₂₁W');
    const E = depolarizationField(ionicPolarization(u, p), true, p);
    close(E, -s.b21 * W / (1 + s.b22), 1e-12, 'D = 0：E = −b₂₁W/(ε₀ + b₂₂)');
    close(depolarizationField(1, false, p), 0, 1e-12, '横波没有退极化场');
    // 介电函数
    close(huangEpsilon(0, s), s.eps0, 1e-9); close(huangEpsilon(1e6, s), s.epsInf, 1e-6);
    close(huangEpsilon(s.wLO, s), 0, 1e-9, '在 ω_LO 处过零'); assert.ok(Math.abs(huangEpsilon(s.wTO * (1 + 1e-6), s)) > 1e4, '在 ω_TO 处发散');
  }
  const neutral = huangSummary({ ...HUANG, Z: 0 });
  close(neutral.wLO, neutral.wTO, 1e-12, '不带电：纵波和横波一样快'); close(neutral.b12, 0); close(neutral.eps0, neutral.epsInf);
  const big = huangSummary({ ...HUANG, Z: 3 });
  assert.ok(big.wLO ** 2 - big.wTO ** 2 > (huangSummary(HUANG).wLO ** 2 - huangSummary(HUANG).wTO ** 2) * 8, '电荷越大，LO–TO 劈裂越大');
  // NaCl：LST 关系预言的纵光学波频率
  close(lstPredictLO(), 7.94, 0.02, 'NaCl：4.9 THz × √(5.9/2.25)');
}

// ---------- 声子测量台（笔记 p29） ----------
close(neutronK(2.07214), 1, 2e-5, '中子：E(meV) = 2.07214 k²');
close(neutronWavelength(2.07214 * PI * PI), 2, 1e-3, '能量 20.45 meV 的中子：德布罗意波长 2 Å');
close(photonK(1239.841984), TAU / 10, 1e-9, '1 nm 的光：k = 2π/λ');
close(photonEnergy(532), 2.33053, 1e-4, '532 nm 的绿光');
{
  const qM = chainQMax(), G = chainG();
  close(qM, PI / 4, 1e-12); close(G, PI / 2, 1e-12);
  close(chainPhonon(0, 'acoustic'), 0); close(chainPhonon(qM, 'acoustic'), 25, 1e-12); close(chainPhonon(0, 'optical'), 25 * Math.sqrt(3), 1e-12);
  close(chainPhonon(qM, 'optical'), 25 * Math.sqrt(2), 1e-12);
  // 三条路径：中子、X 射线、可见光的入射能量与波数
  close(probeEnergy('xray', 10), 1e7); close(probeEnergy('light', 532), 2330.53, 0.05); close(probeEnergy('neutron', 40), 40);
  close(probeWavevector('neutron', 40), neutronK(40), 1e-12); close(probeWavevector('xray', 1e7), (1e7 / 1e3) / 1973.269804, 1e-9, '10 keV 的 X 射线：k ≈ 5 Å⁻¹');
  // 区边界的声学声子：G = 0 凑不出三角形，换一个倒格矢就行了
  const r0 = scatter('neutron', 40, qM, 'acoustic', 0), rG = scatter('neutron', 40, qM, 'acoustic', G);
  assert.equal(r0.ok, false); assert.equal(r0.reason, 'triangle'); assert.equal(rG.ok, true);
  close(rG.E_f, 15, 1e-12); close(rG.k_i, neutronK(40), 1e-12); close(rG.k_f, neutronK(15), 1e-12);
  close(rG.k_i ** 2 + rG.k_f ** 2 - 2 * rG.k_i * rG.k_f * Math.cos((rG.theta * PI) / 180), rG.Q ** 2, 1e-9, '余弦定理：|k⃗_i − k⃗_f| = q + G');
  close(rG.k_i ** 2 + rG.Q ** 2 - 2 * rG.k_i * rG.Q * Math.cos((rG.phi * PI) / 180), rG.k_f ** 2, 1e-9, '入射方向与链的夹角');
  const best = bestScatter('neutron', 40, qM, 'acoustic');
  assert.ok(best.ok); assert.equal(best.G, G, '先试 G = 0，不行再试 −G，最后 +G');
  const poor = scatter('neutron', 20, qM, 'acoustic', G);
  assert.equal(poor.ok, false); assert.equal(poor.reason, 'energy', '入射能量不够，造不出这个声子');
  // 能量的相对变化：X 射线只有百万分之几，中子是百分之几十——所以中子量得准
  const x = probeVerdict('xray', 1e7, bestScatter('xray', 1e7, qM, 'optical'));
  assert.ok(x.rel < 1e-5 && x.frac === 1, `X 射线：ΔE/E = ${x.rel.toExponential(2)}`);
  assert.equal(probeVerdict('neutron', 40, rG).frac, 1, '中子：整支格波都够得着');
  // 可见光正好反过来：能量变化看得出来，可波数只有 10⁻³ Å⁻¹ 量级，只碰得到布里渊区中心（q ≈ 0）那一小段
  const kL = probeWavevector('light', 2330.53);
  close(kL, TAU / 5320, 1e-9, '532 nm 的光：k ≈ 1.2×10⁻³ Å⁻¹');
  const l = probeVerdict('light', 2330.53, bestScatter('light', 2330.53, 0.001, 'optical'));
  assert.ok(l.rel > 0.01 && l.rel < 0.03, `可见光：ΔE/E = ${l.rel.toFixed(4)}，能量分辨率很好`);
  assert.equal(l.frac, 0, '但波数太小：从 0 到区边界取 60 个 q，一个都够不着');
  assert.equal(scatter('light', 2330.53, kL, 'optical', 0).ok, true, '布里渊区中心附近可以');
  assert.equal(scatter('light', 2330.53, 2 * kL * 0.99, 'optical', 0).ok, true);
  assert.equal(scatter('light', 2330.53, 2 * kL * 1.01, 'optical', 0).reason, 'triangle', 'q 超过 k_i + k_f 就碰不到');
  assert.equal(scatter('light', 2330.53, 0.001, 'optical', G).reason, 'triangle', '倒格矢比光子的波数大三个数量级');
  assert.ok((2 * kL) / qM < 0.005, '够得着的 q 不到整支格波的 0.5%');
  for (const [id, p] of Object.entries(PROBES)) assert.ok(p.min < p.value && p.value <= p.max, id);
}
console.log('latt-model tests passed');
