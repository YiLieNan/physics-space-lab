import assert from 'node:assert/strict';
import { brillouinZone } from '../public/js/crystal-model.js';
import {
  toIntegerRatio, canonical, directionIndex, millerFromIntercepts, interceptsFromMiller,
  signedPermutations, planeOrientations, familyForm, planeInBox, planarDensity, planarPatch, dhklCubic,
  latticeShells, wsCell, ws2D, shells2D, cellReport, cellKey, halfSpacePolyhedron,
  parallelepiped, readablePlanes, readableDirections, polygonArea
} from '../public/js/solid-model.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

// ---------- 整数比 / 指数 ----------
assert.deepEqual(toIntegerRatio([0.25, 0.25, 0.25]), [1, 1, 1]);
assert.deepEqual(toIntegerRatio([2, 4, 6]), [1, 2, 3]);
assert.equal(toIntegerRatio([0, 0, 0]), null);
// 笔记第 7 页三道例题：4a,a,a→(144)；−2a,−2a,2a→(1̄1̄1)；¼a,½a,∞→(420)
assert.deepEqual(millerFromIntercepts(4, 1, 1), [1, 4, 4]);
assert.deepEqual(millerFromIntercepts(-2, -2, 2), [-1, -1, 1]);
assert.deepEqual(millerFromIntercepts(0.25, 0.5, Infinity), [4, 2, 0]);
// 只通分不约分：(220) 与 (110) 平行但是另一族面
assert.deepEqual(millerFromIntercepts(0.5, 0.5, Infinity), [2, 2, 0]);
assert.deepEqual(millerFromIntercepts(4, 4, 4), [1, 1, 1]);
assert.deepEqual(millerFromIntercepts(2, 2, Infinity), [1, 1, 0]);
assert.deepEqual(directionIndex({ x: 0, y: 0, z: 0 }, { x: 0.5, y: 0.5, z: 0 }), [1, 1, 0], '方向指数才约分');
assert.deepEqual(millerFromIntercepts(2, 3, 6), [3, 2, 1]);
assert.deepEqual(millerFromIntercepts(1, -1, Infinity), [1, -1, 0]);
assert.equal(millerFromIntercepts(0, 1, 1), null, '过原点的晶面没有截距');
assert.deepEqual(interceptsFromMiller(1, 0, 2), [1, Infinity, 0.5]);
assert.deepEqual(directionIndex({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }), [1, 0, 0], '[200] 约成 [100]');
assert.deepEqual(directionIndex({ x: 0.5, y: 0.5, z: 0.5 }, { x: 1.5, y: -0.5, z: 1.5 }), [1, -1, 1]);
assert.deepEqual(canonical([-1, -1, 1]), [1, 1, -1]);
assert.deepEqual(canonical([0, -2, 1]), [0, 2, -1]);

// ---------- 等效族 ----------
const count = (t) => signedPermutations(t).length;
assert.equal(count([1, 0, 0]), 6);
assert.equal(count([1, 1, 0]), 12);
assert.equal(count([1, 1, 1]), 8);
assert.equal(count([2, 1, 0]), 24);
assert.equal(count([2, 1, 1]), 24);
assert.equal(count([3, 2, 1]), 48);
assert.equal(count([2, 2, 0]), 12);
assert.deepEqual(planeOrientations([1, 0, 0]).length, 3, '笔记：{100} 3 个等效面');
assert.equal(planeOrientations([1, 1, 0]).length, 6, '笔记：{110} 6 个等效面');
assert.equal(planeOrientations([1, 1, 1]).length, 4, '笔记：{111} 4 个等效面');
assert.equal(planeOrientations([2, 1, 0]).length, 12);
assert.equal(planeOrientations([3, 2, 1]).length, 24);

// ---------- 单形多面体 ----------
const cube = familyForm([1, 0, 0]);
assert.equal(cube.V.length, 8); assert.equal(cube.E.length, 12); assert.equal(cube.faces.length, 6);
close(cube.volume, 8); assert.equal(cube.euler, 2);
const rd = familyForm([1, 1, 0]);
assert.equal(rd.V.length, 14); assert.equal(rd.E.length, 24); assert.equal(rd.faces.length, 12);
close(rd.volume, 4 * Math.SQRT2, 1e-9); assert.equal(rd.euler, 2); // 内接立方体 2√2 + 6 个四棱锥 2√2
const oct = familyForm([1, 1, 1]);
assert.equal(oct.V.length, 6); assert.equal(oct.E.length, 12); assert.equal(oct.faces.length, 8);
close(oct.volume, 4 * Math.sqrt(3), 1e-9); assert.equal(oct.euler, 2); // 面心距为 1 → 顶点在 ±√3，体积 (4/3)·(√3)³
for (const t of [[1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 0], [2, 1, 1], [3, 1, 0]]) {
  const p = familyForm(t);
  assert.equal(p.faces.length, signedPermutations(t).length, `面数 = 带符号排列数 ${t}`);
  assert.equal(p.euler, 2, `欧拉公式 ${t}`);
  // 凸多面体的每一张面至少 3 条边；每条棱恰好被两张面共用
  const uses = new Map();
  p.faces.forEach((f) => f.idx.forEach((a, i) => { const b = f.idx[(i + 1) % f.idx.length]; const k = Math.min(a, b) + ',' + Math.max(a, b); uses.set(k, (uses.get(k) || 0) + 1); }));
  assert.equal(uses.size, p.E.length, `${t} 面上的棱与棱表一致`);
  assert.ok([...uses.values()].every((n) => n === 2), `${t} 每条棱被两张面共用`);
}
// 每张面的法向确实平行于它的指数
oct.faces.forEach((f) => { const [h, k, l] = f.hkl; close(f.normal.x * h + f.normal.y * k + f.normal.z * l, Math.hypot(h, k, l), 1e-9); }); // 单位法向 · (hkl) = |hkl|，即法向平行于指数

// ---------- 晶面与方盒的交集 ----------
const tri = planeInBox(1, 1, 1, 1, 0, 1);
assert.equal(tri.length, 3);
for (const q of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) assert.ok(tri.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-9), `(111) 过 ${q}`);
assert.equal(planeInBox(1, 1, 0, 1, 0, 1).length, 4, '(110) 面对角矩形');
assert.equal(planeInBox(1, 0, 0, 1, 0, 1).length, 4, '(100) 是晶胞的一个面');
assert.equal(planeInBox(1, 1, 1, 4, 0, 4).length, 3);
assert.equal(planeInBox(1, 1, 1, 5, 0, 1).length, 0, '方盒外的晶面不相交');
// 独立核对：(hkl) 多边形的每个顶点都满足平面方程，且在盒内
planeInBox(2, 1, 0, 2, 0, 2).forEach((p) => { close(2 * p[0] + p[1], 2, 1e-7); assert.ok(p.every((x) => x > -1e-7 && x < 2 + 1e-7)); });

// ---------- 面间距与面密度（独立手算值，单位 1/a²） ----------
close(dhklCubic(1, 1, 1), 1 / Math.sqrt(3));
const PD = {
  sc: [[1, 1 / Math.SQRT2, 1 / Math.sqrt(3)]],
  bcc: [[1, Math.SQRT2, 1 / Math.sqrt(3)]],
  fcc: [[2, Math.SQRT2, 4 / Math.sqrt(3)]]
};
//       SC：角点都在面上        BCC：体心只落在 (110) 上        FCC：四个原子里能落几个见下
[['fcc', [1, 0, 0], 2], ['fcc', [1, 1, 0], 2], ['fcc', [1, 1, 1], 4], ['bcc', [1, 0, 0], 1], ['bcc', [1, 1, 0], 2], ['sc', [1, 1, 1], 1]]
  .forEach(([type, hkl, n]) => assert.equal(planarDensity(type, ...hkl).eligible, n, `${type} (${hkl}) 面上原子数`));
[['sc', [1, 0, 0], [1, 1, 0], [1, 1, 1]], ['bcc', [1, 0, 0], [1, 1, 0], [1, 1, 1]], ['fcc', [1, 0, 0], [1, 1, 0], [1, 1, 1]]]
  .forEach(([type, ...fams], ti) => fams.forEach((hkl, fi) => close(planarDensity(type, ...hkl).value, PD[type][0][fi], 1e-9)));
close(planarDensity('fcc', 2, 0, 0).value, 2); // (200) 与 (100) 同族，面密度相同
// 最密面：SC (100)、BCC (110)、FCC (111)
const densest = (type) => [[1, 0, 0], [1, 1, 0], [1, 1, 1]].sort((a, b) => planarDensity(type, ...b).value - planarDensity(type, ...a).value)[0];
assert.deepEqual(densest('sc'), [1, 0, 0]); assert.deepEqual(densest('bcc'), [1, 1, 0]); assert.deepEqual(densest('fcc'), [1, 1, 1]);
// 晶胞被切出的那块面：逐个数原子，和上面的公式是两个独立算法。
// 教材里的数法：FCC (111) 三角形 = 3×⅙（三个角）+ 3×½（三条边上的面心）= 2 个；BCC (110) 矩形 = 4×¼ + 1 个体心 = 2 个
const PATCH = [
  ['sc', [1, 0, 0], [[0.25, 4]]], ['sc', [1, 1, 0], [[0.25, 4]]], ['sc', [1, 1, 1], [[1 / 6, 3]]],
  ['bcc', [1, 0, 0], [[0.25, 4]]], ['bcc', [1, 1, 0], [[0.25, 4], [1, 1]]], ['bcc', [1, 1, 1], [[1 / 6, 3]]],
  ['fcc', [1, 0, 0], [[0.25, 4], [1, 1]]], ['fcc', [1, 1, 0], [[0.25, 4], [0.5, 2]]], ['fcc', [1, 1, 1], [[1 / 6, 3], [0.5, 3]]]
];
PATCH.forEach(([type, hkl, shares]) => {
  const p = planarPatch(type, ...hkl), tally = new Map();
  p.atoms.filter((x) => x.inTile).forEach((x) => tally.set(x.share, (tally.get(x.share) || 0) + 1));
  assert.deepEqual([...tally.entries()].sort((a, b) => a[0] - b[0]), shares, `${type} (${hkl}) 面上原子的份额`);
  assert.ok(p.consistent, `${type} (${hkl}) 逐块数的结果与 planarDensity 吻合`);
  close(p.count / p.area, planarDensity(type, ...hkl).value, 1e-9);
  // 份额 = 1 / 共用这个原子的块数
  p.atoms.filter((x) => x.inTile).forEach((x) => assert.ok(Number.isInteger(1 / x.share)));
});
close(planarPatch('sc', 1, 1, 1).area, Math.sqrt(3) / 2, 1e-9); // 三个角点到面心等距的正三角形
close(planarPatch('sc', 1, 1, 0).area, Math.SQRT2, 1e-9);
close(planarPatch('sc', 1, 0, 0).area, 1, 1e-9);
// 五个晶面族 × 三种结构：两种算法不吻合时（切出的块不等大）必须如实标出，页面才不会拿错的算式去教人
for (const type of ['sc', 'bcc', 'fcc']) for (const hkl of [[1, 0, 0], [1, 1, 0], [1, 1, 1], [2, 1, 0], [2, 1, 1]]) {
  const p = planarPatch(type, ...hkl);
  assert.equal(p.consistent, Math.abs(p.count / p.area - planarDensity(type, ...hkl).value) < 1e-7, `${type} (${hkl}) consistent 标记如实`);
}

// ---------- WS 原胞（三维） ----------
// 对应关系以实算为准：SC → 立方体；BCC → 截角八面体；FCC → 菱形十二面体（曾把后两者记反）
const shape = (p) => `${p.V.length}/${p.E.length}/${p.faces.length}`;
assert.equal(shape(wsCell('sc', 1)), '8/12/6', 'SC → 立方体');
close(wsCell('sc', 1).volume, 1);
assert.equal(shape(wsCell('bcc', 1)), '6/12/8', 'BCC 只请最近邻 → 还是八面体，体积偏大');
close(wsCell('bcc', 1).volume, 0.5625, 1e-9); // 顶点在 ±¾ 处的八面体：(4/3)·(3/4)³
assert.equal(shape(wsCell('bcc', 2)), '24/36/14', 'BCC 请到第二壳 → 截角八面体（8 个六边形面 + 6 个正方形面）');
assert.deepEqual(wsCell('bcc', 2).faces.reduce((acc, f) => { acc[f.shell] = (acc[f.shell] || 0) + 1; return acc; }, {}), { 1: 8, 2: 6 });
close(wsCell('bcc', 2).volume, 0.5, 1e-9);
assert.equal(shape(wsCell('fcc', 1)), '14/24/12', 'FCC 只请最近邻 → 菱形十二面体');
close(wsCell('fcc', 1).volume, 0.25, 1e-9);
['sc', 'bcc', 'fcc'].forEach((t) => {
  const done = t === 'bcc' ? 2 : 1; // BCC 要两个壳层才围拢，SC/FCC 一个就够
  for (let n = 1; n <= 4; n += 1) assert.equal(wsCell(t, n).euler, 2, `${t} 第 ${n} 壳后欧拉公式`);
  // 再往外请邻居不再改变形状：WS 原胞已经围拢，体积恒等于原胞体积
  assert.equal(shape(wsCell(t, 4)), shape(wsCell(t, done)), `${t} 更远的邻矢不再切割`);
  close(wsCell(t, 4).volume, { sc: 1, bcc: 0.5, fcc: 0.25 }[t], 1e-9);
});
// 与 crystal-model 里倒空间的 WS 构造互相印证：BCC 的倒格子是 FCC（WS 胞 = 菱形十二面体），反之亦然
assert.equal(brillouinZone('bcc', 1).V.length, wsCell('fcc', 1).V.length, 'BCC 的布里渊区 = 菱形十二面体');
assert.equal(brillouinZone('fcc', 1).V.length, wsCell('bcc', 2).V.length, 'FCC 的布里渊区 = 截角八面体');
assert.equal(brillouinZone('sc', 1).V.length, wsCell('sc', 1).V.length);
// 壳层：最近邻个数 = 配位数
assert.equal(latticeShells('sc')[0].vectors.length, 6);
assert.equal(latticeShells('bcc')[0].vectors.length, 8);
assert.equal(latticeShells('fcc')[0].vectors.length, 12);

// ---------- WS 构造（二维） ----------
const tri6 = ws2D('triangular', 1);
assert.equal(tri6.pts.length, 6, '三角格子 → 六边形');
close(tri6.area, Math.sqrt(3) / 2);
assert.equal(ws2D('square', 1).pts.length, 4, '正方格子 → 正方形');
close(ws2D('square', 1).area, 1);
assert.equal(ws2D('rectangular', 1).closed, false, '只请两个邻居还围不拢');
assert.equal(ws2D('rectangular', 2).pts.length, 4);
close(ws2D('rectangular', 2).area, 2);
// 第三壳的中垂线恰好穿过长方形的角（相切）：不能多出顶点
assert.equal(ws2D('rectangular', 3).pts.length, 4);
close(ws2D('rectangular', 3).area, 2);
for (const name of ['triangular', 'square', 'rectangular']) {
  for (let n = 1; n <= 5; n += 1) {
    const r = ws2D(name, n);
    if (r.closed) assert.ok(Math.abs(r.area - (name === 'rectangular' ? 2 : name === 'square' ? 1 : Math.sqrt(3) / 2)) < 1e-9, `${name} 第 ${n} 壳面积守恒`);
  }
}

// ---------- 原胞手术台 ----------
const V3 = (a, b, c) => [a, b, c].map(([x, y, z]) => ({ x, y, z }));
const rSc = cellReport('sc', V3([1, 0, 0], [0, 1, 0], [0, 0, 1]));
assert.ok(rSc.isPrimitive); close(rSc.volume, 1); close(rSc.latticePoints, 1);
assert.deepEqual(rSc.points.map((q) => q.weight), Array(8).fill(1 / 8), 'SC 晶胞：8 个角点各算 1/8');
const rBcc = cellReport('bcc', V3([1, 0, 0], [0, 1, 0], [0, 0, 1]));
assert.ok(!rBcc.isPrimitive); close(rBcc.volume, 1); close(rBcc.latticePoints, 2, 1e-9);
assert.deepEqual(rBcc.points.map((q) => q.weight).sort((a, b) => a - b), [...Array(8).fill(0.125), 1], 'BCC 晶胞：8×⅛ + 1 个体心');
const rBccP = cellReport('bcc', V3([-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5]));
assert.ok(rBccP.isPrimitive); close(rBccP.volume, 0.5); close(rBccP.latticePoints, 1);
// 基矢不唯一：换一组也是原胞
const rBccAlt = cellReport('bcc', V3([1, 0, 0], [0, 1, 0], [0.5, 0.5, 0.5]));
assert.ok(rBccAlt.isPrimitive); close(rBccAlt.volume, 0.5);
assert.notEqual(cellKey(V3([-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5])), cellKey(V3([1, 0, 0], [0, 1, 0], [0.5, 0.5, 0.5])));
assert.equal(cellKey(V3([1, 0, 0], [0, 1, 0], [0.5, 0.5, 0.5])), cellKey(V3([0, -1, 0], [-0.5, -0.5, -0.5], [1, 0, 0])), '换顺序、整体取反算同一个');
// 端点不在格点上：不是合法的晶胞
const rBad = cellReport('bcc', V3([1, 0, 0], [0, 1, 0], [0.5, 0.5, 0]));
assert.deepEqual(rBad.isLatticeVector, [true, true, false]); assert.ok(!rBad.isPrimitive);
const rFcc = cellReport('fcc', V3([1, 0, 0], [0, 1, 0], [0, 0, 1]));
close(rFcc.volume, 1); close(rFcc.latticePoints, 4, 1e-9);
assert.deepEqual(rFcc.points.map((q) => q.weight).sort((a, b) => a - b), [...Array(8).fill(0.125), ...Array(6).fill(0.5)], 'FCC 晶胞：8×⅛ + 6×½');
const rFccP = cellReport('fcc', V3([0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0]));
assert.ok(rFccP.isPrimitive); close(rFccP.volume, 0.25); close(rFccP.latticePoints, 1);
const rFlat = cellReport('fcc', V3([1, 0, 0], [0, 1, 0], [0.5, 0.5, 0]));
assert.ok(rFlat.degenerate); close(rFlat.volume, 0);
// 份额求和与体积比一致（格矢情形下恒为整数）
for (const [bravais, vecs] of [
  ['bcc', V3([1, 1, 0], [1, -1, 0], [0, 0, 1])], ['bcc', V3([1, 0, 0], [-0.5, 0.5, 0.5], [0.5, 0.5, -0.5])],
  ['fcc', V3([1, 1, 0], [0, 0, 1], [0, 0.5, 0.5])], ['sc', V3([1, 1, 0], [-1, 1, 0], [0, 0, 1])]
]) {
  const r = cellReport(bravais, vecs);
  assert.ok(r.allLattice && r.isIntegerCells, '格矢围出的体积一定是原胞的整数倍');
  close(r.latticePoints, r.ratio, 1e-9);
}

// ---------- 半空间交集的退化情形 ----------
const strip = halfSpacePolyhedron([{ n: { x: 1, y: 0, z: 0 }, d: 1 }, { n: { x: -1, y: 0, z: 0 }, d: 1 }]);
assert.equal(strip.V.length, 0, '两个平行面围不出多面体');

// ---------- 画图几何与看图报数题池 ----------
const para = parallelepiped(V3([1, 0, 0], [0, 1, 0], [0, 0, 1]));
assert.equal(para.V.length, 8); assert.equal(para.E.length, 12); assert.equal(para.faces.length, 6);
const pc = para.V.reduce((s, q) => ({ x: s.x + q.x / 8, y: s.y + q.y / 8, z: s.z + q.z / 8 }), { x: 0, y: 0, z: 0 });
assert.ok(para.faces.every((f) => (f.center.x - pc.x) * f.normal.x + (f.center.y - pc.y) * f.normal.y + (f.center.z - pc.z) * f.normal.z > 0), '面的法向一律朝外');
close(para.faces.reduce((s, f) => s + polygonArea(f.idx.map((i) => para.V[i])), 0), 6, 1e-9); // 单位立方体的表面积
const fmtKey = (t) => t.join(',');
const pool = readablePlanes().map((p) => fmtKey(p.hkl));
assert.deepEqual(pool.sort(), ['0,0,1', '0,1,0', '0,1,1', '1,0,0', '1,0,1', '1,1,-1', '1,1,0', '1,1,1', '1,-1,1'].sort(), '题池：9 族能在立方体内切出整块面的晶面');
assert.ok(!pool.includes('1,-1,0') && !pool.includes('1,-1,-1'), '只截到一条棱的晶面不进题池');
assert.equal(readableDirections().length, 26, '26 个 ±1/0 方向');
close(polygonArea(readablePlanes().find((p) => p.hkl.join() === '1,1,1').poly.map((q) => ({ x: q[0], y: q[1], z: q[2] }))), Math.sqrt(3) / 2, 1e-9); // (111) 正三角形

console.log('solid-model: 全部断言通过');
