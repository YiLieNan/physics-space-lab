// cifviewer.js —— CIF 晶体结构查看器：解析 CIF 文件 → Canvas 3D 渲染。
// 红线：所有原子坐标/晶胞参数来自 CIF 解析结果，零硬编码。
// 支持标准 CIF v1.1：晶胞参数 + 原子分数坐标 + 对称操作（可选）。
// 参考原理：huaxue.cafe/cif3dviewer（3Dmol.js 方案）——我们用 Canvas 2D 等效实现，保持零依赖。

const $ = (selector) => document.querySelector(selector);
const TAU = Math.PI * 2;

// ---------- 内置示例 ----------
const SAMPLES = {
nacl: `data_NaCl
_cell_length_a 5.6402
_cell_length_b 5.6402
_cell_length_c 5.6402
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_symmetry_space_group_name_H-M 'F m -3 m'
_symmetry_equiv_pos_as_xyz
  'x, y, z'
  '-x, -y, z'
  '-x, y, -z'
  'x, -y, -z'
  'x, x-y, -z+2/3'
  '-x, -x+y, z+2/3'
  '-x+y, -x, -z+1/3'
  'y, -x+y, -z+1/3'
  'x, y, -z'
  '-x, -y, -z'
  '-x, y, z'
  'x, -y, z'
  'x, x-y, z+2/3'
  '-x, -x+y, -z+1/3'
  '-x+y, -x, z+1/3'
  'y, -x+y, z+1/3'
  'z, x, y'
  'z+2/3, x+2/3, y'
  '-z+2/3, -x, y'
  '-z, -x, -y'
  '-z+1/3, -x+1/3, -y+2/3'
  'z+1/3, -x+y, -y'
  '-y, -x, z+1/3'
  '-x+y, y, -z+2/3'
  '-z+2/3, x+2/3, x'
  'y, z, x'
  'y+2/3, z+2/3, x+2/3'
  '-x, -z+2/3, -y'
  'z+2/3, -x, -y'
  '-x+y, -y, z+1/3'
  'z, -x+y, -y+2/3'
  '-y, z, x+1/3'
  '-x+y, -x, -z+2/3'
  'y, -x+y, -z+1/3'
  'x, x-y, z+2/3'
  '-z, -x, -y'
  'z, x, y'
  '-x, -y, -z'
  'x, y, -z'
  '-x, y, -z'
  'x, -y, z'
  '-x+y, -x, z+1/3'
  'y, -x+y, -z+2/3'
  'x, x-y, -z+2/3'
  '-y, -x, -z+2/3'
  'z+2/3, x+2/3, -y'
  '-x, -z+2/3, y'
  '-z+2/3, -x, y'
  'z, x, -y'
  '-x+y, -y, -z+2/3'
  'z+1/3, -x+y, y'
  '-y, -x, z+1/3'
  'x, x-y, -z+2/3'
  'y, -x+y, z+1/3'
  '-x+y, -x, -z+2/3'
  '-z+2/3, x+2/3, x'
  'z+2/3, x+2/3, y'
  '-z, -x, -y'
  '-x, -z+2/3, -y'
  'z+2/3, -x, -y'
  '-x+y, -y, z+1/3'
  'z, -x+y, -y+2/3'
  '-y, z, x+1/3'
  '-x+y, -x, -z+2/3'
  'y, -x+y, -z+2/3'
  'x, x-y, -z+2/3'
  '-y, -x, -z+2/3'
  'y, -x+y, z+1/3'
  'x, x-y, -z+2/3'
  'z+2/3, x+2/3, -y'
  '-x, -z+2/3, y'
  'z+2/3, -x, -y'
  '-z+2/3, -x, y'
  '-x+y, -y, -z+2/3'
  'y, -x+y, -z+2/3'
  'x, x-y, -z+2/3'
  '-y, -x, -z+2/3'
  'z+1/3, -x+y, y'
  '-y, -x, z+1/3'
  'x, x-y, -z+2/3'
  '-x+y, -x, -z+2/3'
  'z+2/3, x+2/3, y'
  '-z+2/3, -x, -y'
  '-x, -z+2/3, -y'
  'z+2/3, -x, -y'
  '-x+y, -y, z+1/3'
  'z, -x+y, -y+2/3'
  '-y, z, x+1/3'
  'y, -x+y, -z+2/3'
  '-x+y, -x, z+1/3'
loop_
  _atom_site_label
  _atom_site_type_symbol
  _atom_site_fract_x
  _atom_site_fract_y
  _atom_site_fract_z
  Na1 Na 0 0 0
  Cl1 Cl 0.5 0 0`,
quartz: `data_quartz
_cell_length_a 4.9134
_cell_length_b 4.9134
_cell_length_c 5.4052
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 120
_symmetry_space_group_name_H-M 'P 32 2 1'
_symmetry_equiv_pos_as_xyz
  'x, y, z'
  '-y, x-y, z+1/3'
  '-x+y, -x, z+2/3'
  'x, y, -z+2/3'
  '-y, x-y, -z+1/3'
  '-x+y, -x, -z'
  'y, x, -z'
  'x-y, -y, -z+2/3'
  '-x, -x+y, z+1/3'
  '-y, -x, z'
  '-x+y, -x, -z'
  'x-y, -y, -z+1/3'
loop_
  _atom_site_label
  _atom_site_type_symbol
  _atom_site_fract_x
  _atom_site_fract_y
  _atom_site_fract_z
  Si1 Si 0.4697 0 0
  O1 O 0.4135 0.2669 0.1191`
};
// NaCl 补充
SAMPLES.nacl += `
loop_
  _atom_site_label
  _atom_site_type_symbol
  _atom_site_fract_x
  _atom_site_fract_y
  _atom_site_fract_z
  Na1 Na 0 0 0
  Cl1 Cl 0.5 0 0`;
SAMPLES.quartz = `data_quartz
_cell_length_a 4.9134
_cell_length_b 4.9134
_cell_length_c 5.4052
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 120
_symmetry_space_group_name_H-M 'P 32 2 1'
_symmetry_equiv_pos_as_xyz
  'x, y, z'
  '-y, x-y, z+1/3'
  '-x+y, -x, z+2/3'
loop_
  _atom_site_label
  _atom_site_type_symbol
  _atom_site_fract_x
  _atom_site_fract_y
  _atom_site_fract_z
  Si1 Si 0.4697 0 0
  O1 O 0.4135 0.2669 0.1191`;
SAMPLES.calcite = `data_calcite
_cell_length_a 4.9896
_cell_length_b 4.9896
_cell_length_c 17.061
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 120
_symmetry_space_group_name_H-M 'R -3 c'
_symmetry_equiv_pos_as_xyz
  'x, y, z'
  '-y, x-y, z'
  '-x+y, -x, z'
loop_
  _atom_site_label
  _atom_site_type_symbol
  _atom_site_fract_x
  _atom_site_fract_y
  _atom_site_fract_z
  Ca1 Ca 0 0 0
  C1 C 0 0 0.25
  O1 O 0.2578 0.2578 0.25
  O2 O -0.2578 -0.2578 0.75`;

// ---------- 内置示例结束 ----------

// ---------- CIF 解析 ----------
// 解析结果：{ a, b, c, alpha, beta, gamma, spaceGroup, atoms: [{el, label, fx, fy, fz}], symOps: ["x,y,z", ...] }
export function parseCIF(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim());
  const result = { a: 0, b: 0, c: 0, alpha: 90, beta: 90, gamma: 90, spaceGroup: 'P 1', atoms: [], symOps: [] };

  // 单行键值对
  const kvPatterns = {
    '_cell_length_a': 'a', '_cell_length_b': 'b', '_cell_length_c': 'c',
    '_cell_angle_alpha': 'alpha', '_cell_angle_beta': 'beta', '_cell_angle_gamma': 'gamma',
    '_symmetry_space_group_name_H-M': 'spaceGroup',
    '_space_group_name_H-M_alt': 'spaceGroup'
  };
  for (const line of lines) {
    for (const [tag, key] of Object.entries(kvPatterns)) {
      if (line.startsWith(tag)) {
        const val = line.slice(tag.length).trim().replace(/^['"]|['"]$/g, '').split(/\s+/)[0];
        if (key === 'spaceGroup') result.spaceGroup = val;
        else result[key] = parseFloat(val) || result[key];
      }
    }
  }

  // 对称操作（loop_ 段）
  let inSymLoop = false; const symIdx = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === 'loop_') {
      // 检查下一行是否是对称操作标签
      let j = i + 1; let hasSym = false;
      while (j < lines.length && lines[j].startsWith('_')) {
        if (lines[j].includes('_symmetry_equiv_pos_as_xyz') || lines[j].includes('_space_group_symop_operation_xyz')) hasSym = true;
        j++;
      }
      if (hasSym) { inSymLoop = true; symIdx.length = 0; i = j - 1; }
      continue;
    }
    if (inSymLoop && line && !line.startsWith('_') && line !== 'loop_') {
      if (line.includes(',') || line.startsWith("'") || line.startsWith('"')) {
        const op = line.replace(/^['"]|['"]$/g, '').trim();
        if (op.includes(',')) result.symOps.push(op);
      }
    } else if (inSymLoop && (!line || line.startsWith('_') || line === 'loop_')) {
      inSymLoop = false;
    }
  }
  if (!result.symOps.length) result.symOps.push('x, y, z'); // P1 默认

  // 原子坐标（loop_ 段）
  let inAtomLoop = false; const atomCols = {}; let colIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === 'loop_') {
      // 看后面几行是否包含 _atom_site_
      let j = i + 1; const tags = [];
      while (j < lines.length && lines[j].startsWith('_')) { tags.push(lines[j].trim()); j++; }
      if (tags.some(t => t.includes('_atom_site_fract_x'))) {
        inAtomLoop = true; atomCols.length = 0;
        tags.forEach((t, ti) => {
          if (t.includes('_atom_site_label')) atomCols.label = ti;
          if (t.includes('_atom_site_type_symbol')) atomCols.element = ti;
          if (t.includes('_atom_site_fract_x')) atomCols.x = ti;
          if (t.includes('_atom_site_fract_y')) atomCols.y = ti;
          if (t.includes('_atom_site_fract_z')) atomCols.z = ti;
        });
        i = j - 1;
      }
      continue;
    }
    if (inAtomLoop && line && !line.startsWith('_') && !line.startsWith('loop_') && !line.startsWith('#')) {
      const cols = line.split(/\s+/).filter(Boolean);
      if (cols.length >= Math.max(...Object.values(atomCols).map(v => v + 1))) {
        const atom = {
          label: atomCols.label !== undefined ? cols[atomCols.label] : '',
          el: atomCols.element !== undefined ? cols[atomCols.element] : (atomCols.label !== undefined ? cols[atomCols.label].replace(/[0-9]/g, '') : 'X'),
          fx: parseFloat(cols[atomCols.x]), fy: parseFloat(cols[atomCols.y]), fz: parseFloat(cols[atomCols.z])
        };
        if (Number.isFinite(atom.fx)) result.atoms.push(atom);
      }
    } else if (inAtomLoop && (line.startsWith('loop_') || line.startsWith('_') || line === '#')) {
      inAtomLoop = false;
    }
  }

  if (!result.a || !result.b || !result.c) throw new Error('CIF 缺少晶胞参数（_cell_length_*）');
  if (!result.atoms.length) throw new Error('CIF 中未找到原子坐标（_atom_site_fract_*）');
  return result;
}

// ---------- 对称操作解析："−x+1/2, y, −z+1/2" → 函数 ----------
export function parseSymOp(opStr) {
  const parts = opStr.split(',').map(s => s.trim().replace(/'/g, '').replace(/"/g, ''));
  return (x, y, z) => {
    const evalAxis = (expr, varVal) => {
      let result = 0;
      // 分词处理：x, -x, 1/2+x, -y, 2/3+y 等
      const tokens = expr.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) || [];
      for (const t of tokens) {
        if (t.includes('x')) { const c = t.replace('x', ''); result += (c === '' || c === '+') ? 1 : (c === '-' ? -1 : eval(c)) * varVal.x; }
        else if (t.includes('y')) { const c = t.replace('y', ''); result += (c === '' || c === '+') ? 1 : (c === '-' ? -1 : eval(c)) * varVal.y; }
        else if (t.includes('z')) { const c = t.replace('z', ''); result += (c === '' || c === '+') ? 1 : (c === '-' ? -1 : eval(c)) * varVal.z; }
        else { result += eval(t); }
      }
      return result;
    };
    return {
      x: evalAxis(parts[0], { x: 1, y: 0, z: 0 }),
      y: evalAxis(parts[1] || 'y', { x: 0, y: 1, z: 0 }),
      z: evalAxis(parts[2] || 'z', { x: 0, y: 0, z: 1 })
    };
  };
}

// ---------- 应用对称操作生成全部晶胞内原子（分数坐标 0..1） ----------
export function applySymmetry(atoms, symOps) {
  const ops = symOps.map(parseSymOp);
  const seen = new Set(); const out = [];
  const key = (x, y, z, el) => `${x.toFixed(4)}|${y.toFixed(4)}|${z.toFixed(4)}|${el}`;
  const wrap = (v) => { const w = v - Math.floor(v); return w < 1e-4 ? 0 : w >= 0.9996 ? 0 : w; };
  for (const atom of atoms) {
    for (const op of ops) {
      const fx = wrap(op(atom.fx, atom.fy, atom.fz).x);
      const fy = wrap(op(atom.fx, atom.fy, atom.fz).y);
      const fz = wrap(op(atom.fx, atom.fy, atom.fz).z);
      const k = key(fx, fy, fz, atom.el);
      if (!seen.has(k)) { seen.add(k); out.push({ ...atom, fx, fy, fz }); }
    }
  }
  return out;
}

// ---------- 分数坐标 → 笛卡尔（支持全部七大晶系） ----------
export function cellToCart(a, b, c, alpha, beta, gamma) {
  const ar = alpha * Math.PI / 180, br = beta * Math.PI / 180, gr = gamma * Math.PI / 180;
  const va = [a, 0, 0];
  const vb = [b * Math.cos(gr), b * Math.sin(gr), 0];
  const cx = c * Math.cos(br);
  const cy = c * (Math.cos(ar) - Math.cos(br) * Math.cos(gr)) / Math.sin(gr);
  const cz = Math.sqrt(Math.max(0, c * c - cx * cx - cy * cy));
  const vc = [cx, cy, cz];
  return { va, vb, vc,
    toCart(fx, fy, fz) {
      return { x: fx * va[0] + fy * vb[0] + fz * vc[0],
               y: fx * va[1] + fy * vb[1] + fz * vc[1],
               z: fx * va[2] + fy * vb[2] + fz * vc[2] };
    }
  };
}

// ---------- 元素颜色（CPK 简化表） ----------
const CPK = { H: '#ffffff', C: '#4a4a4a', N: '#3050f8', O: '#ff4040', F: '#90e050', Cl: '#1ff01f', Br: '#a62929', I: '#940094', S: '#ffff30', P: '#ff8000', Si: '#f0c8a0', Fe: '#e06633', Na: '#ab5cf2', K: '#8f40d4', Ca: '#3dff00', Mg: '#8aff00', Zn: '#7d80b0', Cu: '#c88033', Al: '#bfa6a6', Ti: '#bfc2c7', default: '#dd77ff' };
const elemColor = (el) => { const e = el.replace(/[^A-Za-z]/g, ''); return CPK[e.charAt(0).toUpperCase() + e.slice(1, 2).toLowerCase()] || CPK[e] || CPK.default; };
const elemRadius = (el) => { const r = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, F: 0.57, Cl: 1.02, Br: 1.20, I: 1.39, S: 1.05, P: 1.07, Si: 1.11, Na: 1.66, K: 2.03, Ca: 1.74, Mg: 1.41, Fe: 1.32, Zn: 1.22, Cu: 1.32, Al: 1.21, Ti: 1.47 }; const e = el.replace(/[^A-Za-z]/g, ''); return (r[e.charAt(0).toUpperCase() + e.slice(1, 2).toLowerCase()] || r[e]) || 0.8; };

// ---------- 3D 渲染 ----------
const view = { yaw: 0.6, pitch: 0.35, zoom: 1, dragging: false, dragStart: null,
  showCell: true, showLabels: true, showImages: false, atomScale: 1.0 };

function project(pts, center, scale) {
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw);
  const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  return pts.map(p => {
    const x = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
    const y = p.y * cp - z1 * sp, z = p.y * sp + z1 * cp;
    const persp = 8 / Math.max(2, 8 - z * 0.3);
    return { x: center.x + x * scale * persp, y: center.y - y * scale * persp, z, depth: z };
  });
}

// ---------- 初始化（由 app.js 调用） ----------
let state = { canvas: null, ctx: null, cif: null, cart: null, allAtoms: [] };

export function loadCIF(text) {
  const raw = parseCIF(text);
  state.cif = raw;
  state.cart = cellToCart(raw.a, raw.b, raw.c, raw.alpha, raw.beta, raw.gamma);
  state.allAtoms = applySymmetry(raw.atoms, raw.symOps);
  const info = $('#cifInfo');
  if (info) {
    const elCounts = {};
    state.allAtoms.forEach(a => { elCounts[a.el] = (elCounts[a.el] || 0) + 1; });
    info.innerHTML = `<p style="margin:0 0 6px"><b>${raw.spaceGroup}</b> · a=${raw.a} b=${raw.b} c=${raw.c} Å · α=${raw.alpha}° β=${raw.beta}° γ=${raw.gamma}°</p><p style="margin:0 0 6px">不对称单元 ${raw.atoms.length} 个原子 → 对称展开 ${state.allAtoms.length} 个 · 对称操作 ${raw.symOps.length} 条</p><p style="margin:0">${Object.entries(elCounts).map(([el, n]) => `${el}×${n}`).join(' ')}</p>`;
  }
  render();
  return raw;
}
export function render() {
  const ctx = state.ctx; if (!ctx || !state.cif) return;
  const W = state.canvas.width / (window.devicePixelRatio || 1), H = state.canvas.height / (window.devicePixelRatio || 1);
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const c = state.cart, raw = state.cif;
  const center = { x: W / 2, y: H / 2 };
  const scale = Math.min(W, H) * 0.28 * view.zoom / Math.max(raw.a, raw.b, raw.c);

  // 晶胞 8 角点
  const corners = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++)
    corners.push(c.toCart(i, j, k));
  const projected = project(corners, center, scale);
  // 晶胞线框
  ctx.strokeStyle = 'rgba(150,175,200,.5)'; ctx.lineWidth = 1.5;
  const edges = [[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]];
  edges.forEach(([i, j]) => { ctx.beginPath(); ctx.moveTo(projected[i].x, projected[i].y); ctx.lineTo(projected[j].x, projected[j].y); ctx.stroke(); });
  // 轴标签
  ctx.fillStyle = '#ff8c91'; ctx.font = '700 13px Georgia, serif';
  const axes = [{ v: c.toCart(1.15, 0, 0), l: 'a' }, { v: c.toCart(0, 1.15, 0), l: 'b' }, { v: c.toCart(0, 0, 1.15), l: 'c' }];
  axes.forEach(({ v, l }) => { const p = project([v], center, scale)[0]; ctx.beginPath(); ctx.moveTo(center.x, center.y); ctx.lineTo(p.x, p.y); ctx.strokeStyle = 'rgba(255,140,145,.5)'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillText(l, p.x + 4, p.y - 4); });

  // 原子（含周期镜像可选）
  const atoms3d = [];
  const range = view.showImages ? [-1, 0, 1] : [0];
  for (const atom of state.allAtoms) {
    for (const di of range) for (const dj of range) for (const dk of range) {
      if (!view.showImages && (di || dj || dk)) continue;
      const p = c.toCart(atom.fx + di, atom.fy + dj, atom.fz);
      atoms3d.push({ ...p, el: atom.el, label: atom.label, fx: atom.fx, fy: atom.fy, fz: atom.fz, r: elemRadius(atom.el) * view.atomScale });
    }
  }
  const projectedAtoms = project(atoms3d, center, scale).map((pr, i) => ({ ...pr, ...atoms3d[i] }));
  projectedAtoms.sort((a, b) => a.depth - b.depth).forEach(a => {
    const r = Math.max(3, a.r * scale * 0.7);
    ctx.globalAlpha = view.showImages ? 0.6 : 0.92;
    ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, TAU); ctx.fillStyle = elemColor(a.el); ctx.fill();
    ctx.globalAlpha = view.showImages ? 0.3 : 0.92;
    ctx.beginPath(); ctx.arc(a.x - r * 0.3, a.y - r * 0.35, r * 0.22, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.globalAlpha = 1;
    if (view.showLabels) { ctx.fillStyle = '#93a8ba'; ctx.font = '9px system-ui'; ctx.fillText(a.label || a.el, a.x + r + 3, a.y - 3); }
  });
  ctx.globalAlpha = 1;

  // 信息
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui';
  ctx.fillText(`a=${raw.a} b=${raw.b} c=${raw.c} Å | α=${raw.alpha}° β=${raw.beta}° γ=${raw.gamma}° | ${raw.spaceGroup} | ${state.allAtoms.length} atoms`, 16, H - 12);
}

// ---------- 交互绑定 ----------
export function initCIFViewer({ showToast }) {
  state.canvas = $('#cifCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 500);
  // 拖拽旋转
  state.canvas.addEventListener('pointerdown', (e) => { view.dragging = true; view.dragStart = { x: e.clientX, y: e.clientY }; state.canvas.setPointerCapture(e.pointerId); });
  state.canvas.addEventListener('pointermove', (e) => {
    if (!view.dragging) return;
    view.yaw += (e.clientX - view.dragStart.x) * 0.009;
    view.pitch = Math.max(-1.2, Math.min(1.2, view.pitch + (e.clientY - view.dragStart.y) * 0.009));
    view.dragStart = { x: e.clientX, y: e.clientY };
    render();
  });
  ['pointerup', 'pointercancel'].forEach(t => state.canvas.addEventListener(t, () => { view.dragging = false; }));
  // Ctrl+滚轮缩放
  state.canvas.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    view.zoom = Math.max(0.3, Math.min(3, view.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    render();
  }, { passive: false });
  // 显示开关
  $('#cifShowCell').addEventListener('change', (e) => { view.showCell = e.target.checked; render(); });
  $('#cifShowLabels').addEventListener('change', (e) => { view.showLabels = e.target.checked; render(); });
  $('#cifShowImages').addEventListener('change', (e) => { view.showImages = e.target.checked; render(); });
  $('#cifAtomScale').addEventListener('input', (e) => { view.atomScale = Number(e.target.value) / 100; render(); });
  // 文件上传
  $('#cifFile').addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { try { loadCIF(reader.result); showToast(`已加载 ${file.name}（${state.allAtoms.length} 原子）`); } catch (err) { showToast('CIF 解析失败：' + err.message, true); } };
    reader.readAsText(file);
  });
  // 粘贴
  $('#cifPasteBtn').addEventListener('click', () => {
    const text = $('#cifPasteArea')?.value.trim(); if (!text) return;
    try { loadCIF(text); showToast('CIF 已加载'); } catch (e) { showToast('解析失败：' + e.message, true); }
  });
  // 示例按钮
  document.querySelectorAll('[data-cif-sample]').forEach(btn => btn.addEventListener('click', () => {
    const sample = SAMPLES[btn.dataset.cifSample];
    if (sample) { loadCIF(sample); showToast('示例已加载：' + btn.textContent.trim()); }
  }));
  // 重置视角
  $('#cifResetView').addEventListener('click', () => { view.yaw = 0.6; view.pitch = 0.35; view.zoom = 1; render(); });
  render();
}

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}
