import assert from 'node:assert/strict';
import {
  crystals,
  primitiveVectors,
  cellVolume,
  packingFraction,
  nearestShell,
  reciprocalPoints,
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

console.log('crystal-model tests passed');

// isLatticePoint 护栏：非格点必须被拒绝。FCC 分支曾对"无 ½ 分数坐标的任意点"放行，
// 使"堆叠点在格点上"的 FCC 断言形同虚设——这组反例锁住该行为。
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

// (111) 常规坐标截面（x+y+z=a）：三个顶点对三种结构都必须是真实格点（视图据此画截面）
for (const type of ['sc', 'bcc', 'fcc']) {
  assert.ok(plane111(1).every((p) => isLatticePoint(type, p, 1)), type + ' (111) section vertices lie on lattice');
}
