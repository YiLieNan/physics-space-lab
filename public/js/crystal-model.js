// Pure geometry. Cartesian lengths are in nm; reciprocal vectors use the 2π convention (nm⁻¹).
// basis 一律为"晶胞分数坐标"（相对 cellVectors）；化合物结构以 basisKinds 标注原子种类（A/B），渲染层据此分色。
export const v = (x=0,y=0,z=0) => ({x,y,z});
export const add = (a,b) => v(a.x+b.x,a.y+b.y,a.z+b.z);
export const sub = (a,b) => v(a.x-b.x,a.y-b.y,a.z-b.z);
export const mul = (a,k) => v(a.x*k,a.y*k,a.z*k);
export const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
export const cross = (a,b) => v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export const norm = a => Math.hypot(a.x,a.y,a.z);
export const unit = a => mul(a,1/norm(a));
const EPS = 1e-8;
const IDEAL_CA = Math.sqrt(8/3); // HCP 理想 c/a

export const crystals = {
  sc: { name:'简单立方', label:'简单立方', reciprocal:'SC', reciprocalClass:'SC', system:'cubic', atoms:1, conventionalAtoms:1, coordination:6, coordinationText:'', radius:.5, atomRadius:.5, packingFraction:Math.PI/6,
    basis:[v()], primitive:[v(1,0,0),v(0,1,0),v(0,0,1)],
    count:'8 个角点 × 1/8 = 1', contactDirection:'立方边 [100]', radiusRule:'2r = a',
    sequence:'AAAA', sequencePeriod:1, layerGeometry:'方形层', direction:'[001]', layerSpacing:'a',
    stackNote:'沿 [001] 每隔 a 一层；正方形层上下对齐。每个原子同层有 4 个最近邻，上下各 1 个。不是最密堆积。',
    reciprocalText:'SC 的倒格子仍是 SC。',
    neighborsWhy:'SC 的最近邻沿立方边方向（2r = a）：±x、±y、±z 共 6 个。' },
  bcc: { name:'体心立方', label:'体心立方', reciprocal:'FCC', reciprocalClass:'FCC', system:'cubic', atoms:2, conventionalAtoms:2, coordination:8, coordinationText:'', radius:Math.sqrt(3)/4, atomRadius:Math.sqrt(3)/4, packingFraction:Math.PI*Math.sqrt(3)/8,
    basis:[v(),v(.5,.5,.5)], primitive:[v(-.5,.5,.5),v(.5,-.5,.5),v(.5,.5,-.5)],
    count:'8 个角点 × 1/8 + 1 个体心 = 2', contactDirection:'体对角线 [111]', radiusRule:'4r = √3 a',
    sequence:'ABAB', sequencePeriod:2, layerGeometry:'方形层', direction:'[001]', layerSpacing:'a/2',
    stackNote:'沿 [001] 相邻原子层间距为 a/2；B 层相对 A 层平移 (a/2, a/2)。最近邻全部在上下相邻层，各 4 个。这里的 AB 不是 HCP 的六角密排 AB。',
    reciprocalText:'BCC 的倒格子为 FCC。',
    neighborsWhy:'BCC 的最近邻沿 4 条体对角线（4r = √3a）：每个原子周围 8 个。' },
  fcc: { name:'面心立方', label:'面心立方', reciprocal:'BCC', reciprocalClass:'BCC', system:'cubic', atoms:4, conventionalAtoms:4, coordination:12, coordinationText:'', radius:Math.sqrt(2)/4, atomRadius:Math.sqrt(2)/4, packingFraction:Math.PI/(3*Math.sqrt(2)),
    basis:[v(),v(0,.5,.5),v(.5,0,.5),v(.5,.5,0)], primitive:[v(0,.5,.5),v(.5,0,.5),v(.5,.5,0)],
    count:'8 个角点 × 1/8 + 6 个面心 × 1/2 = 4', contactDirection:'面对角线 [110]', radiusRule:'4r = √2 a',
    sequence:'ABCABC', sequencePeriod:3, layerGeometry:'三角密排层', direction:'[111]', layerSpacing:'a/√3',
    stackNote:'沿 [111] 相邻三角密排层间距为 a/√3；B、C 占不同三角凹坑，第四层回到 A。每个原子同层 6 个最近邻，上下各 3 个。',
    reciprocalText:'FCC 的倒格子为 BCC。',
    neighborsWhy:'FCC 的最近邻沿面对角线（4r = √2a）：同层 6 个 + 上下各 3 个 = 12。' },
  hcp: { name:'六方密排', label:'六方密排 (HCP)', reciprocal:'HCP', reciprocalClass:'HCP', system:'hexagonal', atoms:2, conventionalAtoms:2, coordination:12, coordinationText:'', radius:.5, atomRadius:.5, packingFraction:Math.PI/(3*Math.sqrt(2)),
    basis:[v(),v(2/3,1/3,.5)], primitive:null, // 原胞 = 六方棱柱（见 cellVectors）
    count:'六方原胞棱柱含 2 个原子（B 在 ⅔,⅓,½）；常规六方棱柱为 6 个', contactDirection:'面内 a 方向', radiusRule:'2r = a（面内）；理想 c/a = √(8/3) ≈ 1.633',
    sequence:'ABAB', sequencePeriod:2, layerGeometry:'三角密排层', direction:'[0001]', layerSpacing:'c/2（理想 c/a ≈ 1.633）',
    stackNote:'沿 [0001] 三角密排层 ABAB…：B 层占 A 层两类凹坑之一，另一类不被占据——这是它与 FCC（ABCABC）的唯一差别。配位数 12、堆积因子 74% 与 FCC 相同。',
    reciprocalText:'简单六方点阵的倒格子仍是简单六方（|b₁| = 4π/(√3a)）。',
    neighborsWhy:'HCP 的 12 个最近邻：同层 6 个（距离 a）+ 上下层各 3 个。理想 c/a 时 12 个距离全部相等；真实金属（如 Zn）常偏离理想值。' },
  diamond: { name:'金刚石结构', label:'金刚石 (C)', reciprocal:'FCC', reciprocalClass:'FCC', system:'cubic', atoms:8, conventionalAtoms:8, coordination:4, coordinationText:'', radius:Math.sqrt(3)/8, atomRadius:Math.sqrt(3)/8, packingFraction:Math.PI*Math.sqrt(3)/16,
    basis:[v(),v(0,.5,.5),v(.5,0,.5),v(.5,.5,0),v(.25,.25,.25),v(.25,.75,.75),v(.75,.25,.75),v(.75,.75,.25)],
    basisKinds:['A','A','A','A','B','B','B','B'], bLegend:'B：另一碳亚格',
    primitive:[v(0,.5,.5),v(.5,0,.5),v(.5,.5,0)],
    count:'8 个角点 × 1/8 + 6 个面心 × 1/2 + 4 个体内 = 8', contactDirection:'体对角线 [111]（键方向）', radiusRule:'键长 = √3a/4',
    sequence:'AAAA', sequencePeriod:1, layerGeometry:'双层结构', direction:'[001]', layerSpacing:'a', stackingUseBasis:true,
    stackNote:'沿 [001] 以 a 为周期重复，每层同时含两种格位。两个 FCC 子格沿体对角线错开 √3a/4。',
    reciprocalText:'布拉维格子是 FCC，倒格子常规立方边长 4π/a。',
    neighborsWhy:'每个原子被 4 个最近邻以正四面体方式包围（键角 109.47°）——共价键的方向性使配位数只有 4，与金属密堆积逻辑完全不同。' },
  nacl: { name:'氯化钠结构', label:'氯化钠 (NaCl)', reciprocal:'FCC', reciprocalClass:'FCC', system:'cubic', atoms:8, conventionalAtoms:8, coordination:6, coordinationText:'6 : 6', radius:.25, atomRadius:.25, packingFraction:null,
    basis:[v(),v(0,.5,.5),v(.5,0,.5),v(.5,.5,0),v(.5,0,0),v(0,.5,0),v(0,0,.5),v(.5,.5,.5)],
    basisKinds:['A','A','A','A','B','B','B','B'], bLegend:'B：Na⁺',
    primitive:[v(0,.5,.5),v(.5,0,.5),v(.5,.5,0)],
    count:'Cl⁻：8 角点 × 1/8 + 6 面心 × 1/2 = 4；Na⁺：12 棱 × 1/4 + 1 体心 = 4；共 8', contactDirection:'立方边 [100]（异性离子相切）', radiusRule:'r₊ + r₋ = a/2',
    sequence:'AAAA', sequencePeriod:1, layerGeometry:'正方形离子层', direction:'[001]', layerSpacing:'a', stackingUseBasis:true,
    stackNote:'沿 [001] 以 a 为周期重复，每层同时含两种离子（严格说 Na⁺/Cl⁻ 各自成面、以 a/2 交替，此处按周期合并示意）。',
    reciprocalText:'两个 FCC 子格穿插，布拉维格子仍是 FCC。',
    neighborsWhy:'每个 Na⁺ 周围 6 个 Cl⁻（八面体位），每个 Cl⁻ 周围 6 个 Na⁺——6:6 配位，一比一电荷正好抵消。' },
  cscl: { name:'氯化铯结构', label:'氯化铯 (CsCl)', reciprocal:'SC', reciprocalClass:'SC', system:'cubic', atoms:2, conventionalAtoms:2, coordination:8, coordinationText:'8 : 8', radius:.4, atomRadius:.4, packingFraction:null,
    basis:[v(),v(.5,.5,.5)], basisKinds:['A','B'], bLegend:'B：Cs⁺',
    primitive:[v(1,0,0),v(0,1,0),v(0,0,1)],
    count:'角点 8 × 1/8（Cl⁻）+ 体心 1（Cs⁺）= 2', contactDirection:'体对角线 [111]', radiusRule:'r₊ + r₋ = √3a/2',
    sequence:'AAAA', sequencePeriod:1, layerGeometry:'正方形离子层', direction:'[001]', layerSpacing:'a', stackingUseBasis:true,
    stackNote:'沿 [001] 以 a 为周期重复，每层同时含两种离子。',
    reciprocalText:'布拉维格子是简单立方（体心与角点是不同离子，不构成体心格子！）。',
    neighborsWhy:'每个 Cs⁺ 周围 8 个 Cl⁻（立方体顶点），反之亦然——8:8 配位。注意：CsCl 不是体心立方布拉维格子，因为体心与角点分属两种离子。' },
  zns: { name:'闪锌矿结构', label:'闪锌矿 (ZnS)', reciprocal:'FCC', reciprocalClass:'FCC', system:'cubic', atoms:8, conventionalAtoms:8, coordination:4, coordinationText:'4 : 4', radius:Math.sqrt(3)/8, atomRadius:Math.sqrt(3)/8, packingFraction:null,
    basis:[v(),v(0,.5,.5),v(.5,0,.5),v(.5,.5,0),v(.25,.25,.25),v(.25,.75,.75),v(.75,.25,.75),v(.75,.75,.25)],
    basisKinds:['A','A','A','A','B','B','B','B'], bLegend:'B：Zn²⁺',
    primitive:[v(0,.5,.5),v(.5,0,.5),v(.5,.5,0)],
    count:'S²⁻：4（FCC 位）；Zn²⁺：4（体内）；共 8', contactDirection:'体对角线 [111]（键方向）', radiusRule:'键长 = √3a/4',
    sequence:'AAAA', sequencePeriod:1, layerGeometry:'双层结构', direction:'[001]', layerSpacing:'a', stackingUseBasis:true,
    stackNote:'沿 [001] 以 a 为周期重复；几何与金刚石结构完全相同，只是两个子格分属不同离子。',
    reciprocalText:'布拉维格子是 FCC，倒格子常规立方边长 4π/a。',
    neighborsWhy:'每个 Zn²⁺ 被 4 个 S²⁻ 以正四面体包围（4:4 配位）——即"金刚石结构 + 两种原子"。' }
};
export function definition(type) {
  if (!Object.hasOwn(crystals,type)) throw new RangeError('Unknown crystal');
  return crystals[type];
}
export function validA(a) { if (!Number.isFinite(a)||a<=0) throw new RangeError('a must be positive'); }
// 常规晶胞三边矢（笛卡尔，nm）。立方结构为单位矢 ×a；HCP 为六方棱柱（A2 与 A1 夹 120°，第三边 c）。
export function cellVectors(type,a=1) {
  validA(a); definition(type);
  if (type==='hcp') return [v(a,0,0),v(-a/2,a*Math.sqrt(3)/2,0),v(0,0,IDEAL_CA*a)];
  return [v(a,0,0),v(0,a,0),v(0,0,a)];
}
const fracToCart = (type,b,a) => { const [A1,A2,A3]=cellVectors(type,a); return add(add(mul(A1,b.x),mul(A2,b.y)),mul(A3,b.z)); };
export function primitiveVectors(type,a=1) {
  validA(a); const d=definition(type);
  return (d.primitive ?? cellVectors(type,a)).map(p=>mul(p,a));
}
export function reciprocalVectors(vectors) {
  const [a,b,c]=vectors; const volume=dot(a,cross(b,c));
  if (!Number.isFinite(volume)||Math.abs(volume)<1e-12) throw new RangeError('Singular primitive cell');
  return [cross(b,c),cross(c,a),cross(a,b)].map(p=>mul(p,2*Math.PI/volume));
}
export function cellVolume(vectors) { return Math.abs(dot(vectors[0],cross(vectors[1],vectors[2]))); }
export const packingFraction = type => { const d=definition(type); return d.packingFraction ?? d.atoms*(4*Math.PI/3)*d.radius**3; };
export const reciprocalSide = (type,a) => { validA(a); definition(type); const per={sc:2,cscl:2,hcp:4/Math.sqrt(3)}[type] ?? 4; return per*Math.PI/a; };
function inside(p,lo,hi) { return ['x','y','z'].every(k=>p[k]>=lo-EPS&&p[k]<=hi+EPS); }
// Include all boundary faces, not only the faces generated by cells strictly inside the box.
export function realPoints(type,a=1,lo=0,hi=1) {
  validA(a); const def=definition(type); const [A1,A2,A3]=cellVectors(type,a); const points=[];
  for(let i=Math.floor(lo)-1;i<=Math.ceil(hi);i++) for(let j=Math.floor(lo)-1;j<=Math.ceil(hi);j++) for(let k=Math.floor(lo)-1;k<=Math.ceil(hi);k++) {
    const base=add(add(mul(A1,i),mul(A2,j)),mul(A3,k));
    for(let bi=0;bi<def.basis.length;bi++) {
      const p=add(base,fracToCart(type,def.basis[bi],a));
      if(inside(p,lo,hi)) points.push(def.basisKinds?{...p,k:def.basisKinds[bi]}:p);
    }
  }
  return points;
}
// 通用判定：把点解回晶胞分数坐标 f，当且仅当存在某个 basis b 使 f−b 各分量皆为整数时是格点。
// 对立方结构（单位晶胞矢）与旧实现逐点等价。
export function isLatticePoint(type, point, a=1) {
  validA(a); const def=definition(type); const [A1,A2,A3]=cellVectors(type,a);
  const V=dot(A1,cross(A2,A3));
  const f=[dot(point,cross(A2,A3))/V, dot(A1,cross(point,A3))/V, dot(A1,cross(A2,point))/V];
  const nearInt=x=>Math.abs(x-Math.round(x))<1e-6;
  return def.basis.some(b=>nearInt(f[0]-b.x)&&nearInt(f[1]-b.y)&&nearInt(f[2]-b.z));
}
export function pointKind(p,side) {
  const edges=['x','y','z'].filter(k=>Math.abs(p[k])<EPS||Math.abs(p[k]-side)<EPS).length;
  return edges===3?'corner':edges===1?'face':'body';
}
// Build G from integer primitive coefficients, then clip in Cartesian space to a conventional cube.
export function reciprocalPoints(type,a=1,lo=0,hi=1) {
  const av=primitiveVectors(type,a), bv=reciprocalVectors(av), side=reciprocalSide(type,a);
  const maxAbs=Math.max(Math.abs(lo),Math.abs(hi))*side;
  const bounds=av.map(p=>Math.ceil((Math.abs(p.x)+Math.abs(p.y)+Math.abs(p.z))*maxAbs/(2*Math.PI)+EPS));
  const points=[];
  for(let h=-bounds[0];h<=bounds[0];h++) for(let k=-bounds[1];k<=bounds[1];k++) for(let l=-bounds[2];l<=bounds[2];l++) {
    const p=add(add(mul(bv[0],h),mul(bv[1],k)),mul(bv[2],l));
    if(inside(p,lo*side,hi*side)) points.push({...p,indices:[h,k,l]});
  }
  return points;
}
export function nearestShell(type,a=1) {
  const points=realPoints(type,a,-1,1).filter(p=>norm(p)>EPS);
  const distance=Math.min(...points.map(norm));
  return {distance,points:points.filter(p=>Math.abs(norm(p)-distance)<1e-6)};
}
export function contactPath(type,a=1) {
  const paths={ sc:[v(),v(1,0,0)], bcc:[v(),v(.5,.5,.5),v(1,1,1)], fcc:[v(),v(.5,.5,0),v(1,1,0)],
    diamond:[v(),v(.25,.25,.25)], nacl:[v(),v(.5,0,0)], cscl:[v(),v(.5,.5,.5)], zns:[v(),v(.25,.25,.25)], hcp:[v(),v(1,0,0)] };
  return (paths[type]||paths.sc).map(p=>mul(p,a));
}
// Conventional cubic (111), x+y+z=a. This is not the primitive-index (111) for BCC/FCC.
export const plane111 = a => [v(a,0,0),v(0,a,0),v(0,0,a)];
export function primitiveVertices(vectors) {
  return Array.from({length:8},(_,mask)=>vectors.reduce((p,b,i)=>mask&(1<<i)?add(p,b):p,v()));
}
export function stackLabel(type, layer) {
  const d = definition(type);
  if (!Number.isInteger(layer) || layer < 0) throw new RangeError('layer must be a non-negative integer');
  return d.sequence[layer % d.sequencePeriod];
}
export function stackingLayer(type,a=1,layer=0) {
  validA(a); definition(type);
  if(!Number.isInteger(layer)||layer<0||layer>31) throw new RangeError('layer: 0..31');
  if(type==='sc') return { label:stackLabel(type,layer), spacing:a, normalCoordinate:layer*a, offset:v(0,0,layer*a), inPlaneBasis:[v(a,0,0),v(0,a,0)] };
  if(type==='bcc') {
    const shift=(layer%2)*a/2;
    return { label:stackLabel(type,layer), spacing:a/2, normalCoordinate:layer*a/2, offset:v(shift,shift,layer*a/2), inPlaneBasis:[v(a,0,0),v(0,a,0)] };
  }
  if(type==='hcp') {
    const c=IDEAL_CA*a, z=layer*c/2, odd=layer%2===1;
    return { label:stackLabel(type,layer), spacing:c/2, normalCoordinate:z,
      offset:odd?v(a/2,a*Math.sqrt(3)/6,z):v(0,0,z),
      inPlaneBasis:[v(a,0,0),v(-a/2,a*Math.sqrt(3)/2,0)] };
  }
  if(definition(type).stackingUseBasis) { // 化合物：沿 [001] 以 a 为周期，每层完整 basis（含两种离子/原子）
    return { label:stackLabel(type,layer), spacing:a, normalCoordinate:layer*a, offset:v(0,0,layer*a), inPlaneBasis:[v(a,0,0),v(0,a,0)] };
  }
  const offsets=[v(0,0,0),v(0,.5,.5),v(1,.5,.5)];
  const offset=add(offsets[layer%3],mul(v(1,1,1),Math.floor(layer/3)));
  return { label:stackLabel(type,layer), spacing:a/Math.sqrt(3), normalCoordinate:layer*a/Math.sqrt(3), offset:mul(offset,a), inPlaneBasis:[mul(v(.5,-.5,0),a),mul(v(.5,0,-.5),a)] };
}
// 化合物结构（stackingUseBasis）的层内"种子点"是完整 basis（带种类），其余结构每层单一种子。
export function stackingPoints(type,a=1,layers=4) {
  validA(a); const def=definition(type);
  if(!Number.isInteger(layers)||layers<1||layers>32) throw new RangeError('layers: 1..32');
  const points=[];
  for(let layer=0;layer<layers;layer++) {
    const info=stackingLayer(type,a,layer);
    const seeds=def.stackingUseBasis
      ? def.basis.map((b,bi)=>({ p:add(info.offset,fracToCart(type,b,a)), k:def.basisKinds?.[bi] }))
      : [{ p:info.offset }];
    for(const s of seeds) for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const p=add(s.p,add(mul(info.inPlaneBasis[0],i),mul(info.inPlaneBasis[1],j)));
      points.push({...p,layer,label:info.label,...(s.k?{k:s.k}:{})});
    }
  }
  return points;
}
export const stackNormal = type => type==='fcc'?unit(v(1,1,1)):v(0,0,1);
// 第一布里渊区 = 倒格子的 Wigner–Seitz 原胞。归一化到 2π/a 单位（SC 胞棱 = 1）。
// 通用构造：对全部近邻倒格点的中垂面取三三交点，保留满足所有半空间约束的顶点；
// 棱 = 恰好共享 ≥2 个紧致面的顶点对。
export function brillouinZone(type, a=1) {
  validA(a); definition(type);
  const pts = reciprocalPoints(type, 1, -3, 3).map(p => mul(p, a/(2*Math.PI))).filter(p => norm(p) > 1e-9);
  const minD = Math.min(...pts.map(norm));
  let planes = pts.filter(p => norm(p) <= minD*2.2 + 1e-9).map(p => ({ n: p, d2: dot(p,p)/2 }));
  if (type === 'hcp') {
    // 理想 c/a 下，(h,k,l≠0) 型混合平面的中垂面恰好穿过六方棱柱的棱（相切，不切割）——
    // 数值上属退化构型，会产生多余顶点；剔除后体积不变、形状即教科书六方棱柱
    planes = planes.filter(p => Math.hypot(p.n.x, p.n.y) < 1e-9 || Math.abs(p.n.z) < 1e-9);
  }
  const tol = 1e-7;
  const seen = {}; const verts = []; const tight = [];
  const seenHas = (k) => Object.hasOwn(seen, k); // seen 存的是顶点索引，索引 0 是合法值——不能用 falsy 判断
  const det3 = (u,v,w) => dot(u, cross(v,w));
  for (let i=0;i<planes.length;i++) for (let j=i+1;j<planes.length;j++) for (let k=j+1;k<planes.length;k++) {
    const A=planes[i].n, B=planes[j].n, C=planes[k].n;
    const det = det3(A,B,C);
    if (Math.abs(det) < 1e-9) continue;
    const d1=planes[i].d2, d2=planes[j].d2, d3=planes[k].d2;
    // v = (d1 (B×C) + d2 (C×A) + d3 (A×B)) / det（Cramer 法则）
    const v = mul(add(add(mul(cross(B,C),d1), mul(cross(C,A),d2)), mul(cross(A,B),d3)), 1/det);
    if (planes.every(pl => dot(v, pl.n) <= pl.d2 + tol)) {
      const key = [v.x,v.y,v.z].map(x => x.toFixed(5)).join('|');
      if (!seenHas(key)) { seen[key] = verts.length; verts.push(v); tight.push(new Set()); }
      const idx = seen[key];
      tight[idx].add(i); tight[idx].add(j); tight[idx].add(k);
    }
  }
  const edges = [];
  for (let i=0;i<verts.length;i++) for (let j=i+1;j<verts.length;j++) {
    let shared = 0; for (const s of tight[i]) if (tight[j].has(s)) shared++;
    if (shared >= 2) edges.push([i,j]);
  }
  return { V: verts, E: edges };
}
export function dualityError(type,a) {
  const av=primitiveVectors(type,a),bv=reciprocalVectors(av);
  return Math.max(...av.flatMap((p,i)=>bv.map((q,j)=>Math.abs(dot(p,q)-(i===j?2*Math.PI:0)))));
}
// ---------- 衍射（XRD）：结构因子 / 晶面间距 / 粉末峰位 ----------
const TAU_C = Math.PI * 2;
// 结构因子 |F(hkl)|：对晶胞内全部 basis 求相位和（f=1）。F=0 即"消光"。
// basis 为晶胞分数坐标——立方与六方通用，消光规律自动从结构得出。
export function structureFactor(type, h, k, l) {
  const def = definition(type); let re = 0, im = 0;
  for (const b of def.basis) {
    const ph = TAU_C * (h * b.x + k * b.y + l * b.z);
    re += Math.cos(ph); im += Math.sin(ph);
  }
  return Math.hypot(re, im);
}
// 晶面间距 d(hkl)：立方 a/√(h²+k²+l²)；六方 1/√(4/3·(h²+hk+k²)/a² + l²/c²)（理想 c/a）
export function dHkl(type, h, k, l, a=1) {
  validA(a);
  if (type === 'hcp') { const c = Math.sqrt(8/3); const q = (4/3)*(h*h + h*k + k*k)/(a*a) + (l*l)/(c*c*a*a); return 1/Math.sqrt(q); }
  return a / Math.sqrt(h*h + k*k + l*l);
}
function cubicMultiplicity(h, k, l) {
  const nz = [h,k,l].filter(x => x !== 0).length;
  if (nz === 3) return (h===k || k===l || h===l) ? 24 : 48;
  if (nz === 2) return (h===k || k===l || h===l) ? 12 : 24;
  return 6;
}
// 粉末衍射峰表：d 由小到大（2θ 由小到大），I = |F|² × 多重性（相对值）
export function powderPeaks(type, a=1, lambda=0.5, maxIndex=5) {
  const out = []; const seenD = new Set();
  const lim = maxIndex;
  for (let h = -lim; h <= lim; h++) for (let k = -lim; k <= lim; k++) for (let l = 0; l <= lim; l++) {
    if (!h && !k && !l) continue;
    const F = structureFactor(type, h, k, l);
    if (F < 1e-9) continue;
    const d = dHkl(type, Math.abs(h), Math.abs(k), l, a);
    const key = d.toFixed(4);
    if (seenD.has(key)) continue; seenD.add(key);
    const s = lambda / (2 * d); if (s > 1 || s <= 0) continue;
    const tt = 2 * Math.asin(s) * 180 / Math.PI;
    out.push({ hkl: `${Math.abs(h)}${Math.abs(k)}${Math.abs(l)}`, F: Math.round(F*100)/100, d, tt: Math.round(tt*100)/100, I: F * F });
  }
  out.sort((x, y) => x.tt - y.tt);
  const maxI = Math.max(...out.map(p => p.I), 1e-9);
  out.forEach(p => { p.rel = Math.round(p.I / maxI * 100); });
  return out;
}
