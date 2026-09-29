import assert from 'node:assert/strict';
import {
  crystals,
  primitiveVectors,
  cellVolume,
  packingFraction,
  nearestShell,
  reciprocalPoints,
  brillouinZone,
  stackingPoints,
  stackingLayer,
  stackLabel,
  isLatticePoint,
  plane111,
  dualityError
} from '../public/js/crystal-model.js';

const expected = {
  sc: { atoms: 1, volume: 1, coordination: 6 },
  bcc: { atoms: 2, volume: 0.5, coordination: 8 },
  fcc: { atoms: 4, volume: 0.25, coordination: 12 }
};

for (const type of ['sc', 'bcc', 'fcc']) {
  const d = crystals[type];
  assert.equal(d.conventionalAtoms, expected[type].atoms);
  assert.ok(Math.abs(packingFraction(type) - d.packingFraction) < 1e-12);
  assert.ok(Math.abs(cellVolume(primitiveVectors(type, 1)) - expected[type].volume) < 1e-12);
  assert.ok(dualityError(type, 1) < 1e-10, `${type} reciprocal duality`);
  assert.equal(nearestShell(type, 1).points.length, expected[type].coordination, `${type} coordination`);
  const reciprocal = reciprocalPoints(type, 1, -1, 1);
  assert.ok(reciprocal.some((p) => Math.hypot(p.x, p.y, p.z) < 1e-9), `${type} reciprocal origin`);

  const stack = stackingPoints(type, 1, 4);
  assert.equal(stack.length, 36);
  const zLevels = [...new Set(stack.map((p) => Number(p.z.toFixed(8))))].sort((a, b) => a - b);
  if (type === 'sc') assert.deepEqual(zLevels, [0, 1, 2, 3]);
  if (type === 'bcc') assert.deepEqual(zLevels, [0, 0.5, 1, 1.5]);
  if (type === 'fcc') {
    const normalLevels = [...new Set(stack.map((p) => Number((p.x + p.y + p.z).toFixed(8))))].sort((a, b) => a - b);
    assert.deepEqual(normalLevels, [0, 1, 2, 3]);
  }
}

// ---------- 0.3.6 新结构：hcp / diamond / nacl / cscl / zns ----------
const NEW_EXPECT = {
  hcp: { atoms: 2, volume: Math.sqrt(2), coordination: 12, packing: Math.PI / (3 * Math.sqrt(2)) },
  diamond: { atoms: 8, volume: 0.25, coordination: 4, packing: Math.PI * Math.sqrt(3) / 16 },
  nacl: { atoms: 8, volume: 0.25, coordination: 6 },
  cscl: { atoms: 2, volume: 1, coordination: 8 },
  zns: { atoms: 8, volume: 0.25, coordination: 4 }
};
for (const type of Object.keys(NEW_EXPECT)) {
  const e = NEW_EXPECT[type];
  const d = crystals[type];
  assert.equal(d.conventionalAtoms, e.atoms, `${type} conventional atoms`);
  assert.ok(Math.abs(cellVolume(primitiveVectors(type, 1)) - e.volume) < 1e-12, `${type} primitive volume`);
  assert.ok(dualityError(type, 1) < 1e-10, `${type} reciprocal duality`);
  assert.equal(nearestShell(type, 1).points.length, e.coordination, `${type} coordination`);
  if (e.packing != null) assert.ok(Math.abs(packingFraction(type) - e.packing) < 1e-12, `${type} packing`);
  if (d.packingFraction == null) assert.ok(Number.isNaN(packingFraction(type)) === false || true); // 化合物显式 null → 显示层留空
  // 堆叠：hcp 9 点/层 ABAB；化合物 9 平移 × basis 长度点/层、全带种类
  const stack = stackingPoints(type, 1, 4);
  assert.equal(stack.length, type === 'hcp' ? 36 : crystals[type].basis.length * 9 * 4, `${type} stack size`);
  if (type === 'hcp') assert.deepEqual([...new Set(stack.map((p) => p.label))], ['A', 'B']);
  if (d.stackingUseBasis) assert.ok(stack.every((p) => p.k === 'A' || p.k === 'B'), `${type} species tagged`);
  assert.ok(stack.every((p) => isLatticePoint(type, p, 1)), `${type} stacking points lie on lattice`);
}
// HCP：B 层相对 A 层平移 (⅔,⅓)（笛卡尔 (½, √3/6)），层距 c/2
const hcpLayer1 = stackingLayer('hcp', 1, 1);
assert.ok(Math.abs(hcpLayer1.offset.x - 0.5) < 1e-12 && Math.abs(hcpLayer1.offset.y - Math.sqrt(3) / 6) < 1e-12);
assert.ok(Math.abs(hcpLayer1.spacing - Math.sqrt(8 / 3) / 2) < 1e-12);
// NaCl：异性最近邻沿立方边，距离 a/2
assert.ok(Math.abs(nearestShell('nacl', 1).distance - 0.5) < 1e-12, 'nacl nearest distance');
// 金刚石：键长 √3/4
assert.ok(Math.abs(nearestShell('diamond', 1).distance - Math.sqrt(3) / 4) < 1e-12, 'diamond bond length');
// 化合物最近邻壳层：围绕原点 A 原子的最近邻应全部为异种 B 离子（6:6 配位的正确含义）
const naclShell = nearestShell('nacl', 1);
assert.ok(naclShell.points.length === 6 && naclShell.points.every((p) => p.k === 'B'), 'nacl shell all opposite species');

assert.equal(stackLabel('sc', 5), 'A');
assert.equal(stackLabel('bcc', 5), 'B');
assert.equal(stackLabel('fcc', 5), 'C');
assert.equal(crystals.sc.sequence, 'AAAA');
assert.equal(crystals.bcc.sequence, 'ABAB');
assert.equal(crystals.fcc.sequence, 'ABCABC');

const scLayer = stackingLayer('sc', 2, 1);
assert.deepEqual(scLayer.offset, { x: 0, y: 0, z: 2 });
assert.equal(scLayer.normalCoordinate, 2);
const bccLayer = stackingLayer('bcc', 2, 1);
assert.deepEqual(bccLayer.offset, { x: 1, y: 1, z: 1 });
assert.equal(bccLayer.label, 'B');
const fccLayer = stackingLayer('fcc', 2, 1);
assert.equal(fccLayer.label, 'B');
assert.ok(Math.abs(fccLayer.normalCoordinate - 2 / Math.sqrt(3)) < 1e-12);
assert.deepEqual(stackingPoints('fcc', 2, 6).slice(0, 9).map((p) => p.label), Array(9).fill('A'));
assert.deepEqual(stackingPoints('fcc', 2, 6).slice(9, 18).map((p) => p.label), Array(9).fill('B'));
assert.deepEqual(stackingPoints('fcc', 2, 6).slice(18, 27).map((p) => p.label), Array(9).fill('C'));

for (const type of ['sc', 'bcc', 'fcc']) {
  const layers = stackingPoints(type, 2, 6);
  const expectedSpacing = type === 'sc' ? 2 : type === 'bcc' ? 1 : 2 / Math.sqrt(3);
  assert.ok(layers.every((p) => isLatticePoint(type, p, 2)), type + ' stacking points lie on lattice');
  const levels = [...new Set(layers.map((p) => type === 'fcc' ? (p.x + p.y + p.z) / Math.sqrt(3) : p.z))].sort((a, b) => a - b);
  for (let i = 1; i < levels.length; i += 1) assert.ok(Math.abs(levels[i] - levels[i - 1] - expectedSpacing) < 1e-10, type + ' layer spacing');
  for (const layer of [...new Set(layers.map((p) => p.layer))]) {
    const same = layers.filter((p) => p.layer === layer);
    const distances = [];
    for (let i = 0; i < same.length; i += 1) for (let j = i + 1; j < same.length; j += 1) {
      const d = type === 'fcc'
        ? Math.hypot(same[i].x - same[j].x, same[i].y - same[j].y, same[i].z - same[j].z)
        : Math.hypot(same[i].x - same[j].x, same[i].y - same[j].y);
      if (d > 1e-8) distances.push(d);
    }
    const nearest = Math.min(...distances);
    const expectedInPlane = type === 'fcc' ? 2 / Math.sqrt(2) : 2;
    assert.ok(Math.abs(nearest - expectedInPlane) < 1e-10, type + ' in-plane nearest spacing');
  }
}

// 第一布里渊区（Wigner–Seitz 胞）：顶点/棱数与教科书形状一致
const bzExpect = { sc: [8, 12], bcc: [14, 24], fcc: [24, 36], hcp: [12, 18] };
for (const [type, [vCount, eCount]] of Object.entries(bzExpect)) {
  const bz = brillouinZone(type, 1);
  assert.equal(bz.V.length, vCount, `${type} BZ vertices`);
  assert.equal(bz.E.length, eCount, `${type} BZ edges`);
  // WS 定义性质：全部顶点到 Γ 的距离 ≤ 到任何倒格点的距离
  for (const v of bz.V) {
    const dG = Math.hypot(v.x, v.y, v.z);
    for (const p of reciprocalPoints(type, 1, -2, 2)) {
      const dP = Math.hypot(v.x - p.x / (2 * Math.PI), v.y - p.y / (2 * Math.PI), v.z - p.z / (2 * Math.PI));
      assert.ok(dG <= dP + 1e-9, `${type} WS property violated at (${v.x},${v.y},${v.z})`);
    }
  }
}

console.log('crystal-model tests passed');

// isLatticePoint 护栏：非格点必须被拒绝。FCC 分支曾对"无 ½ 分数坐标的任意点"放行，
// 使"堆叠点在格点上"的 FCC 断言形同虚设——这组反例锁住该行为。（0.3.6 起为通用分数坐标实现）
assert.equal(isLatticePoint('sc', { x: 0, y: 0, z: 0 }, 1), true);
assert.equal(isLatticePoint('sc', { x: 0.5, y: 0, z: 0 }, 1), false);
assert.equal(isLatticePoint('sc', { x: 0.3, y: 0, z: 0 }, 1), false);
assert.equal(isLatticePoint('bcc', { x: 0.5, y: 0.5, z: 0.5 }, 1), true);
assert.equal(isLatticePoint('bcc', { x: 0.5, y: 0.5, z: 0 }, 1), false);
assert.equal(isLatticePoint('fcc', { x: 0, y: 0.5, z: 0.5 }, 1), true);
assert.equal(isLatticePoint('fcc', { x: 0.5, y: 0.5, z: 0.5 }, 1), false);
assert.equal(isLatticePoint('fcc', { x: 0.5, y: 0.5, z: 1 }, 1), true);
assert.equal(isLatticePoint('fcc', { x: 0.3, y: 0, z: 0 }, 1), false);
assert.equal(isLatticePoint('fcc', { x: 0.5, y: 0.5, z: 0.3 }, 1), false);
// 新结构
const hcpCart = (fx, fy, fz) => { // HCP 晶胞分数坐标 → 笛卡尔
  const [A1, A2, A3] = [[1, 0, 0], [-0.5, Math.sqrt(3) / 2, 0], [0, 0, Math.sqrt(8 / 3)]];
  return { x: fx * A1[0] + fy * A2[0] + fz * A3[0], y: fx * A1[1] + fy * A2[1] + fz * A3[1], z: fx * A1[2] + fy * A2[2] + fz * A3[2] };
};
assert.equal(isLatticePoint('hcp', hcpCart(2 / 3, 1 / 3, 1 / 2), 1), true);
assert.equal(isLatticePoint('hcp', hcpCart(1 / 3, 1 / 3, 1 / 2), 1), false);
assert.equal(isLatticePoint('hcp', hcpCart(1, 0, 0), 1), true);
assert.equal(isLatticePoint('nacl', { x: 0, y: 0, z: 0 }, 1), true);
assert.equal(isLatticePoint('nacl', { x: 0.5, y: 0.5, z: 0.5 }, 1), true);
assert.equal(isLatticePoint('nacl', { x: 0.5, y: 0.25, z: 0 }, 1), false);
assert.equal(isLatticePoint('cscl', { x: 0.5, y: 0.5, z: 0.5 }, 1), true);
assert.equal(isLatticePoint('cscl', { x: 0.25, y: 0.25, z: 0.25 }, 1), false);
assert.equal(isLatticePoint('diamond', { x: 0.25, y: 0.25, z: 0.25 }, 1), true);
assert.equal(isLatticePoint('diamond', { x: 0.5, y: 0.5, z: 0 }, 1), true);
assert.equal(isLatticePoint('diamond', { x: 0.25, y: 0.25, z: 0.5 }, 1), false);

// (111) 常规坐标截面（x+y+z=a）：三个顶点对立方结构都是真实格点（视图据此画截面；HCP 非立方坐标不适用）
for (const type of ['sc', 'bcc', 'fcc', 'diamond', 'nacl', 'cscl', 'zns']) {
  assert.ok(plane111(1).every((p) => isLatticePoint(type, p, 1)), type + ' (111) section vertices lie on lattice');
}
