import assert from 'node:assert/strict';
import {
  simpson, oscHeat, bose, chainFrequencies, phononGas, W_MAX, gMono, modeHistogram, gridFrequencies, fractionBelow,
  einsteinHeat, debyeHeat, monoChainHeat, diatomicChainHeat, MATERIALS, ROOM_T, DEBYE_T3, debyeFraction,
  twoStream, conductivityT, kineticKappa, meanFreePath, siliconExample,
  EXP, EXP_GRID, morsePotential, parabolaPotential, morseLevels, turningPoints, meanXClassical, shootWave, expansionLevels, thermalState, thermalDensity,
  EXPANSION_MATERIALS, strain, SILICON
} from '../public/js/thermal-model.js';

const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) < eps, `${msg} ${a} ≠ ${b}`);
const PI = Math.PI;
const factorial = (n) => (n <= 1 ? 1 : n * factorial(n - 1));
const zeta = (n) => { let s = 0; for (let k = 1; k <= 20000; k += 1) s += 1 / k ** n; return s; };

// ---------- 辛普森积分 ----------
close(simpson((x) => x * x, 0, 1, 200), 1 / 3, 1e-10);
close(simpson(Math.sin, 0, PI, 400), 2, 1e-10);

// ---------- 单个振子：n̄ = 1/(eˣ − 1)，c(x) = x²eˣ/(eˣ − 1)² ----------
close(oscHeat(0), 1); close(oscHeat(1), 1 / (4 * Math.sinh(0.5) ** 2), 1e-12); close(oscHeat(1), 0.92067, 1e-5);
for (const x of [0.01, 0.3, 1, 2.5, 7, 50]) close(oscHeat(x), (x * x * Math.exp(x)) / (Math.exp(x) - 1) ** 2, 1e-9, 'x²eˣ/(eˣ−1)²');
close(oscHeat(1e-4), 1, 1e-6, 'k_BT ≫ ħω：回到杜隆–珀蒂');                 // 高温极限
assert.ok(oscHeat(8) < 0.03 && oscHeat(40) < 1e-14 && oscHeat(1000) === 0 && oscHeat(Infinity) === 0, '高频模被冻结');
close(bose(Math.log(2)), 1, 1e-12); close(bose(1e-4), 1e4 - 0.5, 0.01, 'n̄ ≈ k_BT/ħω'); close(bose(Infinity), 0);

// ---------- 链上的声子气体 ----------
for (const N of [8, 9, 20]) {
  const mono = chainFrequencies(N, 'mono'), di = chainFrequencies(N, 'di', 2);
  assert.equal(mono.length, N); assert.equal(di.length, 2 * N);
  close(Math.min(...mono), 0, 1e-12); close(Math.max(...di), Math.sqrt(3), 1e-12, '区中心的光学支');
  if (N % 2 === 0) close(Math.max(...mono), W_MAX, 1e-12, '区边界');
}
{
  const f = chainFrequencies(400, 'mono'), T = 0.5;
  const g = phononGas(f, T);
  assert.equal(g.count, 399, 'q = 0 那一支是整体平移，不算');
  close(g.heat / 399, monoChainHeat(T), 2e-3, '有限链的热容 → 连续极限');
  const cold = phononGas(f, 0);
  close(cold.heat, 0); close(cold.phonons, 0);
  close(cold.energy / 400, 2 / PI, 5e-3, 'T = 0 只剩零点能：每个原子 2/π·ω_m');    // 有限条链的求和有 1/N 的误差
  const hot = phononGas(chainFrequencies(600, 'mono'), 50);
  close(hot.energy / hot.count, 50, 0.02, '高温：每个振动模分到 k_BT（零点能并没有额外叠上去）');   // n̄ + ½ → T/ħω
  const one = phononGas([2], 2 / Math.log(3));
  close(one.phonons, 0.5, 1e-12, 'x = ln 3 时 n̄ = 1/2'); close(one.heat, oscHeat(Math.log(3)));
}

// ---------- 模式密度 ----------
for (const N of [7, 40, 400]) assert.equal(modeHistogram(chainFrequencies(N, 'mono'), 2.001, 40).reduce((a, b) => a + b, 0), N);
close(simpson((th) => gMono(2 * Math.sin(th), 1) * 2 * Math.cos(th), 1e-6, PI / 2 - 1e-6, 4000), 1, 2e-4, '∫₀^{ωm} g(ω)dω = N');
assert.equal(gMono(2, 1), 0); assert.ok(gMono(1.99, 1) > gMono(0.5, 1) * 5, '越靠近 ω_m 模式越密');
{
  const big = chainFrequencies(6000, 'mono'), cnt = big.filter((w) => w >= 1 && w < 1.1).length;
  const exact = simpson((th) => gMono(2 * Math.sin(th), 6000) * 2 * Math.cos(th), Math.asin(0.5), Math.asin(0.55), 2000);
  assert.ok(Math.abs(cnt - exact) / exact < 0.03, `直方图 ${cnt} vs 闭式 ${exact.toFixed(1)}`);
}
{
  const g3 = gridFrequencies(60, 3), g2 = gridFrequencies(200, 2);                   // 二维的圆更小，网格要密一点才数得准
  assert.equal(g3.length, 60 ** 3); assert.equal(g2.length, 200 ** 2);
  const maxOf = (a) => a.reduce((x, y) => (y > x ? y : x), -Infinity);          // 21 万个数不能展开成参数（栈会溢出）
  close(maxOf(g3), 2 * Math.sqrt(3), 1e-12); close(maxOf(g2), 2 * Math.sqrt(2), 1e-12); close(fractionBelow(g3, 4), 1);
  const e3 = Math.log(fractionBelow(g3, 0.5) / fractionBelow(g3, 0.25)) / Math.log(2);
  const e2 = Math.log(fractionBelow(g2, 0.5) / fractionBelow(g2, 0.25)) / Math.log(2);
  assert.ok(Math.abs(e3 - 3) < 0.12, `三维：频率翻倍，等能面里的模式数 ≈ 8 倍（指数 ${e3.toFixed(3)}）`);
  assert.ok(Math.abs(e2 - 2) < 0.15, `二维：指数 ${e2.toFixed(3)}`);
}

// ---------- 热容 ----------
for (const d of [1, 2, 3]) {
  close(debyeHeat(1000, 1, d), d, 1e-6, '高温 → d');
  const asympt = (d * d * factorial(d + 1) * zeta(d + 1)) / (1 / 0.02) ** d;
  assert.ok(Math.abs(debyeHeat(0.02, 1, d) / asympt - 1) < 1e-3, `d = ${d} 的低温极限`);
}
close(debyeHeat(0.02, 1, 3), DEBYE_T3 * 0.02 ** 3, 1e-7, 'C = (12π⁴/5)(T/Θ_D)³');
const atTenth = debyeFraction(0.1, 1);
assert.ok(atTenth > 0.074 && atTenth < 0.079, `T = Θ_D/10 时占杜隆–珀蒂的 ${atTenth.toFixed(4)}`);
close(einsteinHeat(1000, 1), 1 - 1e-6 / 12, 1e-9, '高温极限：1 − x²/12'); close(einsteinHeat(0, 1), 0); close(einsteinHeat(0.5, 1), oscHeat(2));
assert.ok(einsteinHeat(0.05, 1) < debyeHeat(0.05, 1, 3) / 3, '低温下爱因斯坦模型掉得比德拜快'); assert.ok(einsteinHeat(0.05, 1) < 1e-6);
close(monoChainHeat(100), 1, 1e-4); close(monoChainHeat(0), 0);
// 一维单原子链的低温热容：g(ω) ≈ 1/(πv)，∫c(x)dx = π²/3，所以 C = πT/(3v)；这条链 a = β = m = 1，声速 v = 1
close(monoChainHeat(0.01), (PI * 0.01) / 3, 1e-4, '一维单原子链低温热容 πT/(3v)');
close(monoChainHeat(0.2), (PI * 0.2) / 3, 0.012, '稍高一点的温度仍然接近线性');
close(diatomicChainHeat(100), 2, 1e-4); close(diatomicChainHeat(0), 0);
close(diatomicChainHeat(0.01), (2 * PI * 0.01) / (3 * Math.sqrt(2 / 3)), 1e-4, '双原子链低温只剩声学支');
assert.ok(diatomicChainHeat(0.1) > 0.24 && diatomicChainHeat(0.1) < 0.29, '光学支还被冻着：只有声学支出力');
assert.ok(diatomicChainHeat(0.5) > 1.0 && diatomicChainHeat(0.8) > 1.5, '光学支解冻之后热容继续往上走');
const cu = MATERIALS.find((m) => m.id === 'cu'), si = MATERIALS.find((m) => m.id === 'si'), dia = MATERIALS.find((m) => m.id === 'c');
assert.ok(debyeFraction(ROOM_T, cu.theta) > 0.92, `铜室温 ${debyeFraction(ROOM_T, cu.theta).toFixed(3)}`);
assert.ok(debyeFraction(ROOM_T, dia.theta) < 0.25 && debyeFraction(ROOM_T, dia.theta) > 0.1, `金刚石室温 ${debyeFraction(ROOM_T, dia.theta).toFixed(3)}`);
assert.ok(debyeFraction(ROOM_T, si.theta) > 0.75 && debyeFraction(ROOM_T, si.theta) < 0.85, `硅室温 ${debyeFraction(ROOM_T, si.theta).toFixed(3)}`);
close(debyeFraction(ROOM_T, si.theta), SILICON.molarHeat / (3 * 8.314462618), 0.01, '和硅的实测摩尔热容对得上');

// ---------- 热传导：双流模型 ----------
for (const [l, L] of [[0.05, 1], [0.5, 1], [7, 1], [0.3, 4]]) {
  const s = twoStream(l, L);
  close(s.plus(0), 1, 1e-12, '热端发出向右的声子'); close(s.minus(L), 0, 1e-12, '冷端发出向左的声子');
  const x = 0.37 * L;
  close(s.plus(x) - s.plus(0), -(s.D / l) * x, 1e-12, '密度沿棒线性');
  close(s.temp(L) - s.temp(0), s.grad * L, 1e-12, '温度是线性的');
  close(s.j, l / (l + L), 1e-12); close(s.kappa, s.j * L, 1e-12);
  for (let y = 0; y <= L + 1e-12; y += L / 50) assert.ok(s.plus(y) >= -1e-12 && s.minus(y) >= -1e-12, '两股声子的密度不为负');
}
close(twoStream(0.01, 1).j, 0.01, 1e-4, '自由程很短：热流 ∝ l');
close(twoStream(1e4, 1).j, 1, 1e-3, '自由程很长：热流饱和');
close(twoStream(1e4, 5).j, twoStream(1e4, 1).j, 1e-3, '自由传播时热流与棒长无关');
close(twoStream(0.01, 5).j * 5, twoStream(0.01, 1).j, 1e-4, '扩散时热流 ∝ 1/L');
close(kineticKappa(1.6e6, 5e3, 4e-8), 106.67, 0.01); close(meanFreePath(106.67, 1.6e6, 5e3), 4e-8, 1e-11);
{
  const b = [0.02, 0.04].map((t) => conductivityT(t, { boundary: true }));
  close(b[1] / b[0], 8, 0.02, '只有边界散射：κ ∝ T³');
  const u = [0.05, 1, 2, 4, 8, 16].map((t) => conductivityT(t, { umklapp: true }));
  assert.ok(u.every((k, i) => i === 0 || k < u[i - 1]), '只有倒逆过程：温度越高热导率越低');
  assert.ok(u[0] > u[1] * 10, '低温下倒逆过程被冻结（e^{−Θ_D/3T}），κ 一路涨上去');
  for (let i = 2; i < u.length; i += 1) {
    const slope = Math.log(u[i - 1] / u[i]) / Math.log(2);                      // 温度翻倍，κ 掉 2^slope 倍
    assert.ok(slope > 1 && slope < 1.35, `T/Θ_D = ${[2, 4, 8, 16][i - 2]}：κ ∝ T^−${slope.toFixed(2)}，高温趋于 1/T`);
  }
  close((Math.log(u[4] / u[5]) / Math.log(2)) * 1, 1, 0.03, 'T = 8Θ_D → 16Θ_D：已经是 1/T');
  const all = { boundary: true, defect: true, umklapp: true }, ts = [], ks = [];
  for (let i = 0; i <= 60; i += 1) { const t = 0.02 * 250 ** (i / 60); ts.push(t); ks.push(conductivityT(t, all)); }
  const peak = ks.indexOf(Math.max(...ks));
  assert.ok(peak > 5 && peak < 55, `三种散射都在：峰值出现在中间温度（t ≈ ${ts[peak].toFixed(3)}）`);
  assert.ok(ks[peak] / ks[0] > 20 && ks[peak] / ks[60] > 5, '峰的两边都掉下去');
  assert.equal(conductivityT(0.1, {}), Infinity, '没有任何散射：κ 发散'); assert.equal(conductivityT(0, { umklapp: true }), 0);
}
{
  const si2 = siliconExample();
  close(si2.C / 1e6, 1.641, 0.002, '体积热容'); close(si2.v, 5883, 1, '由德拜温度反推的平均声速'); close(si2.l * 1e9, 46.3, 0.5, '平均自由程');
  assert.ok(si2.atoms > 80 && si2.atoms < 90, `约 ${si2.atoms.toFixed(0)} 个原子间距`);
  close(kineticKappa(si2.C, si2.v, si2.l), 149, 1e-6);
}

// ---------- 热膨胀 ----------
{
  const B = (2 * EXP.D) / EXP.hw, mass = (2 * EXP.D * EXP.alpha ** 2) / EXP.hw ** 2, g = EXP_GRID;
  const dxBin = (g.x1 - g.x0) / g.bins, integral = (pdf) => pdf.reduce((a, b) => a + b, 0) * dxBin;
  const lv = morseLevels();
  assert.equal(lv.length, 20, '束缚条件 ħω(n + ½) < 2D：正好 20 个能级');
  close(lv[0], 0.05 - 0.05 ** 2 / 4, 1e-12); close(lv[19], 1.95 - 1.95 ** 2 / 4, 1e-12); assert.ok(lv[19] < EXP.D, '最高的一个仍在离解限以下');
  const gaps = lv.slice(1).map((e, i) => e - lv[i]);
  assert.ok(gaps.every((x, i) => i === 0 || x < gaps[i - 1]) && gaps[0] < EXP.hw, '能级间隔越往上越小（非简谐）');
  // 势阱：底部与抛物线相切；转折点是 U = E 的两个解
  close((morsePotential(1e-6) - morsePotential(0)) / 1e-12, parabolaPotential(1e-6) / 1e-12, 1e-4, '底部曲率 = 2Dα²');
  close(parabolaPotential(1.3, { ...EXP, alpha: 1 }), 1.69);
  for (const e of lv) {
    const [x1, x2] = turningPoints(e);
    close(morsePotential(x1), e, 1e-12); close(morsePotential(x2), e, 1e-12); assert.ok(x1 < 0 && x2 > 0, '一个在左、一个在右');
  }
  assert.ok(-turningPoints(0.5)[0] < turningPoints(0.5)[1], '右边缓：同样的能量，右边走得更远');
  // 经典图像：小球一个周期里的平均位置（闭式解）
  close(meanXClassical(0.01), (3 * 0.01) / (4 * EXP.D * EXP.alpha), 1e-4, '振幅小的时候 ⟨x⟩ ≈ 3E/(4Dα)');
  assert.equal(meanXClassical(0), 0);
  assert.ok(meanXClassical(0.5) > meanXClassical(0.1) && meanXClassical(0.1) > meanXClassical(0.01) && meanXClassical(0.01) > 0, '能量越高，平均位置越靠右');
  // 量子图像：数值解薛定谔方程。打靶程序先放到谐振子上，跟严格解比一比
  const sigma = Math.sqrt(EXP.hw / (2 * EXP.D * EXP.alpha ** 2));
  // 谐振子的严格波函数（递推）：φ₀ = π^(−1/4)e^(−y²/2)，φ_{k+1} = (√2·y·φₖ − √k·φ_{k−1})/√(k+1)，y = x/σ
  const ho = (x, n) => {
    let pm = 0, pc = Math.PI ** -0.25 * Math.exp((-x * x) / (2 * sigma * sigma));
    const y = (Math.SQRT2 * x) / sigma;
    for (let k = 0; k < n; k += 1) { const nx = (y * pc - Math.sqrt(k) * pm) / Math.sqrt(k + 1); pm = pc; pc = nx; }
    return pc / Math.sqrt(sigma);
  };
  for (const n of [0, 3, 7, 12]) {
    const E = EXP.hw * (n + 0.5), x2 = Math.sqrt(E / EXP.D) / EXP.alpha;
    const w = shootWave((x) => parabolaPotential(x), mass, E, () => [-x2, x2], 0.0025);
    let nrm = 0, sx = 0, sx2 = 0;
    const dx = w.x[1] - w.x[0];
    for (let i = 0; i < w.x.length; i += 1) { const wt = w.psi[i] ** 2 * dx; nrm += wt; sx += wt * w.x[i]; sx2 += wt * w.x[i] ** 2; }
    // 每个格子上 |ψ|² / |ψ_严格|² 都应该是同一个常数（归一化因子）：形状处处对得上
    const peakA = Math.max(...w.x.map((x) => Math.abs(ho(x, n)))), ratios = [];
    for (let i = 0; i < w.x.length; i += 1) { const a = ho(w.x[i], n); if (Math.abs(a) > 0.05 * peakA) ratios.push(w.psi[i] ** 2 / (a * a)); }
    assert.ok(ratios.length > 100 && Math.max(...ratios) / Math.min(...ratios) - 1 < 2e-6 * (n + 1) ** 2, `谐振子 n = ${n}：波函数形状处处等于严格解（相位误差随节点数累积）`);
    assert.ok(Math.abs(sx / nrm) < 1e-6, `谐振子 n = ${n}：平均位置在 0`);
    close(sx2 / nrm / (sigma * sigma * (n + 0.5)), 1, 1e-5, `谐振子 n = ${n}：⟨x²⟩ = σ²(n + ½)`); assert.equal(w.nodes, n, '节点数 = n');
  }
  const q = expansionLevels(EXP, 'morse');
  assert.equal(q.length, 20);
  const digamma = (z) => Math.log(z) - 1 / (2 * z) - 1 / (12 * z * z) + 1 / (120 * z ** 4) - 1 / (252 * z ** 6);
  for (const s of q) {
    assert.equal(s.nodes, s.n, `${s.n} 号能级有 ${s.n} 个节点`); assert.ok(s.x > 0 && s.x1 < 0 && s.x2 > 0);
    assert.ok(Math.abs(s.exp / Math.sqrt(1 - s.e / EXP.D) - 1) < 1e-4, `${s.n} 号能级：⟨e^{−αx}⟩ = √(1 − εₙ/D)（严格值，相对误差万分之一以内）`);
    assert.ok(integral(s.pdf) <= 1 + 1e-9, '概率不超过 1');
  }
  for (const n of [0, 5, 10, 12]) close(integral(q[n].pdf), 1, 1e-4, `${n} 号能级的波函数整个落在显示范围里`);          // 再往上的能级尾巴伸出显示范围
  close(q[0].x, (Math.log(2 * B) - digamma(2 * B - 1)) / EXP.alpha, 1e-5, '基态平均位置的严格值：[ln 2B − ψ(2B − 1)]/α');
  for (let n = 1; n < q.length; n += 1) assert.ok(q[n].x > q[n - 1].x, '能级越高，平均位置越靠右');
  for (const n of [0, 4, 9, 14]) assert.ok(Math.abs(q[n].x / meanXClassical(lv[n]) - 1) < 0.01, `${n} 号能级：经典小球的平均位置和量子的对得上`);
  assert.ok(Math.abs(q[19].x / meanXClassical(lv[19]) - 1) < 0.03, '最上面的能级也只差 2%');
  // 抛物线（简谐近似）：解析的谐振子波函数，左右对称，每个能级的平均位置都不动
  const h = expansionLevels(EXP, 'parabola');
  assert.equal(h.length, 48, '抛物线没有离解限，能级取得足够多');
  for (const s of h) {
    assert.equal(s.x, 0); assert.equal(s.nodes, s.n); close(s.e, EXP.hw * (s.n + 0.5), 1e-12); close(s.x1, -s.x2);
    if (s.n <= 7) close(integral(s.pdf), 1, 1e-4, '概率密度积分为 1（伸出显示范围的尾巴忽略不计）');
  }
  for (let i = 0; i < g.bins; i += 1) {                                    // 基态和高斯公式逐格比
    let f = 0;
    for (let k = 0; k < 4; k += 1) { const x = g.x0 + ((i + (k + 0.5) / 4) * dxBin); f += Math.exp((-x * x) / (sigma * sigma)) / (Math.sqrt(Math.PI) * sigma) / 4; }
    close(h[0].pdf[i], f, 1e-12);
  }
  // 对称的势阱没有热膨胀
  const sym = thermalState(0.3, EXP, 'parabola');
  close(sym.alpha, 0); close(sym.meanX, 0); close(sym.C, einsteinHeat(0.3, EXP.hw), 1e-4, '抛物线的热容就是爱因斯坦振子');
  close(sym.meanE, EXP.hw * (0.5 + bose(EXP.hw / 0.3)), 1e-6, '平均能量也一样');
  const cold = thermalState(0);
  close(cold.C, 0); close(cold.alpha, 0); close(cold.meanX, q[0].x);
  const Ts = [0.02, 0.05, 0.1, 0.2, 0.3], st = Ts.map((T) => thermalState(T));
  assert.ok(st[0].C > 0.19 && st[0].C < 0.21 && st[0].alpha < 0.15, '低温下热容和膨胀系数一起趋于 0');
  assert.ok(st[1].alpha > st[0].alpha * 3 && st[2].alpha > st[1].alpha, '温度升高，膨胀系数迅速长出来');
  assert.ok(st.slice(1).every((s, i) => s.meanX > st[i].meanX), '温度越高，平均位置越靠右');
  for (const s of st) { close(s.probs.reduce((a, b) => a + b, 0), 1, 1e-12); assert.ok(s.C > 0 && s.alpha > 0); }
  // 低温极限：原子几乎都在基态，偶尔跳到第一个激发态——α/C 就是这两个能级的 Δx/Δε
  close(st[0].alpha / st[0].C, (q[1].x - q[0].x) / (q[1].e - q[0].e), 0.01, 'α/C → Δx/Δε');
  const hd = 1e-4;
  close((thermalState(0.2 + hd).meanE - thermalState(0.2 - hd).meanE) / (2 * hd), thermalState(0.2).C, 1e-6, 'C = d⟨ε⟩/dT');
  close((thermalState(0.2 + hd).meanX - thermalState(0.2 - hd).meanX) / (2 * hd), thermalState(0.2).alpha, 1e-6, 'α = d⟨x⟩/dT');
  assert.ok(Math.max(...Ts.map((T, i) => st[i].C)) > 1.1, '能级越往上越密，热容会先超过 1');
  // 温度 T 下原子位置的概率密度：各能级的 |ψₙ|² 按占据概率叠加
  const den = thermalDensity(0.1);
  close(integral(den), 1, 0.03, '积分接近 1（最高的几个能级有尾巴伸到显示范围外）'); assert.ok(den.every((v) => v >= 0));
  assert.ok(integral(thermalDensity(0.2, EXP, 'parabola')) > 0.999 && integral(thermalDensity(0)) > 0.999999, 'T = 0 时整个概率都在基态');
  let mx = 0;
  den.forEach((v, i) => { mx += v * (g.x0 + (i + 0.5) * dxBin); });
  close(mx * dxBin, thermalState(0.1).meanX, 1e-3, '由密度算出的平均位置 ≈ ⟨x⟩（画图用的 160 个格子足够了）');
}
for (const m of EXPANSION_MATERIALS) assert.ok(m.alpha > 0 && m.alpha < 30);
close(strain(23.1, 100), 2.31e-3, 1e-12, '铝升温 100 K：ΔL/L ≈ 0.23%');
assert.ok(strain(1, 100) < strain(23.1, 100) / 20, '金刚石几乎不膨胀');

console.log('thermal-model tests passed');
