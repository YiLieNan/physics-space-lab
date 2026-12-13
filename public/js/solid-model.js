// solid-model.js —— 新增知识点背后的纯数学（不碰 DOM、不读画布）。
// 覆盖：晶向/密勒指数、等效晶面族与晶向族、面间距与面密度、WS 原胞（二维/三维）、原胞格点计数。
// 页面上的每个数都在这里算出来，不写死；tests/solid-model.test.mjs 用独立算例校验。
import { v, add, sub, mul, dot, cross, norm, unit, crystals, primitiveVectors, isLatticePoint } from './crystal-model.js?v=0.25.0';

const EPS = 1e-9;
const nearInt = (x, eps = EPS) => Math.abs(x - Math.round(x)) < eps;

// ---------- 整数比工具 ----------
export function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; }
// 把一组数按比例化成互质整数（先通分再约分）；全为零或分母过大时返回 null
export function toIntegerRatio(vals) {
  if (vals.every((x) => Math.abs(x) < EPS)) return null;
  for (let d = 1; d <= 96; d += 1) {
    const ints = vals.map((x) => (nearInt(x * d, 1e-7) ? Math.round(x * d) : null));
    if (ints.every((x) => x !== null)) {
      const g = ints.reduce((a, b) => gcd(a, b)) || 1;
      return ints.map((x) => x / g);
    }
  }
  return null;
}
// 负指数写成上划线：-1 → "1̄"
export const bar = (n) => (n < 0 ? `${-n}\u0304` : String(n));
export const fmtIndex = (t, open = '[', close = ']') => (t ? open + t.map(bar).join(' ') + close : '—');
// 首个非零分量化为正：(hkl) 与 (−h −k −l) 是同一取向的晶面族，判题时按这个归一
export function canonical(t) {
  const first = t.find((x) => Math.abs(x) > EPS);
  return !first || first > 0 ? t.slice() : t.map((x) => -x || 0); // -0 归成 0，否则深比较会把 [0] 和 [-0] 当成不同
}

// ---------- 晶向与密勒指数（立方晶格，常规晶胞坐标，单位 a） ----------
// 晶向指数：从格点 p 指向格点 q 的位移，按比例化成最小整数 [u v w]
export function directionIndex(p, q) {
  return toIntegerRatio([q.x - p.x, q.y - p.y, q.z - p.z]);
}
// 密勒指数：三个截距（以 a 为单位；Infinity 表示晶面平行于该轴）→ 取倒数 → 通分成整数。
// 只通分、不约分：截距 ¼、½、∞ 给 (4 2 0)，不写成 (2 1 0)——约分就指向了另一族面（面间距不同）。
// 方向指数才约分（见 directionIndex）。晶面过原点（截距为 0）无法定义 → null
export function millerFromIntercepts(xa, xb, xc) {
  if ([xa, xb, xc].some((x) => x === 0 || Number.isNaN(x) || x === -Infinity)) return null;
  return clearFractions([xa, xb, xc].map((x) => (x === Infinity ? 0 : 1 / x)));
}
// 把一组数通分成整数（乘以最小的公倍数），不做约分；全为零返回 [0,…]，分母过大返回 null
export function clearFractions(vals) {
  if (vals.every((x) => Math.abs(x) < EPS)) return vals.map(() => 0);
  for (let d = 1; d <= 96; d += 1) {
    const ints = vals.map((x) => (nearInt(x * d, 1e-7) ? Math.round(x * d) : null));
    if (ints.every((x) => x !== null)) return ints;
  }
  return null;
}
export const interceptsFromMiller = (h, k, l) => [h, k, l].map((x) => (x === 0 ? Infinity : 1 / x));

// ---------- 等效族（立方晶系） ----------
// 全部带符号的排列：晶向族 <hkl> 的方向数，也是晶面族 {hkl} 的面数。
// <100> 6、<110> 12、<111> 8、<210>/<211> 24
export function signedPermutations(t) {
  const abs = t.map((x) => Math.abs(Math.round(x))).sort((a, b) => a - b);
  const out = new Map();
  const walk = (rest, cur) => {
    if (!rest.length) {
      const nz = cur.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
      for (let m = 0; m < 1 << nz.length; m += 1) {
        const s = cur.slice();
        nz.forEach((i, j) => { if (m >> j & 1) s[i] = -s[i]; });
        out.set(s.join(','), s);
      }
      return;
    }
    for (let i = 0; i < rest.length; i += 1) {
      if (i && rest[i] === rest[i - 1]) continue; // 相同元素只在一个位置取，避免重复排列
      walk([...rest.slice(0, i), ...rest.slice(i + 1)], [...cur, rest[i]]);
    }
  };
  walk(abs, []);
  return [...out.values()];
}
// 晶面取向数（平行面算同一取向）：{100} 3、{110} 6、{111} 4 —— 笔记里"几个等效面"的数法
export function planeOrientations(t) {
  const out = new Map();
  for (const s of signedPermutations(t)) { const c = canonical(s); out.set(c.join(','), c); }
  return [...out.values()];
}

// ---------- 半空间交集 → 凸多面体 ----------
// planes = [{ n, d }] 表示 n·x ≤ d。返回顶点 V、棱 E、面 faces（顶点下标环，带面积）与体积。
// 做法：任取三面求交点，保留满足全部半空间约束的点；棱 = 共享 ≥2 个面且中间没有别的顶点的点对。
export function halfSpacePolyhedron(input) {
  const planes = input.map((p) => { const L = norm(p.n) || 1; return { n: mul(p.n, 1 / L), d: p.d / L, src: p }; });
  const tol = 1e-7;
  const V = [], on = [];
  const touching = (p) => new Set(planes.map((q, qi) => (dot(p, q.n) >= q.d - 2 * tol ? qi : -1)).filter((qi) => qi >= 0));
  for (let i = 0; i < planes.length; i += 1) for (let j = i + 1; j < planes.length; j += 1) for (let k = j + 1; k < planes.length; k += 1) {
    const A = planes[i].n, B = planes[j].n, C = planes[k].n, det = dot(A, cross(B, C));
    if (Math.abs(det) < 1e-9) continue;
    // 克拉默法则：v = [d₁(B×C) + d₂(C×A) + d₃(A×B)] / det
    const p = mul(add(add(mul(cross(B, C), planes[i].d), mul(cross(C, A), planes[j].d)), mul(cross(A, B), planes[k].d)), 1 / det);
    if (!planes.every((q) => dot(p, q.n) <= q.d + tol)) continue;
    const same = V.findIndex((q) => norm(sub(q, p)) < 1e-6);
    if (same >= 0) { touching(p).forEach((qi) => on[same].add(qi)); continue; }
    V.push(p); on.push(touching(p));
  }
  const E = [];
  for (let a = 0; a < V.length; a += 1) for (let b = a + 1; b < V.length; b += 1) {
    if ([...on[a]].filter((x) => on[b].has(x)).length < 2) continue;
    const ab = norm(sub(V[b], V[a]));
    const blocked = V.some((c, ci) => ci !== a && ci !== b && norm(sub(c, V[a])) + norm(sub(V[b], c)) < ab + 1e-6);
    if (!blocked) E.push([a, b]);
  }
  const faces = [];
  planes.forEach((p, pi) => {
    const idx = V.map((_, i) => i).filter((i) => on[i].has(pi));
    if (idx.length < 3) return;
    const center = mul(idx.reduce((s, i) => add(s, V[i]), v()), 1 / idx.length);
    const e1 = unit(cross(p.n, Math.abs(p.n.z) < 0.9 ? v(0, 0, 1) : v(0, 1, 0))), e2 = cross(p.n, e1);
    const angle = (q) => { const r = sub(q, center); return Math.atan2(dot(r, e2), dot(r, e1)); };
    idx.sort((a, b) => angle(V[a]) - angle(V[b]));
    // 闭多边形的面积向量之半与原点无关：½|Σ pᵢ × pᵢ₊₁|
    const acc = idx.reduce((s, i) => add(s, cross(V[i], V[idx[(idx.indexOf(i) + 1) % idx.length]])), v());
    const area = norm(acc) / 2;
    if (area > 1e-9) faces.push({ plane: pi, idx, area, center, normal: p.n, distance: p.d });
  });
  const volume = faces.reduce((s, f) => s + f.area * f.distance / 3, 0);
  return { V, E, faces, volume, euler: V.length - E.length + faces.length };
}

// ---------- 晶面族 {hkl} 的"单形" ----------
// 每一张面（含对面那张平行面）都与中心等距，围出的凸多面体：{100} 立方体、{110} 菱形十二面体、{111} 八面体。
// 面数 = 带符号排列数；其中两两平行的面算同一取向，取向数见 planeOrientations（笔记的"几个等效面"）。
export function familyForm(t, faceDistance = 1) {
  const planes = signedPermutations(t).map((hkl) => { const L = Math.hypot(...hkl); return { n: v(hkl[0] / L, hkl[1] / L, hkl[2] / L), d: faceDistance, hkl }; });
  const poly = halfSpacePolyhedron(planes);
  poly.faces.forEach((f) => { f.hkl = planes[f.plane].hkl; });
  return poly;
}
// 平面 h·x + k·y + l·z = n 与方盒 [lo, hi]³ 的交集多边形（顶点按顺序）；不足三个点返回 []
export function planeInBox(h, k, l, n, lo, hi) {
  const crossA = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const dotA = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const c = [[lo, lo, lo], [hi, lo, lo], [hi, hi, lo], [lo, hi, lo], [lo, lo, hi], [hi, lo, hi], [hi, hi, hi], [lo, hi, hi]];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const f = (p) => h * p[0] + k * p[1] + l * p[2] - n;
  const pts = [];
  const push = (p) => { if (!pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-7)) pts.push(p); };
  c.forEach((p) => { if (Math.abs(f(p)) < 1e-7) push(p); });
  edges.forEach(([a, b]) => {
    const fa = f(c[a]), fb = f(c[b]);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); push(c[a].map((x, i) => x + (c[b][i] - x) * t)); }
  });
  if (pts.length < 3) return [];
  const L = Math.hypot(h, k, l), nrm = [h / L, k / L, l / L];
  const cen = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length);
  const e1 = crossA(nrm, Math.abs(nrm[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]), e1L = Math.hypot(...e1);
  const u1 = e1.map((x) => x / e1L), u2 = crossA(nrm, u1);
  const ang = (p) => { const r = p.map((x, i) => x - cen[i]); return Math.atan2(dotA(r, u2), dotA(r, u1)); };
  pts.sort((a, b) => ang(a) - ang(b));
  return pts;
}

// ---------- 面间距与面密度 ----------
export const dhklCubic = (h, k, l, a = 1) => a / Math.hypot(h, k, l);
// 面密度（单位面积上的原子数，单位 1/a²）：能落在这族晶面上的原子（相位为整数）× 面间距 ÷ a³。
// 指数先约成互质——(200) 与 (100) 是同一族，面密度只按 (100) 算。
export function planarDensity(type, h, k, l, a = 1) {
  const def = crystals[type];
  const g = gcd(gcd(Math.abs(h), Math.abs(k)), Math.abs(l)) || 1;
  const H = h / g, K = k / g, L = l / g;
  const on = def.basis.map((b) => nearInt(H * b.x + K * b.y + L * b.z));
  const d = dhklCubic(H, K, L, a);
  return { eligible: on.filter(Boolean).length, d, value: on.filter(Boolean).length * d / a ** 3, on };
}
// 晶胞被 (hkl) 族切出的那块面：离原点最近、又不过原点的一张（h·x = 1）。
// 返回落在它上面的原子各算几分之一个——落在角上的原子被相邻几块同样的面共用，这是教材里数面密度的办法。
// tiles 是同一平面里周围的块（相邻晶胞各被切一刀；几何上重合的只留一块），平铺坐标以这块面的面心为原点。
// 只有这族面切出的块全部等大时，"逐块数"才成立。所以这里用两个独立算法互相校验：
// Σ份额 ÷ 面积 与 planarDensity 的值吻合时，consistent 才为 true。
export function planarPatch(type, h, k, l) {
  const g = gcd(gcd(Math.abs(h), Math.abs(k)), Math.abs(l)) || 1;
  const [H, K, L] = [h / g, k / g, l / g];
  const tile3 = planeInBox(H, K, L, 1, 0, 1).map((p) => v(...p));
  const area = polygonArea(tile3);
  // 平面内的二维坐标：沿这块面的第一条边取 e₁，法向 × e₁ 取 e₂（右手系，多边形保持逆时针）
  const e1 = unit(sub(tile3[1], tile3[0])), e2 = cross(unit(v(H, K, L)), e1);
  const c = mul(tile3.reduce((s, p) => add(s, p), v()), 1 / tile3.length);
  const flat = (p) => [dot(sub(p, c), e1), dot(sub(p, c), e2)];
  const tile = tile3.map(flat);
  const inside = (q, poly) => { // 在凸多边形内（含边界）
    let sign = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i], r = poly[(i + 1) % poly.length];
      const cr = (r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0]);
      if (Math.abs(cr) < 1e-7) continue;
      if (sign && Math.sign(cr) !== sign) return false;
      sign = Math.sign(cr);
    }
    return true;
  };
  const tiles = [], seen = new Set();
  for (let i = -2; i <= 2; i += 1) for (let j = -2; j <= 2; j += 1) for (let m = -2; m <= 2; m += 1) {
    const abs = planeInBox(H, K, L, 1 - (H * i + K * j + L * m), 0, 1).map((p) => v(p[0] + i, p[1] + j, p[2] + m));
    if (abs.length < 3) continue;
    const key = abs.map((p) => `${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)}`).sort().join(';');
    if (seen.has(key)) continue;
    seen.add(key);
    const poly = abs.map(flat);
    tiles.push({ poly, mid: poly.reduce((s, q) => [s[0] + q[0] / poly.length, s[1] + q[1] / poly.length], [0, 0]) });
  }
  // 落在这张平面上的原子：被几块面共用，就每块算几分之一
  const atoms = [];
  crystals[type].basis.forEach((b) => {
    for (let i = -3; i <= 3; i += 1) for (let j = -3; j <= 3; j += 1) for (let m = -3; m <= 3; m += 1) {
      const p = add(b, v(i, j, m));
      if (Math.abs(H * p.x + K * p.y + L * p.z - 1) > 1e-7) continue;
      const q = flat(p), around = tiles.filter((t) => inside(q, t.poly)).length;
      if (around) atoms.push({ q, share: 1 / around, inTile: inside(q, tile) });
    }
  });
  const count = atoms.filter((x) => x.inTile).reduce((s, x) => s + x.share, 0);
  const density = planarDensity(type, H, K, L).value;
  return { tile3, tile, area, tiles, atoms, count, density, consistent: Math.abs(count / area - density) < 1e-7 };
}

// ---------- 维格纳–赛茨原胞 ----------
// 立方布拉维格子（sc/bcc/fcc）的格矢壳层，由近到远（单位 a）。
// 在半整数网格上枚举：体心 (½,½,½)、面心 (½,½,0) 这些格点不在整数网格上
export function latticeShells(bravais, maxShell = 4) {
  const byDist = new Map();
  for (let i = -6; i <= 6; i += 1) for (let j = -6; j <= 6; j += 1) for (let k = -6; k <= 6; k += 1) {
    const r2 = (i * i + j * j + k * k) / 4;
    if (r2 > 11 || r2 === 0 || !isLatticePoint(bravais, v(i / 2, j / 2, k / 2))) continue;
    const key = r2.toFixed(6);
    if (!byDist.has(key)) byDist.set(key, []);
    byDist.get(key).push(v(i / 2, j / 2, k / 2));
  }
  return [...byDist.entries()].map(([r2, vectors]) => ({ distance: Math.sqrt(Number(r2)), vectors }))
    .sort((x, y) => x.distance - y.distance).slice(0, maxShell);
}
// 三维 WS 原胞：累加前 shellCount 个壳层的中垂面围出的多面体（单位 a）
export function wsCell(bravais, shellCount) {
  const planes = [];
  latticeShells(bravais).slice(0, shellCount).forEach((s, si) => {
    s.vectors.forEach((R) => planes.push({ n: unit(R), d: s.distance / 2, shell: si + 1 }));
  });
  const poly = halfSpacePolyhedron(planes);
  poly.faces.forEach((f) => { f.shell = planes[f.plane].shell; });
  return poly;
}
const LATTICES_2D = {
  triangular: { a1: v(1, 0), a2: v(0.5, Math.sqrt(3) / 2), label: '三角格子' },
  square: { a1: v(1, 0), a2: v(0, 1), label: '正方格子' },
  rectangular: { a1: v(2, 0), a2: v(0, 1), label: '长方格子' }
};
export const LATTICE_2D_NAMES = Object.keys(LATTICES_2D);
export function latticeLabel2D(name) { return LATTICES_2D[name].label; }
// 二维格矢壳层
export function shells2D(name) {
  const { a1, a2 } = LATTICES_2D[name], byDist = new Map();
  for (let i = -4; i <= 4; i += 1) for (let j = -4; j <= 4; j += 1) {
    if (!i && !j) continue;
    const p = add(mul(a1, i), mul(a2, j)), key = (p.x * p.x + p.y * p.y).toFixed(6);
    if (!byDist.has(key)) byDist.set(key, []);
    byDist.get(key).push(p);
  }
  return [...byDist.entries()].map(([r2, vectors]) => ({ distance: Math.sqrt(Number(r2)), vectors })).sort((x, y) => x.distance - y.distance);
}
// 二维 WS 构造：前 shellCount 个壳层的中垂线围出的区域。法线没有围满一圈时区域无界 → closed: false
export function ws2D(name, shellCount) {
  const shells = shells2D(name).slice(0, shellCount), lines = [];
  shells.forEach((s, si) => s.vectors.forEach((R) => lines.push({ n: unit(R), d: s.distance / 2, shell: si + 1 })));
  if (lines.length < 3) return { pts: [], lines, closed: false, area: 0 };
  const angs = lines.map((l) => Math.atan2(l.n.y, l.n.x)).sort((a, b) => a - b);
  let maxGap = angs[0] + 2 * Math.PI - angs[angs.length - 1];
  for (let i = 1; i < angs.length; i += 1) maxGap = Math.max(maxGap, angs[i] - angs[i - 1]);
  if (maxGap > Math.PI - 1e-9) return { pts: [], lines, closed: false, area: 0 };
  const pts = [];
  for (let i = 0; i < lines.length; i += 1) for (let j = i + 1; j < lines.length; j += 1) {
    const det = lines[i].n.x * lines[j].n.y - lines[i].n.y * lines[j].n.x;
    if (Math.abs(det) < 1e-9) continue;
    const p = v((lines[i].d * lines[j].n.y - lines[i].n.y * lines[j].d) / det, (lines[i].n.x * lines[j].d - lines[i].d * lines[j].n.x) / det);
    if (lines.every((l) => dot(p, l.n) <= l.d + 1e-7) && !pts.some((q) => norm(sub(q, p)) < 1e-6)) pts.push(p);
  }
  pts.sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  const area = Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
  return { pts, lines, closed: pts.length >= 3, area };
}

// ---------- 原胞手术台：换一组基矢，数一数里面有几个格点 ----------
// 结构 → 布拉维格子（化合物看它依托的那套点阵）
export const BRAVAIS_OF = { sc: 'sc', bcc: 'bcc', fcc: 'fcc', cscl: 'sc', nacl: 'fcc', zns: 'fcc', diamond: 'fcc' };
// 候选基矢（单位 a，常规立方坐标）。混进了"坑"：端点不在格点上、三矢共面、体积偏大
export const CELL_CANDIDATES = {
  sc: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, -1, 0], [1, 1, 1], [2, 0, 0], [0, 2, 0], [0, 0, 2], [1, 1, -1], [2, 1, 0], [0.5, 0, 0], [1, 1, 0.5], [0, 1, -1]],
  bcc: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, -0.5], [0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [1, 1, 0], [1, -1, 0], [0, 1, 1], [1, 0, 1], [0.5, 0.5, 0], [1, 1, 1], [2, 0, 0], [0, 0.5, 0.5]],
  fcc: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.5, 0.5, 0], [-0.5, 0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, -0.5], [0.5, -0.5, 0], [-0.5, 0.5, 0], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, -1, 0], [1, 1, 1], [0.5, 0.5, 0.5], [2, 0, 0], [0, 2, 0], [0, 0, 2], [0.5, 0, -0.5]]
};
const fmtHalf = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace('0', '½').replace('.5', '.5'));
export const fmtVector = (c) => `(${c.map((x) => (x === 0.5 ? '½' : x === -0.5 ? '−½' : String(x))).join(', ')})`;
// 三个矢量（单位 a）围出的平行六面体报告
export function cellReport(bravais, vecs) {
  const prim = primitiveVectors(bravais, 1), pv = Math.abs(dot(prim[0], cross(prim[1], prim[2])));
  const volume = Math.abs(dot(vecs[0], cross(vecs[1], vecs[2])));
  const isLatticeVector = vecs.map((w) => isLatticePoint(bravais, w));
  const allLattice = isLatticeVector.every(Boolean);
  const points = [];
  if (volume > 1e-9) {
    const det = dot(vecs[0], cross(vecs[1], vecs[2]));
    // 半整数网格上枚举：体心、面心格点不在整数坐标上
    for (let i = -8; i <= 8; i += 1) for (let j = -8; j <= 8; j += 1) for (let k = -8; k <= 8; k += 1) {
      const p = v(i / 2, j / 2, k / 2);
      if (!isLatticePoint(bravais, p)) continue;
      // p 在新基下的分数坐标（克拉默法则）
      const f = [dot(p, cross(vecs[1], vecs[2])) / det, dot(vecs[0], cross(p, vecs[2])) / det, dot(vecs[0], cross(vecs[1], p)) / det];
      if (f.every((x) => x >= -1e-7 && x <= 1 + 1e-7)) {
        const edgesOn = f.filter((x) => x < 1e-7 || x > 1 - 1e-7).length; // 有几个坐标落在边界上
        points.push({ p, f, share: edgesOn, weight: 2 ** -edgesOn });
      }
    }
  }
  const latticePoints = points.reduce((s, q) => s + q.weight, 0);
  const ratio = pv > 0 ? volume / pv : 0;
  return {
    volume, primitiveVolume: pv, ratio, isLatticeVector, allLattice, points, latticePoints,
    degenerate: volume < 1e-9,
    isPrimitive: allLattice && volume > 1e-9 && Math.abs(ratio - 1) < 1e-7,
    isIntegerCells: allLattice && volume > 1e-9 && nearInt(ratio)
  };
}
// 同一个平行六面体换一组等价记法（换顺序、整体取反）时得到相同的键，用来统计"找到了几种不同的原胞"
export function cellKey(vecs) {
  return vecs.map((c) => {
    const s = [c.x ?? c[0], c.y ?? c[1], c.z ?? c[2]].map((x) => Math.round(x * 2)); // 同时接受 {x,y,z} 与数组
    const neg = s.map((x) => -x);
    return (s.join(',') > neg.join(',') ? s : neg).join(',');
  }).sort().join('|');
}

// ---------- 画图用的几何 ----------
// 平行六面体：8 个顶点、12 条棱、6 个法向朝外的面（原胞手术台的「盒子」）
export function parallelepiped(vecs) {
  const V = Array.from({ length: 8 }, (_, m) => [0, 1, 2].reduce((p, i) => (m >> i & 1 ? add(p, vecs[i]) : p), v()));
  const center = mul(V.reduce((s, p) => add(s, p), v()), 1 / 8);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const faces = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 4, 5, 1], [2, 6, 7, 3], [0, 2, 3, 1], [4, 6, 7, 5]].map((idx) => {
    let n = cross(sub(V[idx[1]], V[idx[0]]), sub(V[idx[2]], V[idx[0]]));
    const fc = mul(idx.reduce((s, i) => add(s, V[i]), v()), 1 / 4);
    if (dot(n, sub(fc, center)) < 0) { idx = idx.slice().reverse(); n = mul(n, -1); } // 统一成朝外
    return { idx, normal: unit(n), center: fc };
  });
  return { V, E, faces };
}
// 空间多边形的面积（顶点有序）
export const polygonArea = (pts) => norm(pts.reduce((s, p, i) => add(s, cross(p, pts[(i + 1) % pts.length])), v())) / 2;

// ---------- 看图报数题池 ----------
// 能在单位立方体 [0,1]³ 里切出一整块面的低指数晶面（只截到一条棱的不算，图上看不出来）。
// 首个非零指数取正：(hkl) 与 (−h −k −l) 是同一族，按一个标准出题、判题。
export function readablePlanes() {
  const out = new Map();
  for (const h of [0, 1]) for (const k of [-1, 0, 1]) for (const l of [-1, 0, 1]) {
    if (!h && !k && !l) continue;
    if (!h && k < 0) continue; // 首个非零指数必须为正
    if (!h && !k && l < 0) continue;
    const t = [h, k, l], poly = planeInBox(h, k, l, 1, 0, 1);
    if (poly.length < 3 || polygonArea(poly.map((p) => v(...p))) < 0.3) continue;
    out.set(t.join(','), { hkl: t, poly });
  }
  return [...out.values()];
}
// 晶向题池：指数取 −1/0/1 的全部方向（正反方向算两个）
export function readableDirections() {
  const out = [];
  for (const u of [-1, 0, 1]) for (const vv of [-1, 0, 1]) for (const w of [-1, 0, 1]) {
    if (u || vv || w) out.push([u, vv, w]);
  }
  return out;
}
