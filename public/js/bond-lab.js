// bond-lab.js —— 固体的结合训练场（笔记第二章 p11–16）。
// 01 势能井：拖着原子走一遍 u(r)，松手看它滚回阱底，加外力把它拉断；
// 02 套构：把三种离子晶体拆成两套子格，数配位数；03 马德隆常数：亲手把 ±q/r 一层层加出来；
// 04 结合能：库仑项 + 排斥项 = 势阱；05 键的方向：金刚石的四面体与金属的密堆积；
// 06 负电性：周期表上的 x = 0.18(I + A)。所有数值由 bond-model.js 计算。
import { v, add, sub, mul, unit, norm, cross, dot, crystals, nearestShell } from './crystal-model.js?v=0.29.0';
import { resizeCanvas } from './canvas-util.js?v=0.29.0';
import { createCamera, attachOrbit, polygon, polyhedron, line, arrow, label, glowDot } from './draw3d.js?v=0.29.0';
import {
  pairPotential, stepPair, wallRadius, convertEnergy, IONIC_TYPES, ION_NAMES, ionBlock, madelungShells, madelungCubes, madelungEwald,
  sublattices, diamondBonds, ELEMENT_TABLE, trendExceptions, ionicCohesion
} from './bond-model.js?v=0.29.0';
import { addQuizRecord } from './quiz.js?v=0.29.0';
import { labTouch } from './notes-map.js?v=0.29.0';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const W = 880, H = 520;
const CYAN = '#76e3d1', AMBER = '#ffca7a', BLUE = '#8cb7ff', RED = '#ff8c91', PURPLE = '#bf9cff', INK = '#c4d3df';
const CUBE = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
const GROUPS = [1, 2, 13, 14, 15, 16, 17];
// 离子晶体结合能的三个预设：晶格常数 NaCl 5.64 Å、CsCl 4.123 Å、闪锌矿 5.409 Å，最近邻距离分别是 a/2、√3a/2、√3a/4；
// 玻恩指数统一取 8（NaCl 的常用值），另两种可以自己调
const EXACT = { nacl: madelungEwald('nacl'), cscl: madelungEwald('cscl'), zns: madelungEwald('zns') }; // 三种结构的精确马德隆常数
const ION_PRESETS = {
  nacl: { label: 'NaCl', mu: EXACT.nacl, z: 1, r0: 2.82, n: 8 },
  cscl: { label: 'CsCl', mu: EXACT.cscl, z: 1, r0: 3.57, n: 8 },
  zns: { label: 'ZnS', mu: EXACT.zns, z: 2, r0: 2.34, n: 8 }
};
const trim = (x, d = 3) => (Number.isInteger(x) ? String(x) : x.toFixed(d).replace(/0+$/, '').replace(/\.$/, '')).replace('-', '−');
const signed = (x, d = 3) => (x < 0 ? '−' : '+') + trim(Math.abs(x), d);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const state = {
  mode: 'well', cam: createCamera(), ctx: null, active: false,
  well: { m: 1, n: 8, pot: pairPotential(1, 8), r: 1.3, v: 0, pull: 0, F: 0, showF: true, dragging: false, broken: false },
  evIn: '7.3',
  lat: { type: 'nacl', explode: 0, cells: false, pick: null, nb: [] },
  mad: { method: 'shell', step: 1, timer: 0 },
  en: { ...ION_PRESETS.nacl, noRepel: false, coh: null, r: 2.82, v: 0, free: false, dragging: false, released: null },
  cov: { kind: 'diamond', tetra: true, angles: false, numbers: false },
  neg: { sel: 'Na', hover: null, pair: null, feedback: '' }
};

function background(ctx, title) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101e2d'); bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(151,184,205,.07)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui'; ctx.fillText(title, 18, 24);
}
// 正交投影：大块离子 / 原子阵列用透视会把角落放得过大，这里用不带透视的投影（照样能拖动转）
function ortho(cam, view) {
  const c = view.center;
  return (p) => { const r = cam.rot(sub(p, c)); return { x: view.cx + r.x * view.scale, y: view.cy - r.y * view.scale, z: r.z }; };
}
// 让一簇点正好铺满画布上的一块区域：以质心为中心，按旋转后的包围盒定缩放
function fitOrtho(cam, pts, cx, cy, w, h) {
  const c = pts.reduce((a, p) => add(a, mul(p, 1 / pts.length)), v());
  const rs = pts.map((p) => cam.rot(sub(p, c)));
  const ex = Math.max(...rs.map((r) => Math.abs(r.x))) || 1, ey = Math.max(...rs.map((r) => Math.abs(r.y))) || 1;
  return { center: c, cx, cy, scale: Math.min(w / (2 * ex), h / (2 * ey)) * cam.zoom };
}
const dist = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;

// ---------- 01 势能井 ----------
const WX0 = 90, WSX = 300, WRMAX = 2.3, WYA = 118; // 左原子位置、每 r₀ 多少像素、最多拉到几个 r₀、原子所在的纵坐标
const xOf = (r) => WX0 + r * WSX;
const yU = (u) => 486 - (u + 1.25) * 54; // 势能 → 纵坐标（显示范围 −1.25 到 2.5）
const yF = (f) => 350 - f * 44;
function statusText(w) {
  if (w.broken) return '断开了：外力超过了抗张强度，原子越拉越远，再也找不到平衡位置。点「放回平衡位置」重来。';
  if (w.dragging) return '正被抓着：往左挤是斥力，往右拉是引力。松手试试。';
  if (w.F > 0.001) return '被恒定外力拉着：原子停在新的平衡位置（f = −F），间距比 r₀ 大。';
  if (Math.abs(w.v) > 0.03) return '在阱底附近来回振动——晶体里的原子就是这样绕着平衡位置振动的。';
  return '静止在 r₀：势能最低，引力与斥力正好抵消。';
}
function drawWell(ctx) {
  const w = state.well, pot = w.pot, wall = wallRadius(pot), r = w.r, yA = WYA, xb = xOf(Math.min(r, WRMAX)); // 断开后飞出去的原子停在右边缘
  background(ctx, '势能井 · 拖动琥珀色原子，松手看它自己滚回阱底');
  line(ctx, { x: WX0, y: yA }, { x: xb, y: yA }, 'rgba(255,255,255,.14)', 1, [3, 5]);
  label(ctx, { x: (WX0 + xb) / 2, y: yA - 30 }, `间距 r = ${trim(r, 3)} r₀`, INK, -40, 0, '12px system-ui');
  glowDot(ctx, { x: WX0, y: yA }, 20, CYAN, 'rgba(118,227,209,.2)');
  glowDot(ctx, { x: xb, y: yA }, 20, AMBER, 'rgba(255,202,122,.24)');
  const f = pot.f(r), dir = f > 0 ? 1 : -1, len = Math.min(3, Math.abs(f)) * 40;
  if (Math.abs(f) > 0.01) {
    const a = { x: xb + dir * 26, y: yA }, b = { x: xb + dir * (26 + len), y: yA };
    arrow(ctx, a, b, f > 0 ? RED : BLUE, 2.4);
    label(ctx, { x: (a.x + b.x) / 2, y: yA + 31 }, f > 0 ? '斥力' : '引力', f > 0 ? RED : BLUE, -12, 0, '11px system-ui');
  }
  if (w.F > 0.001) {
    const lf = (w.F / pot.tensile) * 54;
    arrow(ctx, { x: xb + 22, y: yA + 40 }, { x: xb + 22 + lf, y: yA + 40 }, AMBER, 2);
    label(ctx, { x: xb - 98, y: yA + 44 }, `外力 ${(w.F / pot.tensile * 100).toFixed(0)}%`, '#ffe2b3', 4, 0, '11px system-ui');
  }
  if (w.broken) label(ctx, { x: xb - 150, y: yA - 30 }, '→ 断开了：原子越飞越远', RED, 0, 0, 'bold 12px system-ui');
  // 下半：势能曲线，横坐标与上面那对原子对齐
  ctx.save(); ctx.beginPath(); ctx.rect(40, 224, 820, 274); ctx.clip();
  [-1, 0, 1, 2].forEach((u) => line(ctx, { x: 44, y: yU(u) }, { x: 856, y: yU(u) }, u === 0 ? 'rgba(200,220,235,.22)' : 'rgba(151,184,205,.08)', 1, u === 0 ? [5, 6] : []));
  if (w.showF) {
    line(ctx, { x: 44, y: yF(0) }, { x: 856, y: yF(0) }, 'rgba(140,183,255,.2)', 1, [2, 5]);
    ctx.beginPath();
    for (let rr = wall + 0.01, first = true; rr <= WRMAX; rr += 0.006, first = false) { const y = yF(pot.f(rr)); if (first) ctx.moveTo(xOf(rr), y); else ctx.lineTo(xOf(rr), y); }
    ctx.setLineDash([5, 5]); ctx.strokeStyle = BLUE; ctx.lineWidth = 1.3; ctx.stroke(); ctx.setLineDash([]);
    label(ctx, { x: xOf(WRMAX) - 168, y: yF(0) - 8 }, '虚线：力 f = −du/dr', BLUE, 0, 0, '11px system-ui');
  }
  ctx.beginPath();
  for (let rr = wall + 0.005, first = true; rr <= WRMAX; rr += 0.005, first = false) { const y = yU(pot.u(rr)); if (first) ctx.moveTo(xOf(rr), y); else ctx.lineTo(xOf(rr), y); }
  ctx.strokeStyle = CYAN; ctx.lineWidth = 2.4; ctx.stroke();
  // 阱深：从 0 到最低点的落差
  const xb2 = xOf(1.44);
  line(ctx, { x: xb2, y: yU(0) }, { x: xb2, y: yU(-1) }, PURPLE, 1.4, [4, 4]);
  [0, -1].forEach((u) => line(ctx, { x: xb2 - 5, y: yU(u) }, { x: xb2 + 5, y: yU(u) }, PURPLE, 1.4));
  label(ctx, { x: xb2 + 10, y: yU(-0.5) }, '阱深', '#d7c5ff', 0, 4, '11px system-ui');
  // r₀、rₘ
  line(ctx, { x: xOf(1), y: yU(-1) - 8 }, { x: xOf(1), y: yF(0) - 6 }, 'rgba(118,227,209,.5)', 1, [3, 4]);
  label(ctx, { x: xOf(1) + 6, y: yF(0) - 18 }, 'r₀：势能最低，f = 0', CYAN, 0, 0, '11px system-ui');
  const rm = pot.rm, pm = { x: xOf(rm), y: yU(pot.u(rm)) };
  glowDot(ctx, pm, 4, PURPLE, 'rgba(191,156,255,.3)');
  label(ctx, { x: pm.x + 8, y: pm.y + 22 }, 'rₘ：切线最陡，引力最大', '#d7c5ff', 0, 0, '11px system-ui');
  // 此刻：原子对正下方的点，紫色切线的斜率就是 −f
  line(ctx, { x: xb, y: yA + 22 }, { x: xb, y: yU(pot.u(r)) }, 'rgba(255,202,122,.25)', 1, [2, 5]);
  const slope = (f * 54) / WSX, yb = yU(pot.u(r)); // 像素坐标 y 向下，斜率 = 54·f / 232
  line(ctx, { x: xb - 74, y: yb - slope * 74 }, { x: xb + 74, y: yb + slope * 74 }, PURPLE, 1.6);
  glowDot(ctx, { x: xb, y: yb }, 7, AMBER, 'rgba(255,202,122,.28)');
  ctx.restore();
  label(ctx, { x: 18, y: 44 }, '青线是势能 u(r)；琥珀点在此刻的位置，紫色切线的斜率就是 −f', INK, 0, 0, '12px system-ui');
  label(ctx, { x: 18, y: H - 12 }, `以 r₀ 为长度单位、阱深为能量单位：u(1) = −1，f(1) = 0，切线越陡受力越大`, '#93a8ba', 0, 0, '12px system-ui');
}
function updateWellPanel() {
  const w = state.well, pot = w.pot;
  $('#wellR').textContent = `${trim(w.r, 3)} r₀`;
  $('#wellU').textContent = trim(pot.u(w.r), 3);
  $('#wellF').textContent = signed(pot.f(w.r), 3);
  $('#wellRm').textContent = `${trim(pot.rm, 3)} r₀`;
  $('#wellTensile').textContent = trim(pot.tensile, 3);
  $('#wellState').textContent = statusText(w);
  $('#bondMOut').textContent = String(w.m); $('#bondNOut').textContent = String(w.n); $('#bondPullOut').textContent = `${w.pull}%`;
}
function updateEvConverter() {
  const ev = Number(String(state.evIn).replace(/[−–]/g, '-'));
  const c = convertEnergy(ev);
  $('#bondEvOut').textContent = Number.isFinite(ev) && state.evIn.trim() !== ''
    ? `${trim(ev, 3)} eV/atom = ${c.kj.toFixed(1)} kJ/mol = ${c.kcal.toFixed(1)} kcal/mol`
    : '填一个数，比如 6.2。';
}

// ---------- 02 套构拆解 ----------
const LAT_R = { nacl: 2, cscl: 1.5, zns: 1.5 }; // 以参考原子为中心的方块半边长（以 a 为单位）
const latCache = new Map(), subCache = new Map();
const subOf = (type) => subCache.get(type) ?? subCache.set(type, sublattices(type)).get(type);
function latticeAtoms(type) {
  const def = crystals[type], R = LAT_R[type], out = [];
  for (let i = -3; i <= 2; i += 1) for (let j = -3; j <= 2; j += 1) for (let k = -3; k <= 2; k += 1) def.basis.forEach((b, bi) => {
    const p = v(b.x + i, b.y + j, b.z + k);
    if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= R + 1e-9) out.push({ p, k: def.basisKinds[bi] });
  });
  return out;
}
const atomsOf = (type) => latCache.get(type) ?? latCache.set(type, latticeAtoms(type)).get(type);
// 拆开时第二套子格沿「错开方向」整体平移：滑块拉满时两块刚好分开
const shiftOf = (type, s) => mul(unit(subOf(type).offset), s * (2 * LAT_R[type] + 0.35));
// 某个原子周围最近的异号离子（按未拆开时的坐标算）
function neighboursOf(type, atom) {
  const def = crystals[type], r0 = subOf(type).r0, other = atom.k === 'A' ? 'B' : 'A', out = [];
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) def.basis.forEach((b, bi) => {
    if (def.basisKinds[bi] !== other) return;
    const q = add(b, v(i, j, k));
    if (Math.abs(norm(sub(q, atom.p)) - r0) < 1e-6) out.push(q);
  });
  return out;
}
function boxWire(ctx, P, origin, color, dash) {
  const c = CUBE.map((q) => P(v(q[0] - 0.5 + origin.x, q[1] - 0.5 + origin.y, q[2] - 0.5 + origin.z)));
  EDGES.forEach(([a, b]) => line(ctx, c[a], c[b], color, 1.3, dash));
}
function drawLattice(ctx) {
  const L = state.lat, type = L.type, s = L.explode / 100, sb = subOf(type), shift = shiftOf(type, s); // sb：两套子格的信息
  background(ctx, `套构拆解 · ${IONIC_TYPES[type].label}：拖滑块把两套子格拆开，点一个原子数它的最近邻`);
  const atoms = atomsOf(type).map((a) => ({ a, p: a.k === 'B' ? add(a.p, shift) : a.p }));
  const view = fitOrtho(state.cam, atoms.map((x) => x.p), 440, 270, 790, 396), P = ortho(state.cam, view);
  const off = add(sb.offset, shift);
  if (L.cells) { boxWire(ctx, P, v(), 'rgba(118,227,209,.75)', [6, 5]); boxWire(ctx, P, off, 'rgba(255,202,122,.8)', [6, 5]); }
  else boxWire(ctx, P, v(), 'rgba(200,220,235,.45)', []);
  const pickAtom = L.pick, isNb = (x) => pickAtom && x.a.k !== pickAtom.k && L.nb.some((q) => dist(q, x.a.p));
  atoms.map((x) => ({ ...x, z: state.cam.rot(sub(x.p, view.center)).z })).sort((p, q) => p.z - q.z).forEach((x) => {
    if (pickAtom && x.a !== pickAtom && !isNb(x)) ctx.globalAlpha = 0.3; // 点了原子之后，无关的离子变暗，最近邻一眼可见
    glowDot(ctx, P(x.p), x.a === pickAtom ? 10 : isNb(x) ? 9 : 7, x.a.k === 'A' ? CYAN : AMBER, x.a.k === 'A' ? 'rgba(118,227,209,.18)' : 'rgba(255,202,122,.2)');
    ctx.globalAlpha = 1;
  });
  if (pickAtom) {
    const c0 = P(pickAtom.k === 'B' ? add(pickAtom.p, shift) : pickAtom.p);
    const otherB = pickAtom.k === 'A'; // A 的邻居是 B 子格，要跟着拆开的位移走
    L.nb.forEach((q) => line(ctx, c0, P(otherB ? add(q, shift) : q), '#eaf2f8', 2));
  }
  label(ctx, { x: 18, y: 44 }, s > 0.02 ? '拆开看：每一套自己都是完整的' + sb.a.name + '格子，原本互相穿在一起' : '点一个原子：白线连着它周围最近的异号离子', INK, 0, 0, '12px system-ui');
  label(ctx, { x: 18, y: H - 12 }, `青色 ${ION_NAMES[type][0]} 子格：${sb.a.name} · 琥珀 ${ION_NAMES[type][1]} 子格：${sb.b.name}`, '#93a8ba', 0, 0, '12px system-ui');
}
function updateLatticePanel() {
  const L = state.lat, type = L.type, sub = subOf(type), ions = ION_NAMES[type];
  $('#latFacts').innerHTML = `
    <div class="fact-row"><span>${ions[0]} 子格</span><strong>${sub.a.name}</strong></div>
    <div class="fact-row"><span>${ions[1]} 子格</span><strong>${sub.b.name}</strong></div>
    <div class="fact-row"><span>第二套相对第一套</span><strong>${IONIC_TYPES[type].offset}</strong></div>
    <div class="fact-row"><span>配位数</span><strong>${sub.cn} : ${sub.cn}</strong></div>
    <p class="control-help">${L.pick
      ? `你点的这个${L.pick.k === 'A' ? ions[0] : ions[1]}周围，最近有 <b style="color:var(--amber)">${L.nb.length}</b> 个${L.pick.k === 'A' ? ions[1] : ions[0]}（白线）。`
      : '在右边的晶体里点一个原子试试。'}</p>`;
  $('#latTable').innerHTML = `<table class="mini-table"><thead><tr><th>类型</th><th>子格</th><th>错开</th><th>配位</th></tr></thead><tbody>${['nacl', 'cscl', 'zns'].map((t) => {
    const s = subOf(t);
    return `<tr class="${t === type ? 'sel' : ''}"><td>${IONIC_TYPES[t].pair}</td><td>${s.a.name} × 2</td><td>${s.offsetDir}</td><td>${s.cn}</td></tr>`;
  }).join('')}</tbody></table><p class="control-help">三种都是复式格子：布拉维格子只有一套，另一套是它平移出来的。</p>`;
  $('#bondExplodeOut').textContent = `${L.explode}%`;
}

// ---------- 03 马德隆常数（NaCl） ----------
const MAD_IONS = ionBlock('nacl', 4).filter((i) => i.d > 1e-9);
const MAD_SHELLS = madelungShells('nacl', 8);
MAD_IONS.forEach((i) => { i.s = MAD_SHELLS.findIndex((s) => Math.abs(s.d - i.d) < 1e-6); });
const MAD_MU = madelungEwald('nacl');
const MAD_SERIES = { shell: MAD_SHELLS.map((s) => s.partial), cube: madelungCubes('nacl', 5, false).map((s) => s.partial), evjen: madelungCubes('nacl', 5, true).map((s) => s.partial) };
const MAD_TEXT = {
  shell: '一层层加：+6、−2.5、+2.1、−0.87……正负交替，部分和围着真值大幅摆动。Emersleben（1951）证明这样加下去并不收敛。',
  cube: '一整块一整块地加能收敛，但非常慢：加到第 5 块还差 0.1，加到第 12 块也还差 0.05。',
  evjen: 'Evjen 的办法：表面上的离子只算一半、棱上的算四分之一、角上的算八分之一，让每一块整体不带电。第 4 块起就稳在 1.7476。'
};
// 距离的写法：整数直接写，否则写成 √n
const fmtDist = (d) => Number.isInteger(d) ? `${d} r₀` : `√${Math.round(d * d)} r₀`;
const evjenWeight = (i, k) => [i.x, i.y, i.z].reduce((p, c) => p * (Math.abs(Math.abs(c) - k) < 1e-9 ? 0.5 : 1), 1);
function drawMadelung(ctx) {
  const M = state.mad, k = M.step, cube = M.method !== 'shell';
  background(ctx, '马德隆常数 · 以中间的 Na⁺ 为参考，把周围每个离子的 ±q/r 加起来');
  const view = { center: v(), cx: 236, cy: 274, scale: 33 * state.cam.zoom }, P = ortho(state.cam, view);
  if (cube) { // 当前这一块的边界
    const c = CUBE.map((q) => P(v(q[0] ? k : -k, q[1] ? k : -k, q[2] ? k : -k)));
    EDGES.forEach(([a, b]) => line(ctx, c[a], c[b], 'rgba(234,242,248,.5)', 1.2, [5, 4]));
  }
  const inside = (i) => cube ? i.m <= k + 1e-9 : i.s >= 0 && i.s < k, newest = (i) => cube ? i.m > k - 1 + 1e-9 : i.s === k - 1;
  MAD_IONS.map((i) => ({ i, z: state.cam.rot(i).z })).sort((p, q) => p.z - q.z).forEach(({ i }) => {
    const p = P(i), on = inside(i), hot = on && newest(i), w = M.method === 'evjen' && on ? evjenWeight(i, k) : 1;
    if (!on) { ctx.fillStyle = i.q > 0 ? 'rgba(255,202,122,.2)' : 'rgba(140,183,255,.2)'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill(); return; }
    glowDot(ctx, p, (hot ? 6 : 4.6) * (0.7 + 0.3 * w), i.q > 0 ? AMBER : BLUE, i.q > 0 ? 'rgba(255,202,122,.2)' : 'rgba(140,183,255,.2)');
    ctx.strokeStyle = i.q > 0 ? '#ffe2b3' : '#cfe0ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x - 3, p.y); ctx.lineTo(p.x + 3, p.y); if (i.q > 0) { ctx.moveTo(p.x, p.y - 3); ctx.lineTo(p.x, p.y + 3); } ctx.stroke();
  });
  glowDot(ctx, P(v()), 7, '#eaf2f8', 'rgba(234,242,248,.3)');
  label(ctx, { x: 18, y: 44 }, cube ? `第 ${k} 块：半边长 ${k} r₀ 的立方体里的离子${M.method === 'evjen' ? '（表面上的只算几分之一）' : '全部算'}` : `加到第 ${k} 层：距离 ≤ ${fmtDist(MAD_SHELLS[k - 1].d)}`, INK, 0, 0, '12px system-ui');
  label(ctx, { x: 18, y: H - 12 }, '白十字 Na⁺（参考）· 琥珀 + · 蓝 − ：亮的是已经加进去的', '#93a8ba', 0, 0, '12px system-ui');
  // 右侧：部分和一步一步怎么走
  const series = MAD_SERIES[M.method], N = series.length, lo0 = Math.min(...series, MAD_MU), hi0 = Math.max(...series, MAD_MU), pad = (hi0 - lo0) * 0.1 || 0.1;
  const lo = lo0 - pad, hi = hi0 + pad, X = (i) => 546 + (i * 296) / Math.max(1, N - 1), Y = (val) => 452 - ((val - lo) / (hi - lo)) * 366;
  const tick = [0.25, 0.5, 1, 2, 5, 10].find((t) => (hi - lo) / t <= 8) || 20;
  for (let val = Math.ceil(lo / tick) * tick; val <= hi; val += tick) {
    line(ctx, { x: 530, y: Y(val) }, { x: 862, y: Y(val) }, 'rgba(151,184,205,.08)', 1);
    label(ctx, { x: 524, y: Y(val) }, trim(val, 2), '#74889c', -4, 3, '9px system-ui');
  }
  line(ctx, { x: 530, y: Y(MAD_MU) }, { x: 862, y: Y(MAD_MU) }, CYAN, 1.4, [6, 5]);
  label(ctx, { x: 862, y: 500 }, `青色虚线：精确值 ${MAD_MU.toFixed(4)}（Ewald 求和）`, CYAN, -178, 0, '11px system-ui');
  ctx.strokeStyle = 'rgba(255,202,122,.28)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 5]); ctx.beginPath();
  series.forEach((val, i) => (i ? ctx.lineTo(X(i), Y(val)) : ctx.moveTo(X(i), Y(val))));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.2; ctx.beginPath();
  series.forEach((val, i) => { if (i >= k) return; (i ? ctx.lineTo(X(i), Y(val)) : ctx.moveTo(X(i), Y(val))); });
  ctx.stroke();
  series.forEach((val, i) => {
    const p = { x: X(i), y: Y(val) };
    glowDot(ctx, p, i === k - 1 ? 6.5 : 4, i < k ? AMBER : 'rgba(255,202,122,.4)', 'rgba(255,202,122,.2)');
    label(ctx, { x: p.x, y: 468 }, String(i + 1), '#74889c', -3, 0, '10px system-ui');
    if (i < k) label(ctx, p, trim(val, 2), i === k - 1 ? '#ffe2b3' : '#93a8ba', -12, i === k - 1 ? -10 : 10, `${i === k - 1 ? 'bold ' : ''}11px system-ui`);
  });
  label(ctx, { x: 534, y: 500 }, `累加 μ ≈ ${series[k - 1].toFixed(4)}${M.method === 'shell' ? '（层）' : '（块）'}`, '#eaf2f8', 0, 0, '12px system-ui');
}
function updateMadelungPanel() {
  const M = state.mad, k = M.step;
  $('#bondStepOut').textContent = `${k} / ${MAD_SERIES[M.method].length}`;
  $('#madRead').textContent = MAD_TEXT[M.method];
  $('#madExact').textContent = `NaCl ${EXACT.nacl.toFixed(6)} · CsCl ${EXACT.cscl.toFixed(6)} · ZnS ${EXACT.zns.toFixed(6)}`;
  if (M.method === 'shell') {
    $('#madTable').innerHTML = `<table class="mini-table"><thead><tr><th>层</th><th>距离</th><th>+</th><th>−</th><th>这一层</th><th>累加</th></tr></thead><tbody>${MAD_SHELLS.slice(0, k).map((s, i) =>
      `<tr class="${i === k - 1 ? 'sel' : ''}"><td>${i + 1}</td><td>${fmtDist(s.d)}</td><td>${s.plus || '—'}</td><td>${s.minus || '—'}</td><td>${signed(-s.term, 2)}</td><td>${trim(s.partial, 3)}</td></tr>`).join('')}</tbody></table>`;
  } else {
    const blocks = madelungCubes('nacl', 5, M.method === 'evjen');
    $('#madTable').innerHTML = `<table class="mini-table"><thead><tr><th>块</th><th>半边长</th><th>累加</th></tr></thead><tbody>${blocks.slice(0, k).map((b, i) =>
      `<tr class="${i === k - 1 ? 'sel' : ''}"><td>${i + 1}</td><td>${b.R} r₀</td><td>${trim(b.partial, 4)}</td></tr>`).join('')}</tbody></table>`;
  }
}

// ---------- 04 离子晶体的结合能 ----------
const X_EN = (r, r0) => 100 + ((r / r0 - 0.55) / 1.2) * 750;
const R_EN = (x, r0) => (0.55 + ((x - 100) / 750) * 1.2) * r0;
function stepEnergy() {
  const e = state.en, c = e.coh, h = 1e-4;
  const dU = e.noRepel ? (c.coulomb * e.r0) / (e.r * e.r) : (c.U(e.r + h) - c.U(e.r - h)) / (2 * h); // 去掉排斥项后只剩库仑项，一路把离子往里拉
  e.v = (e.v - dU * 1.5e-4) * 0.975;
  e.r += e.v;
  if (e.r < 0.56 * e.r0) { e.r = 0.56 * e.r0; e.v = Math.abs(e.v); }
  if (e.r > 1.74 * e.r0) { e.r = 1.74 * e.r0; e.v = -Math.abs(e.v); }
  if ((Math.abs(e.v) < 2e-5 && Math.abs(e.r - e.r0) < 2e-3) || Math.abs(e.v) < 1e-6) { e.v = 0; e.free = false; }
}
function drawEnergy(ctx) {
  const e = state.en, c = e.coh, r0 = e.r0, eb = c.Eb, n = e.n;
  const X = (r) => X_EN(r, r0), Y = (U) => 468 - ((U / eb + 1.25) / 2.75) * 404;
  background(ctx, `离子晶体的结合能 · ${e.noRepel ? '只剩库仑吸引' : '库仑吸引 + 短程排斥'}`);
  line(ctx, { x: 60, y: Y(0) }, { x: 862, y: Y(0) }, 'rgba(200,220,235,.24)', 1, [5, 6]);
  label(ctx, { x: 48, y: Y(0) }, '0', '#74889c', 0, 3, '10px system-ui');
  line(ctx, { x: 60, y: Y(-eb) }, { x: 862, y: Y(-eb) }, 'rgba(118,227,209,.3)', 1, [4, 6]);
  label(ctx, { x: 866, y: Y(-eb) }, '−E_b', CYAN, -28, 11, '11px system-ui');
  line(ctx, { x: X(r0), y: 56 }, { x: X(r0), y: Y(0) }, 'rgba(234,242,248,.25)', 1, [3, 5]);
  label(ctx, { x: X(r0), y: 488 }, 'r₀', '#eaf2f8', -8, 0, '11px system-ui');
  const rMin = 0.55 * r0, rMax = 1.75 * r0, Uc = (r) => -c.coulomb * r0 / r, Ur = (r) => (c.coulomb / n) * (r0 / r) ** n;
  const plot = (fn, color, dash, width) => {
    ctx.save(); ctx.beginPath(); ctx.rect(60, 56, 800, 414); ctx.clip();
    ctx.beginPath();
    for (let r = rMin, first = true; r <= rMax; r += r0 * 0.004, first = false) { const y = Y(fn(r)); if (first) ctx.moveTo(X(r), y); else ctx.lineTo(X(r), y); }
    ctx.setLineDash(dash); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.restore();
  };
  plot(Uc, AMBER, [6, 5], 1.6);
  if (!e.noRepel) { plot(Ur, BLUE, [6, 5], 1.6); plot((r) => Uc(r) + Ur(r), CYAN, [], 2.6); }
  else plot(Uc, CYAN, [], 2.6);
  glowDot(ctx, { x: X(r0), y: Y(-eb) }, 5, CYAN, 'rgba(118,227,209,.28)');
  const U = e.noRepel ? Uc(e.r) : Uc(e.r) + Ur(e.r);
  line(ctx, { x: X(e.r), y: Y(0) }, { x: X(e.r), y: Y(U) }, 'rgba(255,202,122,.4)', 1, [2, 4]);
  glowDot(ctx, { x: X(e.r), y: Y(U) }, 8, AMBER, 'rgba(255,202,122,.3)');
  label(ctx, { x: X(e.r) + 12, y: Y(U) - 10 }, `r = ${e.r.toFixed(2)} Å`, '#ffe2b3', 0, 0, 'bold 12px system-ui');
  label(ctx, { x: 18, y: 44 }, e.noRepel ? '去掉排斥项：势能一路下降，没有最低点——离子会一直挤下去' : '按住琥珀点左右拖，松手：它会滑回势能最低点，多余的能量放出来', INK, 0, 0, '12px system-ui');
  label(ctx, { x: 18, y: H - 12 }, `琥珀虚线 库仑项 −μz²e²/(4πε₀r) · 蓝色虚线 排斥项 B/rⁿ · 青线 合计（每摩尔化学式单元，含 2N_A 个离子）`, '#93a8ba', 0, 0, '12px system-ui');
}
function updateEnergyPanel() {
  const e = state.en, c = e.coh;
  $('#enFacts').innerHTML = `
    <div class="fact-row"><span>库仑项 μz²e²/(4πε₀r₀)</span><strong>${c.coulomb.toFixed(1)} kJ/mol</strong></div>
    <div class="fact-row"><span>排斥项（平衡时）</span><strong>${(c.coulomb / e.n).toFixed(1)} kJ/mol</strong></div>
    <div class="fact-row"><span>结合能 E_b = |U₀|</span><strong>${c.Eb.toFixed(1)} kJ/mol</strong></div>
    <div class="fact-row"><span>换成 eV</span><strong>${c.perPair_eV.toFixed(2)} eV</strong></div>
    <p class="control-help">排斥项在平衡时正好是库仑项的 1/n，所以 E_b = 库仑项 × (1 − 1/n) = 库仑项 × ${trim(1 - 1 / e.n, 4)}。笔记给的粗略值：离子晶体约 600 kJ/mol。</p>
    ${e.released !== null && !e.free ? `<p class="control-help">松手前 U = ${e.released.toFixed(0)} kJ/mol，滑回 r₀ 后是 −E_b = ${(-c.Eb).toFixed(0)}：放出了 ${(e.released + c.Eb).toFixed(0)} kJ/mol。</p>` : ''}`;
  $('#bondMuOut').textContent = e.mu.toFixed(4); $('#bondR0Out').textContent = e.r0.toFixed(2) + ' Å'; $('#bondBornNOut').textContent = String(e.n);
}
function syncEnergyControls() {
  const e = state.en;
  $('#bondMu').value = String(e.mu); $('#bondZ').value = String(e.z); $('#bondR0').value = String(e.r0); $('#bondBornN').value = String(e.n); $('#bondNoRepel').checked = e.noRepel;
  $$('#bondView [data-bond-ion]').forEach((b) => b.classList.toggle('active', b.dataset.bondIon === e.label));
}

// ---------- 05 键的方向 ----------
const COV = {
  diamond: { name: '金刚石（共价晶体）' }, fcc: { name: '铜 · 面心立方' }, bcc: { name: '铁 · 体心立方' }, hcp: { name: '六方密堆积' }
};
function covData(kind) {
  if (kind === 'diamond') { const d = diamondBonds(); return { nb: d.bonds.map((b) => mul(b, d.length)), len: d.length, angle: d.angle, angles: d.angles }; }
  const sh = nearestShell(kind);
  return { nb: sh.points, len: sh.distance };
}
function tetrahedron(nb) {
  const faces = [];
  for (let a = 0; a < 4; a += 1) for (let b = a + 1; b < 4; b += 1) for (let c = b + 1; c < 4; c += 1) {
    const center = mul(add(add(nb[a], nb[b]), nb[c]), 1 / 3);
    let normal = unit(cross(sub(nb[b], nb[a]), sub(nb[c], nb[a])));
    if (dot(normal, center) < 0) normal = mul(normal, -1); // 法向朝外
    faces.push({ idx: [a, b, c], center, normal });
  }
  return { V: nb, faces };
}
function drawCovalent(ctx) {
  const C = state.cov, d = covData(C.kind), diamond = C.kind === 'diamond';
  background(ctx, `键的方向 · ${COV[C.kind].name}：琥珀是中心原子，青色是它最近的邻居`);
  const view = { center: v(), cx: 440, cy: 266, scale: (150 / d.len) * state.cam.zoom }, P = (p) => state.cam.project(p, view);
  const pts = d.nb.map(P), centre = P(v());
  if (diamond && C.tetra) polyhedron(ctx, tetrahedron(d.nb), state.cam, view, () => ({ fill: 'rgba(118,227,209,.07)', stroke: 'rgba(118,227,209,.4)', width: 1, dash: [5, 5] }));
  d.nb.forEach((q, i) => line(ctx, centre, pts[i], diamond ? AMBER : 'rgba(118,227,209,.5)', diamond ? 2.6 : 1.4));
  if (C.angles && diamond) {
    for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) {
      const u = unit(add(unit(d.nb[i]), unit(d.nb[j]))), q = P(mul(u, d.len * 0.62));
      label(ctx, q, '109.5°', '#d7c5ff', -16, 4, '10px system-ui');
    }
  }
  d.nb.forEach((q, i) => {
    glowDot(ctx, pts[i], 11, CYAN, 'rgba(118,227,209,.22)');
    if (C.numbers) label(ctx, { x: pts[i].x + (pts[i].x - centre.x) * 0.2, y: pts[i].y + (pts[i].y - centre.y) * 0.2 }, String(i + 1), '#eaf2f8', -4, 4, 'bold 12px system-ui');
  });
  glowDot(ctx, centre, 13, AMBER, 'rgba(255,202,122,.28)');
  label(ctx, { x: 18, y: 44 }, diamond ? (C.angles ? '六个键角全部相等' : '四根键指向一个正四面体的四个角') : (C.numbers ? '数一数：中心原子周围有编号的原子有几个' : '点「给最近邻编号」再数'), INK, 0, 0, '12px system-ui');
  label(ctx, { x: 18, y: H - 12 }, diamond ? '青色虚线四面体：把四个邻居连起来' : COV[C.kind].name + ' · 金属键没有方向性', '#93a8ba', 0, 0, '12px system-ui');
}
function updateCovPanel() {
  const C = state.cov, d = covData(C.kind), diamond = C.kind === 'diamond';
  const layers = C.kind === 'hcp' ? [0, 1, -1].map((s) => d.nb.filter((p) => s === 0 ? Math.abs(p.z) < 1e-9 : Math.sign(p.z) === s).length) : null;
  $('#covFacts').innerHTML = `
    <div class="fact-row"><span>中心原子的最近邻（配位数）</span><strong>${d.nb.length}</strong></div>
    ${diamond ? `<div class="fact-row"><span>键角（四个邻居两两之间）</span><strong>${d.angle.toFixed(2)}°</strong></div>
      <div class="fact-row"><span>相等的键角个数</span><strong>${d.angles.length}</strong></div>` : ''}
    ${layers ? `<div class="fact-row"><span>同层 / 上一层 / 下一层</span><strong>${layers.join(' + ')}</strong></div>` : ''}
    <p class="control-help">${diamond
      ? '共价键有饱和性和方向性：每个碳原子只和 4 个最近邻成键，键角固定在 109.47°——所以金刚石的结构比较「空」。'
      : '金属的价电子被所有原子共有，键没有方向性和饱和性：原子能挤多近就挤多近，所以多是密堆积（配位数 12），体心立方稍松一些（8）。'}</p>
    ${diamond ? '' : '<p class="control-help"><button class="quiz-go" data-jump="lattice">→ 去晶格页看这些结构怎样堆叠</button></p>'}`;
}

// ---------- 06 负电性 ----------
const EN0 = { x: 50, y: 58, cw: 112, ch: 64, w: 104, h: 58 };
const EN_X = ELEMENT_TABLE.reduce((a, e) => (a.min = Math.min(a.min, e.x), a.max = Math.max(a.max, e.x), a), { min: Infinity, max: 0 });
const EN_EXC = new Set(trendExceptions('x').map((e) => e.to.sym));
const EN_EXC_TEXT = trendExceptions('x').map((e) => e.from.name + ' → ' + e.to.name).join('、'); // 总趋势里的例外，按数据实算
const cellOf = (e) => ({ x: EN0.x + GROUPS.indexOf(e.group) * EN0.cw, y: EN0.y + (e.period - 1) * EN0.ch });
const elAt = (x, y) => ELEMENT_TABLE.find((e) => { const c = cellOf(e); return x >= c.x && x <= c.x + EN0.w && y >= c.y && y <= c.y + EN0.h; });
const mix = (a, b, t) => Math.round(a + (b - a) * t).toString(16).padStart(2, '0');
// 负电性低 → 冷蓝，高 → 暖琥珀；文字颜色跟着底色走
function enColor(x) {
  const t = (x - EN_X.min) / (EN_X.max - EN_X.min), stops = [[20, 42, 62], [62, 74, 82], [224, 180, 106]];
  const [a, b, u] = t < 0.5 ? [stops[0], stops[1], t * 2] : [stops[1], stops[2], t * 2 - 1];
  return { bg: '#' + mix(a[0], b[0], u) + mix(a[1], b[1], u) + mix(a[2], b[2], u), fg: t > 0.66 ? '#1c1408' : '#eaf2f8', t };
}
function drawElectroneg(ctx) {
  const N = state.neg;
  background(ctx, '负电性 · x = 0.18 ×（电离能 + 电子亲和能）：点一个元素看它是怎么算出来的');
  GROUPS.forEach((g, i) => label(ctx, { x: EN0.x + i * EN0.cw + 38, y: 44 }, `${g} 族`, '#74889c', 0, 0, '10px system-ui'));
  arrow(ctx, { x: 80, y: 480 }, { x: 830, y: 480 }, 'rgba(118,227,209,.6)', 1.4);
  label(ctx, { x: 444, y: 470 }, '同一周期从左到右：电离能、负电性总体增大', INK, -132, 0, '12px system-ui');
  arrow(ctx, { x: 26, y: 84 }, { x: 26, y: 432 }, 'rgba(118,227,209,.6)', 1.4);
  ctx.save(); ctx.translate(14, 258); ctx.rotate(-Math.PI / 2); ctx.fillStyle = INK; ctx.font = '12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('同一族从上到下：总体减小', 0, 0); ctx.restore();
  ELEMENT_TABLE.forEach((e) => {
    const c = cellOf(e), col = enColor(e.x), inPair = N.pair && N.pair.includes(e), sel = e.sym === N.sel, hov = e.sym === N.hover;
    ctx.fillStyle = col.bg; ctx.beginPath(); ctx.roundRect(c.x, c.y, EN0.w, EN0.h, 6); ctx.fill();
    if (sel || hov || inPair) { ctx.strokeStyle = sel ? AMBER : inPair ? (N.pair[0] === e ? CYAN : PURPLE) : 'rgba(234,242,248,.5)'; ctx.lineWidth = sel || inPair ? 2.4 : 1; ctx.stroke(); }
    ctx.fillStyle = col.fg; ctx.font = '600 15px system-ui'; ctx.fillText(e.sym, c.x + 9, c.y + 20);
    ctx.font = '10px system-ui'; ctx.fillText(e.name, c.x + 38, c.y + 18);
    ctx.font = '11px system-ui'; ctx.fillText(inPair ? 'x = ?' : `x = ${e.x.toFixed(2)}`, c.x + 9, c.y + 43);
    if (EN_EXC.has(e.sym)) { ctx.fillStyle = AMBER; ctx.font = '9px system-ui'; ctx.fillText('例外', c.x + EN0.w - 30, c.y + 46); }
    if (inPair) { // 甲 / 乙徽章贴在格子右上角
      const bx = c.x + EN0.w - 13, by = c.y + 13, col2 = N.pair[0] === e ? CYAN : PURPLE;
      ctx.fillStyle = col2; ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0d1320'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(N.pair[0] === e ? '甲' : '乙', bx, by + 4); ctx.textAlign = 'left';
    }
  });
}
function updateEnPanel() {
  const N = state.neg, e = ELEMENT_TABLE.find((x) => x.sym === N.sel) || ELEMENT_TABLE[0];
  const rank = ELEMENT_TABLE.filter((x) => x.x > e.x).length + 1;
  $('#enFacts').innerHTML = `
    <div class="mode-head"><span class="eyebrow muted">${e.sym} · ${e.name}</span><h4>第 ${e.period} 周期 · 第 ${e.group} 族</h4></div>
    <div class="fact-row"><span>第一电离能 I（丢一个电子要花的能量）</span><strong>${e.I.toFixed(2)} eV</strong></div>
    <div class="fact-row"><span>电子亲和能 A（得一个电子放出的能量）</span><strong>${e.A.toFixed(2)} eV</strong></div>
    <div class="fact-row"><span>x = 0.18 × (I + A)</span><strong>${e.x.toFixed(2)}</strong></div>
    <p class="control-help">0.18 × (${e.I.toFixed(2)} + ${e.A.toFixed(2)}) = ${e.x.toFixed(3)}，在 33 个主族元素里排第 ${rank}。</p>
    <p class="control-help" id="enGame">${N.pair
      ? `甲 ${N.pair[0].name}（${N.pair[0].sym}）和 乙 ${N.pair[1].name}（${N.pair[1].sym}），哪个负电性大？去右边点它。`
      : `标着「例外」的格子：${EN_EXC_TEXT} 略低于前一个，没有遵循总趋势（按表里的数据算出来的）。`}</p>
    <p class="read-feedback ${N.feedback.startsWith('对') ? 'ok' : N.feedback ? 'bad' : ''}" id="enFeedback">${N.feedback}</p>`;
}
function newPair() {
  const N = state.neg, a = pick(ELEMENT_TABLE);
  const pool = ELEMENT_TABLE.filter((e) => e !== a && (e.group === a.group || e.period === a.period));
  const b = pick(pool.length > 1 ? pool : ELEMENT_TABLE.filter((e) => e !== a));
  N.pair = [a, b]; N.feedback = '';
}
function tapEn(x, y) {
  const N = state.neg, e = elAt(x, y);
  if (!e) return;
  if (N.pair) {
    if (!N.pair.includes(e)) return;
    const ok = e.x === Math.max(N.pair[0].x, N.pair[1].x);
    N.feedback = ok ? `对，${e.name}的负电性更大（${e.x.toFixed(2)}）。` : `不对，${N.pair.find((p) => p !== e).name}更大（${Math.max(N.pair[0].x, N.pair[1].x).toFixed(2)}），${e.name}是 ${e.x.toFixed(2)}。`;
    addQuizRecord('bond-en-pick', '负电性', ok);
    N.pair = null;
  } else { N.sel = e.sym; N.feedback = ''; }
  apply(true);
}

// ---------- 总调度 ----------
const MODES = { well: drawWell, lattice: drawLattice, madelung: drawMadelung, energy: drawEnergy, covalent: drawCovalent, electroneg: drawElectroneg };
const TITLES = {
  well: ['势能井 · 引力、斥力与平衡位置', '拖动原子感受力从哪来：松手滚回阱底；加拉力，拉过抗张强度就断。'],
  lattice: ['套构拆解 · 两套子格怎么穿在一起', 'NaCl、CsCl、ZnS 都是两套完整格子互相穿插——拆开看，再点一个原子数配位数。'],
  madelung: ['马德隆常数 · 一个难算的求和', '正负离子交替，逐项相加忽大忽小。试试三种加法，看哪种能把 1.7476 加出来。'],
  energy: ['离子晶体的结合能 · 库仑 + 排斥', '两项一升一降，加出一个势阱；阱有多深，晶体就有多难拆开。'],
  covalent: ['键的方向 · 四面体与密堆积', '共价键指哪打哪，配位数只有 4；金属键没有方向，原子挤得越满越好。'],
  electroneg: ['负电性 · 谁更想抢电子', '电离能加亲和能，再乘 0.18。在周期表上看趋势，再玩一局「比一比」。']
};
const NOTES_OF = { well: ['b2-02'], lattice: ['b2-03'], madelung: ['b2-04'], energy: ['b2-04'], covalent: ['b2-05', 'b2-06'], electroneg: ['b2-08'] };
function draw() {
  if (state.ctx) MODES[state.mode](state.ctx);
}
let frameQueued = false;
function requestDraw() {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(() => { frameQueued = false; draw(); });
}
function updateModeUI() {
  const m = state.mode;
  $$('#bondView [data-bond-mode]').forEach((b) => { b.classList.toggle('active', b.dataset.bondMode === m); b.setAttribute('aria-pressed', String(b.dataset.bondMode === m)); });
  $$('#bondView [data-bond-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.bondPanel !== m));
  $$('#bondView [data-bond-ctrl]').forEach((c) => c.classList.toggle('hidden', !c.dataset.bondCtrl.split(' ').includes(m)));
  $('#bondStageTitle').textContent = TITLES[m][0];
  $('#bondDiamondOnly').classList.toggle('hidden', state.cov.kind !== 'diamond'); // 四面体、键角只对金刚石有意义
  $('#bondNote').textContent = TITLES[m][1];
  const e = state.en, c = e.coh;
  $('#bondOverlay').textContent = m === 'well' ? `rₘ = ${trim(state.well.pot.rm, 3)} r₀`
    : m === 'lattice' ? `配位数 ${subOf(state.lat.type).cn}`
      : m === 'madelung' ? `μ ≈ ${MAD_SERIES[state.mad.method][state.mad.step - 1].toFixed(4)}`
        : m === 'energy' ? `E_b = ${c.Eb.toFixed(0)} kJ/mol`
          : m === 'covalent' ? `配位数 ${covData(state.cov.kind).nb.length}` : `最小 ${EN_X.min.toFixed(2)} · 最大 ${EN_X.max.toFixed(2)}`;
}
function apply(touch = false) {
  updateWellPanel(); updateEvConverter(); updateLatticePanel(); updateMadelungPanel(); updateEnergyPanel(); updateCovPanel(); updateEnPanel();
  updateModeUI();
  requestDraw();
  if (touch) labTouch(...NOTES_OF[state.mode]);
}
function stopMadPlay() {
  if (state.mad.timer) clearInterval(state.mad.timer);
  state.mad.timer = 0;
  const b = $('#bondView [data-bond-play]'); if (b) b.textContent = '▶ 一步步加';
}
export function setBondMode(mode) {
  if (!MODES[mode]) return;
  if (state.mode === 'madelung') stopMadPlay();
  state.mode = mode;
  apply();
}
export function refreshBondLayout() {
  state.ctx = resizeCanvas($('#bondCanvas'), W, H);
  draw();
}
// 只在本页可见时跑动画（势能井的振动、结合能的滑动）；隐藏画布的后台重绘会吃满主线程
let rafId = 0, lastTs = 0;
// 按真实时间推进（每帧按间隔补步数），帧率高低快慢一致
function loop(ts) {
  rafId = 0;
  if (!state.active) return;
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  const w = state.well;
  if (state.mode === 'well') {
    if (!w.dragging) stepPair(w, w.pot, { F: w.F, steps: Math.max(1, Math.min(14, Math.round(dt / 0.004))) });
    updateWellPanel(); draw();
  } else if (state.mode === 'energy' && state.en.free) {
    for (let i = 0, n = Math.max(1, Math.min(3, Math.round(dt / 0.0167))); i < n; i += 1) stepEnergy();
    updateEnergyPanel(); draw();
  }
  rafId = requestAnimationFrame(loop);
}
export function setBondActive(on) {
  state.active = on;
  lastTs = 0;
  if (on) { refreshBondLayout(); if (!rafId) rafId = requestAnimationFrame(loop); }
  else { if (rafId) cancelAnimationFrame(rafId); rafId = 0; stopMadPlay(); }
}

export function initBondLab() {
  const canvas = $('#bondCanvas');
  state.en.coh = ionicCohesion(state.en);
  $('#bondM').value = '1'; $('#bondN').value = '8'; $('#bondN').min = '3'; $('#bondPull').value = '0';
  syncEnergyControls();
  refreshBondLayout();
  apply();
  // 虚线框内拖动（势能井的原子、结合能曲线上的点）：先于旋转监听，按住可拖的物件时不转镜头
  let drag = null;
  const local = (e) => { const rect = canvas.getBoundingClientRect(), k = rect.width / W; return { x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k }; };
  const grabbable = (pt) => state.mode === 'well' && Math.hypot(pt.x - xOf(Math.min(state.well.r, WRMAX)), pt.y - WYA) < 36
    || state.mode === 'energy' && pt.x > 70 && pt.x < 860 && pt.y > 56 && pt.y < 474;
  canvas.addEventListener('pointerdown', (e) => {
    const pt = local(e);
    if (grabbable(pt)) {
      e.stopImmediatePropagation();
      drag = state.mode;
      if (drag === 'well') { state.well.dragging = true; state.well.broken = false; moveWell(pt); } else { state.en.dragging = true; state.en.free = false; state.en.released = null; moveEnergy(pt); }
      canvas.setPointerCapture(e.pointerId);
      draw();
    }
  });
  const moveWell = (pt) => { const w = state.well; w.r = Math.max(wallRadius(w.pot) + 0.03, Math.min(WRMAX, (pt.x - WX0) / WSX)); w.v = 0; };
  const moveEnergy = (pt) => { const e = state.en; e.r = Math.max(0.56 * e.r0, Math.min(1.74 * e.r0, R_EN(pt.x, e.r0))); e.v = 0; };
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pt = local(e);
    if (drag === 'well') moveWell(pt); else moveEnergy(pt);
    apply();
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag === 'well') { state.well.dragging = false; labTouch('b2-02'); }
    else { state.en.dragging = false; state.en.released = state.en.coh.U(state.en.r); state.en.free = true; labTouch('b2-04'); }
    drag = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  attachOrbit(canvas, state.cam, () => requestDraw(), (e) => {
    const pt = local(e);
    if (state.mode === 'electroneg') { tapEn(pt.x, pt.y); return; }
    if (state.mode !== 'lattice') return;
    const L = state.lat, shift = shiftOf(L.type, L.explode / 100);
    let best = null, bestD = 20;
    const view = fitOrtho(state.cam, atomsOf(L.type).map((a) => (a.k === 'B' ? add(a.p, shift) : a.p)), 440, 270, 790, 396), P = ortho(state.cam, view);
    atomsOf(L.type).forEach((a) => { const p = P(a.k === 'B' ? add(a.p, shift) : a.p), d = Math.hypot(p.x - pt.x, p.y - pt.y); if (d < bestD) { bestD = d; best = a; } });
    if (!best) return;
    L.pick = best; L.nb = neighboursOf(L.type, best);
    apply(true);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (state.mode !== 'electroneg') return;
    const pt = local(e), hov = elAt(pt.x, pt.y)?.sym || null;
    if (hov !== state.neg.hover) { state.neg.hover = hov; requestDraw(); }
  });
  // 在画布上拖动旋转也算动手：按当前模式记到对应的知识点（轻点不算）
  let orbitFrom = null;
  canvas.addEventListener('pointerdown', (e) => { orbitFrom = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (orbitFrom && !drag && Math.hypot(e.clientX - orbitFrom[0], e.clientY - orbitFrom[1]) >= 6) labTouch(...NOTES_OF[state.mode]);
    orbitFrom = null;
  });
  canvas.addEventListener('pointerleave', () => { if (state.neg.hover) { state.neg.hover = null; requestDraw(); } });
  $$('#bondView [data-bond-mode]').forEach((b) => b.addEventListener('click', () => setBondMode(b.dataset.bondMode)));
  $$('#bondView [data-bond-view]').forEach((b) => b.addEventListener('click', () => { state.cam.preset(b.dataset.bondView); requestDraw(); }));
  $('#bondZoomIn')?.addEventListener('click', () => { state.cam.zoomBy(1.1); requestDraw(); });
  $('#bondZoomOut')?.addEventListener('click', () => { state.cam.zoomBy(0.9); requestDraw(); });
  // 势能井
  const setPotential = (m, n) => {
    const w = state.well;
    w.m = m; w.n = n; w.pot = pairPotential(m, n);
    w.F = (w.pull / 100) * w.pot.tensile; w.v = 0; w.broken = false;
    w.r = Math.max(wallRadius(w.pot) + 0.03, w.r);
    $('#bondM').value = String(m); $('#bondN').min = String(m + 2); $('#bondN').value = String(n);
  };
  $$('[data-bond-preset]').concat([$('#bondPresetVdw')]).forEach((b) => b.addEventListener('click', () => {
    const vdw = b.id === 'bondPresetVdw' || b.dataset.bondPreset === 'vdw';
    setPotential(vdw ? 6 : 1, vdw ? 12 : 8);
    if (vdw) labTouch('b2-07');
    apply(true);
  }));
  $('#bondM').addEventListener('input', (e) => {
    const m = Number(e.target.value), w = state.well;
    setPotential(m, Math.max(m + 2, w.n));
    apply(true);
  });
  $('#bondN').addEventListener('input', (e) => { setPotential(state.well.m, Number(e.target.value)); apply(true); });
  $('#bondPull').addEventListener('input', (e) => { const w = state.well; w.pull = Number(e.target.value); w.F = (w.pull / 100) * w.pot.tensile; w.broken = false; apply(true); });
  $('#bondShowF').addEventListener('change', (e) => { state.well.showF = e.target.checked; requestDraw(); });
  $('#bondResetWell').addEventListener('click', () => { Object.assign(state.well, { r: 1, v: 0, broken: false }); apply(true); });
  $('#bondEvIn').addEventListener('input', (e) => { state.evIn = e.target.value; updateEvConverter(); labTouch('b2-01'); });
  $$('[data-bond-ev]').forEach((b) => b.addEventListener('click', () => { state.evIn = b.dataset.bondEv; $('#bondEvIn').value = state.evIn; updateEvConverter(); labTouch('b2-01'); }));
  // 套构
  $('#bondStructure').addEventListener('change', (e) => { Object.assign(state.lat, { type: e.target.value, pick: null, nb: [] }); apply(true); });
  $('#bondExplode').addEventListener('input', (e) => { state.lat.explode = Number(e.target.value); state.lat.pick = null; state.lat.nb = []; apply(true); });
  $('#bondCells').addEventListener('change', (e) => { state.lat.cells = e.target.checked; requestDraw(); });
  // 马德隆常数
  const syncMadStep = () => { const el = $('#bondStep'); el.max = String(MAD_SERIES[state.mad.method].length); el.value = String(state.mad.step); };
  $('#bondMethod').addEventListener('change', (e) => { stopMadPlay(); state.mad.method = e.target.value; state.mad.step = 1; syncMadStep(); apply(true); });
  $('#bondStep').addEventListener('input', (e) => { stopMadPlay(); state.mad.step = Number(e.target.value); apply(true); });
  $('#bondView [data-bond-play]').addEventListener('click', (b) => {
    if (state.mad.timer) { stopMadPlay(); return; }
    b.currentTarget.textContent = 'Ⅱ 暂停';
    if (state.mad.step >= MAD_SERIES[state.mad.method].length) state.mad.step = 0;
    labTouch('b2-04');
    state.mad.timer = setInterval(() => {
      state.mad.step += 1;
      if (state.mad.step >= MAD_SERIES[state.mad.method].length) stopMadPlay();
      apply();
    }, 650);
  });
  // 结合能
  const setEnergy = (patch) => {
    Object.assign(state.en, patch, { r: patch.r0 ?? state.en.r0, v: 0, free: false, released: null });
    state.en.coh = ionicCohesion(state.en);
    syncEnergyControls();
    apply(true);
  };
  $$('[data-bond-ion]').forEach((b) => b.addEventListener('click', () => setEnergy({ ...ION_PRESETS[b.dataset.bondIon] })));
  $('#bondMu').addEventListener('input', (e) => setEnergy({ mu: Number(e.target.value) }));
  $('#bondZ').addEventListener('change', (e) => setEnergy({ z: Number(e.target.value) }));
  $('#bondR0').addEventListener('input', (e) => setEnergy({ r0: Number(e.target.value) }));
  $('#bondBornN').addEventListener('input', (e) => setEnergy({ n: Number(e.target.value) }));
  $('#bondNoRepel').addEventListener('change', (e) => { state.en.noRepel = e.target.checked; apply(true); });
  // 键的方向
  $('#bondBondType').addEventListener('change', (e) => { state.cov.kind = e.target.value; labTouch(state.cov.kind === 'diamond' ? 'b2-05' : 'b2-06'); apply(); });
  [['bondTetra', 'tetra'], ['bondAngles', 'angles'], ['bondNumbers', 'numbers']].forEach(([id, key]) => $('#' + id).addEventListener('change', (e) => { state.cov[key] = e.target.checked; requestDraw(); }));
  // 负电性
  $('#bondPickPair').addEventListener('click', () => { newPair(); labTouch('b2-08'); apply(); });
  syncMadStep();
  $('#resetBond').addEventListener('click', () => {
    stopMadPlay();
    setPotential(1, 8);
    Object.assign(state.well, { r: 1.3, v: 0, pull: 0, F: 0, showF: true, dragging: false, broken: false });
    $('#bondPull').value = '0'; $('#bondShowF').checked = true;
    state.evIn = '7.3'; $('#bondEvIn').value = state.evIn;
    Object.assign(state.lat, { type: 'nacl', explode: 0, cells: false, pick: null, nb: [] });
    $('#bondStructure').value = 'nacl'; $('#bondExplode').value = '0'; $('#bondCells').checked = false;
    Object.assign(state.mad, { method: 'shell', step: 1 }); $('#bondMethod').value = 'shell'; syncMadStep();
    setEnergy({ ...ION_PRESETS.nacl, noRepel: false });
    Object.assign(state.cov, { kind: 'diamond', tetra: true, angles: false, numbers: false });
    $('#bondBondType').value = 'diamond'; $('#bondTetra').checked = true; $('#bondAngles').checked = false; $('#bondNumbers').checked = false;
    Object.assign(state.neg, { sel: 'Na', pair: null, feedback: '' });
    state.cam.preset(); state.cam.zoom = 1;
    setBondMode('well');
  });
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; refreshBondLayout(); });
  });
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goBond(act) {
  const w = state.well;
  if (act === 'bond-units') { setBondMode('well'); $('#bondEvIn').focus(); }
  else if (act === 'bond-well') { w.pull = 0; w.F = 0; Object.assign(w, { r: 1.3, v: 0, broken: false }); $('#bondPull').value = '0'; setBondMode('well'); }
  else if (act === 'bond-well-pull') { w.pull = 130; w.F = 1.3 * w.pot.tensile; Object.assign(w, { r: 1, v: 0, broken: false }); $('#bondPull').value = '130'; setBondMode('well'); }
  else if (act === 'bond-well-vdw') { $('#bondPresetVdw').click(); setBondMode('well'); }
  else if (act === 'bond-lattice' || act === 'bond-lattice-cscl') {
    const cs = act === 'bond-lattice-cscl';
    Object.assign(state.lat, { type: cs ? 'cscl' : 'nacl', explode: 100, pick: null, nb: [] });
    $('#bondStructure').value = state.lat.type; $('#bondExplode').value = '100';
    setBondMode('lattice');
  } else if (act === 'bond-madelung') {
    stopMadPlay(); Object.assign(state.mad, { method: 'shell', step: 3 });
    $('#bondMethod').value = 'shell'; $('#bondStep').max = String(MAD_SERIES.shell.length); $('#bondStep').value = '3';
    setBondMode('madelung');
  } else if (act === 'bond-energy') {
    Object.assign(state.en, ION_PRESETS.nacl, { noRepel: false }); state.en.r = state.en.r0; state.en.coh = ionicCohesion(state.en);
    syncEnergyControls(); setBondMode('energy');
  } else if (act === 'bond-covalent-metal') { Object.assign(state.cov, { kind: 'fcc', numbers: true }); $('#bondBondType').value = 'fcc'; $('#bondNumbers').checked = true; setBondMode('covalent'); }
  else if (act === 'bond-covalent') { Object.assign(state.cov, { kind: 'diamond', angles: true }); $('#bondBondType').value = 'diamond'; $('#bondAngles').checked = true; setBondMode('covalent'); }
  else { state.neg.sel = 'Na'; setBondMode('electroneg'); }
  return 'bondCanvas';
}
