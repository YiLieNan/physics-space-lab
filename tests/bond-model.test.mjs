import assert from 'node:assert/strict';
import {
  KJ_PER_EV, KCAL_PER_EV, KE_KJ_A, pairPotential, wallRadius, stepPair, convertEnergy,
  IONIC_TYPES, madelungShells, madelungCubes, madelungEwald, erfc, ION_NAMES, sublattices,
  diamondBonds, metalCoordination, electronegativity, ELEMENT_TABLE, trendExceptions,
  ionicCohesion, rotationMatrix, mapsCubeOntoItself, classifyCubeOp, cubeOp,
  cubeRotations, CUBE_AXES, CUBE_DECOYS, cubeOpList, CUBE_CLASSES
} from '../public/js/bond-model.js';
import { crystals } from '../public/js/crystal-model.js';

const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) < eps, `${msg} ${a} ≠ ${b}`);
const S2 = Math.sqrt(2), S3 = Math.sqrt(3);

// ---------- 常数：1 eV/atom = 96.485 kJ/mol = 23.06 kcal/mol；e²/4πε₀ = 1389.35 kJ·Å/mol ----------
close(KJ_PER_EV, 96.485, 0.01);
close(KCAL_PER_EV, 23.06, 0.01);
close(KE_KJ_A, 8.9875517923e9 * (1.602176634e-19) ** 2 * 1e10 * 6.02214076e23 / 1000, 0.05); // k_e·e²（CODATA 2018）
close(convertEnergy(1).kj, 96.485, 0.01);
close(convertEnergy(1).kcal, 23.06, 0.01);

// ---------- 互补误差函数：标准数值表 ----------
close(erfc(0), 1); close(erfc(0.5), 0.4795001, 1e-7); close(erfc(1), 0.1572992, 1e-7);
close(erfc(2), 0.00467773, 1e-8); close(erfc(3), 2.20905e-5, 1e-9); close(erfc(4), 1.54173e-8, 2e-9);
close(erfc(5), 1.53746e-12, 1e-13); close(erfc(1.5) + erfc(-1.5), 2, 1e-12);

// ---------- 两体势 u = −A/rᵐ + B/rⁿ（以 r₀、阱深为单位） ----------
for (const [m, n] of [[1, 8], [6, 12], [2, 10], [3, 7]]) {
  const p = pairPotential(m, n);
  close(p.u(1), -1, 1e-12); close(p.f(1), 0, 1e-12); // r₀ 处势能最低、受力为零
  const h = 1e-6;
  for (const r of [0.8, 1.05, 1.3, 1.8]) close((p.u(r + h) - p.u(r - h)) / (2 * h), -p.f(r), 1e-5, `f = −du/dr @${r}`);
  close((p.f(p.rm + h) - p.f(p.rm - h)) / (2 * h), 0, 1e-6, 'r_m 处 f 取极值'); // 引力最大处：df/dr = 0
  close(p.rm, ((n + 1) / (m + 1)) ** (1 / (n - m)), 1e-12);
  close((p.f(1 + h) - p.f(1 - h)) / (2 * h), -m * n, 1e-4, 'u\'\'(r₀) = mn');
  assert.ok(p.f(p.rm) < 0 && p.tensile > 0);
}
close(pairPotential(6, 12).rm, (13 / 7) ** (1 / 6), 1e-12); // Lennard-Jones：r_m = 1.1087 r₀
assert.equal(pairPotential(6, 6), null); assert.equal(pairPotential(12, 6), null);

// ---------- 势能井里的双原子模拟 ----------
{
  const pot = pairPotential(1, 8);
  const settle = (s, opt, frames) => { for (let i = 0; i < frames; i += 1) stepPair(s, pot, opt); return s; };
  close(settle({ r: 1.3, v: 0 }, {}, 3000).r, 1, 2e-3, '松手后回到平衡位置');
  const pulled = settle({ r: 1, v: 0 }, { F: 0.3 }, 3000);
  close(pot.f(pulled.r), -0.3, 2e-3, '恒定外力下在新位置平衡：f(r) = −F');
  assert.ok(pulled.r > 1, '拉伸后间距变大');
  const snapped = settle({ r: 1, v: 0 }, { F: pot.tensile * 1.2 }, 3000);
  assert.ok(snapped.broken, '外力超过抗张强度：原子被拉开');
  assert.ok(Number.isFinite(snapped.r) && Number.isFinite(snapped.v));
  const held = settle({ r: 1, v: 0 }, { F: pot.tensile * 0.7 }, 3000);
  assert.ok(!held.broken && Number.isFinite(held.r), '低于抗张强度：只是被拉长，不断开');
  // 压得很紧再松手：能量远大于零，应当被弹开，且数值始终有限
  const squeezed = settle({ r: 0.3, v: 0 }, {}, 600);
  assert.ok(squeezed.broken && Number.isFinite(squeezed.r), '压缩后弹飞');
  const lj = pairPotential(6, 12);
  const soft = settle({ r: 1.12, v: 0 }, {}, 200);
  assert.ok(!soft.broken && soft.r > 0.8 && soft.r < 1.6, '轻微压缩后在阱内来回振动');
}

// ---------- 马德隆常数：逐层、整块、Evjen、Ewald 四种算法互相印证 ----------
const SHELLS_NACL = [[1, 0, 6], [S2, 12, 0], [S3, 0, 8], [2, 6, 0], [Math.sqrt(5), 0, 24], [Math.sqrt(6), 24, 0]];
// 文献写法：−6 + 12/√2 − 8/√3 + 6/2 − 24/√5 + 24/√6 − …（Wikipedia，Madelung constant）
const running = (k) => -SHELLS_NACL.slice(0, k).reduce((s, [d, plus, minus]) => s + (plus - minus) / d, 0);
{
  const sh = madelungShells('nacl', 8);
  SHELLS_NACL.forEach(([d, plus, minus], i) => {
    close(sh[i].d, d, 1e-9); assert.equal(sh[i].plus, plus); assert.equal(sh[i].minus, minus);
    close(sh[i].partial, running(i + 1), 1e-9);
  });
  close(sh[0].partial, 6); close(sh[1].partial, 6 - 12 / S2, 1e-9); close(sh[2].partial, 2.1335, 1e-4);
  // CsCl：8 个最近异号离子在 √3a/2，6 个同号在 a（a = 2r₀/√3）
  const cs = madelungShells('cscl', 3);
  close(cs[0].d, 1); assert.equal(cs[0].minus, 8); assert.equal(cs[1].plus, 6);
  close(cs[1].d, 2 / S3, 1e-9); close(cs[1].partial, 8 - 6 * S3 / 2, 1e-9);
  // 闪锌矿：4 个最近异号离子，12 个同号在 a/√2 = 2√2/√3 r₀
  const zn = madelungShells('zns', 3);
  assert.equal(zn[0].minus, 4); assert.equal(zn[1].plus, 12);
  close(zn[1].d, 2 * S2 / S3, 1e-9); close(zn[1].partial, 4 - 12 / (2 * S2 / S3), 1e-9);
}
{
  const ev = madelungCubes('nacl', 5, true), cu = madelungCubes('nacl', 12, false);
  close(ev[0].partial, 3 - 12 / 4 / S2 + 8 / 8 / S3, 1e-9); // 第一块：6 个面心各 ½、12 个棱心各 ¼、8 个角各 ⅛
  close(ev[0].partial, 1.456, 1e-3); // 文献里常引用的 Evjen 首块近似值 1.456
  close(cu[0].partial, 2.1335, 1e-4); // 第一整块 = 前三层
  for (let i = 2; i < 5; i += 1) assert.ok(Math.abs(ev[i].partial - 1.747565) < Math.abs(ev[i - 1].partial - 1.747565), 'Evjen 误差一块比一块小');
  assert.ok(Math.abs(cu[11].partial - 1.747565) < 0.06 && Math.abs(cu[5].partial - 1.747565) > 0.08, '整块相加收敛极慢');
  assert.ok(Math.abs(ev[4].partial - 1.747565) < 2e-4, 'Evjen 第 5 块已到 1e-4');
}
// Ewald 求和（独立于上面三种直接求和）：对照 Wikipedia / Sakamoto 的文献值
close(madelungEwald('nacl'), 1.747565, 2e-6);
close(madelungEwald('cscl'), 1.762675, 2e-6);
close(madelungEwald('zns'), 1.638055, 2e-6); // 闪锌矿按单位电荷；Zn²⁺S²⁻ 的 3.276110 含一个 z = 2
assert.equal(ION_NAMES.zns[1], 'Zn²⁺');

// ---------- 套构与配位数 ----------
{
  const expect = { nacl: ['fcc', 'fcc', 6, [0.5, 0, 0]], cscl: ['sc', 'sc', 8, [0.5, 0.5, 0.5]], zns: ['fcc', 'fcc', 4, [0.25, 0.25, 0.25]] };
  for (const t of Object.keys(expect)) {
    const s = sublattices(t), [a, b, cn, off] = expect[t];
    assert.equal(s.a.type, a, `${t} A 子格`); assert.equal(s.b.type, b, `${t} B 子格`);
    assert.equal(s.cn, cn, `${t} 配位数`); assert.equal(s.cn, crystals[t].coordination, '与晶体模型里的配位数一致');
    ['x', 'y', 'z'].forEach((k, i) => close(s.offset[k], off[i], 1e-9));
    assert.equal(s.a.count, crystals[t].basisKinds.filter((k) => k === 'A').length);
  }
  close(sublattices('nacl').shift, 0.5); // a/2
  close(sublattices('cscl').shift, S3 / 2); // √3a/2
  close(sublattices('zns').shift, S3 / 4); // √3a/4
}

// ---------- 共价键的方向、金属的配位数 ----------
{
  const d = diamondBonds();
  assert.equal(d.bonds.length, 4, '金刚石每个原子 4 根键');
  close(d.length, S3 / 4, 1e-9, '键长 √3a/4');
  assert.equal(d.angles.length, 6);
  d.angles.forEach((a) => close(a, 109.4712, 1e-3, '六个键角全部相等'));
  d.bonds.forEach((b) => close(Math.hypot(b.x, b.y, b.z), 1, 1e-9));
  const met = Object.fromEntries(metalCoordination().map((m) => [m.type, m.nn]));
  assert.deepEqual(met, { fcc: 12, hcp: 12, bcc: 8 });
  for (const [t, nn] of Object.entries(met)) assert.equal(nn, crystals[t].coordination, t);
}

// ---------- 负电性 x = 0.18 (I + A) ----------
{
  close(electronegativity(495.8, 52.8), 1.0235, 1e-3); // Na：(5.139 + 0.547) eV × 0.18
  const x = (sym) => ELEMENT_TABLE.find((e) => e.sym === sym).x;
  close(x('Na'), 1.02, 0.01); close(x('Cs'), 0.79, 0.01); close(x('Cl'), 2.99, 0.01); close(x('F'), 3.75, 0.01); close(x('H'), 2.58, 0.01);
  assert.equal(ELEMENT_TABLE.length, 33, '主族元素 33 个（稀有气体不算）');
  assert.equal(ELEMENT_TABLE.filter((e) => e.group === 17).length, 4);
  assert.equal(ELEMENT_TABLE.reduce((best, e) => (e.x > best.x ? e : best), ELEMENT_TABLE[0]).sym, 'F', '氟的负电性最大');
  assert.equal(ELEMENT_TABLE.reduce((low, e) => (e.x < low.x ? e : low), ELEMENT_TABLE[0]).sym, 'Cs', '铯最小');
  const names = (key) => new Set(trendExceptions(key).map((e) => `${e.dir}${e.from.sym}>${e.to.sym}`));
  // 总趋势里的例外由数据实算：Be > B、N > O（电离能）；Ga > Al、Pb > Sn（同族反常）
  for (const k of ['行Be>B', '行N>O', '族Al>Ga', '族Sn>Pb']) assert.ok(names('I').has(k), k);
  assert.ok(!names('I').has('行O>F'));
  assert.ok(!names('x').has('行N>O'), '负电性里 N→O 不再是例外（亲和能补回来了）');
}

// ---------- 离子晶体的结合能 E_b = N μ z²e²/(8πε₀r₀)(1 − 1/n) ----------
{
  const mu = madelungEwald('nacl'), c = ionicCohesion({ mu, r0: 2.82, n: 8 });
  close(c.coulomb, KE_KJ_A * mu / 2.82, 1e-9);
  close(c.coulomb, 861, 0.5, 'NaCl 库仑项约 861 kJ/mol');
  close(c.Eb, c.coulomb * (1 - 1 / 8), 1e-9); close(c.Eb, 753.4, 0.5);
  close(c.U(2.82), -c.Eb, 1e-6, 'U(r₀) = −E_b');
  const h = 1e-5; close((c.U(2.82 + h) - c.U(2.82 - h)) / (2 * h), 0, 1e-4, 'r₀ 处 dU/dr = 0');
  close(c.U(1e7), 0, 1e-3, '拆到无穷远势能为零');
  close(ionicCohesion({ mu, r0: 2.82, n: 1e6 }).Eb, c.coulomb, 1e-3, 'n → ∞：刚球极限，排斥项消失');
  assert.ok(ionicCohesion({ mu, r0: 2.82, n: 5 }).Eb < c.Eb, 'n 越小排斥越软，结合能越小');
  close(ionicCohesion({ mu, z: 2, r0: 2.82, n: 8 }).Eb, 4 * c.Eb, 1e-9, 'E_b ∝ z²');
  close(ionicCohesion({ mu, r0: 2.34, n: 8 }).Eb / c.Eb, 2.82 / 2.34, 1e-9, 'E_b ∝ 1/r₀');
}

// ---------- 立方体的对称操作（笔记 p10：9 + 6 + 8 + 1 = 24，加中心反演 48） ----------
{
  // 绕 z 轴转 90°：x 轴转到 y 轴（右手定则）
  const R = rotationMatrix([0, 0, 1], 90);
  [0, 1, 2].forEach((i) => close(R[i][0], [0, 1, 0][i], 1e-9));
  assert.ok(mapsCubeOntoItself(R));
  assert.ok(!mapsCubeOntoItself([[2, 0, 0], [0, 1, 0], [0, 0, 1]]));
  assert.ok(!mapsCubeOntoItself(rotationMatrix([2, 1, 0], 90)));
  const rot = cubeRotations();
  assert.equal(rot.length, 24);
  assert.equal(new Set(rot.map((o) => o.key)).size, 24, '24 个互不相同');
  assert.ok(rot.every((o) => o.ok && o.det === 1));
  const count = (arr, k) => arr.reduce((a, o) => (a[o[k]] = (a[o[k]] || 0) + 1, a), {});
  assert.deepEqual(count(rot, 'group'), { 不动: 1, 立方轴: 9, 面对角线: 6, 体对角线: 8 }, '与笔记四类一致');
  CUBE_CLASSES.forEach((c) => assert.equal(count(rot, 'group')[c.group], c.count));
  assert.deepEqual(count(rot, 'kind'), { E: 1, C4: 6, C2: 3, "C2'": 6, C3: 8 });
  // 按轴枚举（3 条立方轴 × 3 个角 + 6 条面对角线 × 1 + 4 条体对角线 × 2 + 不动）与全部带符号置换矩阵是同一批
  assert.equal(CUBE_AXES.length, 13);
  // 清单按「轴」归组：每一条轴下挂的操作数必须等于笔记给的转角数（axis 要保留 CUBE_AXES 里的引用）
  for (const a of CUBE_AXES) for (const lst of [cubeOpList(false), cubeOpList(true)]) assert.equal(lst.filter((o) => o.axis === a.axis).length, a.angles.length, `axis ${a.axis}`);
  const list = cubeOpList(false), inv = cubeOpList(true);
  assert.equal(list.length, 24); assert.equal(new Set(list.map((o) => o.key)).size, 24);
  assert.ok(list.every((o) => rot.some((r) => r.key === o.key) && o.ok));
  assert.equal(inv.length, 24); assert.equal(new Set(inv.map((o) => o.key)).size, 24);
  assert.ok(inv.every((o) => o.ok && o.det === -1), '转完再做中心反演，立方体仍与自身重合');
  assert.equal(inv.filter((o) => list.some((l) => l.key === o.key)).length, 0, '与 24 个纯转动不重复：共 48 个');
  assert.deepEqual(count(inv, 'sym'), { '4̄ 轴': 6, '2̄ 轴': 9, '3̄ 轴': 8, 反演中心: 1 });
  // 具体归类
  const op = (a, d, i = 1) => cubeOp(rotationMatrix(a, d).map((row) => row.map((x) => x * i)));
  assert.equal(op([1, 0, 0], 90).group, '立方轴'); assert.equal(op([1, 0, 0], 90).kind, 'C4');
  assert.equal(op([1, 1, 0], 180).group, '面对角线'); assert.equal(op([1, 1, 0], 180).kind, "C2'");
  assert.equal(op([1, 1, 1], 120).group, '体对角线'); assert.equal(op([1, 1, 1], 240).ok, true);
  assert.equal(op([1, 0, 0], 180).group, '立方轴'); assert.equal(op([1, 0, 0], 0).group, '不动');
  assert.equal(op([0, 0, 1], 0, -1).sym, '反演中心'); assert.equal(op([1, 0, 0], 90, -1).sym, '4̄ 轴');
  assert.equal(op([1, 1, 1], 120, -1).sym, '3̄ 轴'); assert.equal(op([1, 1, 0], 180, -1).sym, '2̄ 轴');
  // 看着像对称轴、其实不是的：任何非零转角都回不到自身
  for (const { axis } of CUBE_DECOYS) for (let d = 15; d < 360; d += 15) assert.equal(op(axis, d).ok, false, `[${axis}] ${d}°`);
  assert.ok(op([0, 0, 1], 45).miss > 0.5 && op([2, 1, 0], 90).miss > 0.5);
  close(op([1, 1, 1], 120).miss, 0, 1e-9);
  // 轴不分正反：[111] 转 240° 与 [1̄1̄1̄] 转 120° 是同一个操作
  assert.equal(op([1, 1, 1], 240).key, op([-1, -1, -1], 120).key);
  assert.notEqual(op([1, 1, 1], 120).key, op([1, 1, 1], 240).key);
}
console.log('bond-model tests passed');
