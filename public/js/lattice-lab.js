import {
  crystals,
  primitiveVectors,
  reciprocalVectors,
  reciprocalSide,
  realPoints,
  reciprocalPoints,
  nearestShell,
  stackingPoints,
  stackLabel,
  stackNormal,
  cellVolume,
  dualityError,
  brillouinZone,
  contactPath,
  plane111,
  add,
  mul,
  dot,
  cross,
  unit,
  norm as length
} from './crystal-model.js?v=0.31.0';
import { resizeCanvas } from './canvas-util.js?v=0.31.0';
import { labTouch } from './notes-map.js?v=0.31.0';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const TAU = Math.PI * 2;

// 供外部（判题反馈的「→ 去验证」按钮）切换晶格视图模式；init 时注入真正的实现
let modeChanger = null;
export function setLatticeMode(mode) { modeChanger?.(mode); }
// 只在晶格页可见时运行自动旋转循环：隐藏画布的后台重绘会占用主线程
let latticeActive = true;
export function setLatticeActive(active) {
  latticeActive = active;
  if (active) {
    // 页面切入：隐藏期间量不到容器宽，此刻按真实宽度重排（HiDPI 响应式渲染）
    state.ctx = resizeCanvas(state.canvas, 1100, 650);
    resizeCanvas(document.getElementById('stackingCanvas'), 400, 270);
  }
  if (active && state.playing && !state.dragging) requestAnimationFrame(draw);
  if (active && !state.playing && !state.dragging) draw();
}

const state = {
  canvas: null, ctx: null, a: 1.2, extent: 1, structure: 'sc', mode: 'real', gsel: [1, 0, 0],
  playing: false, yaw: -0.72, pitch: 0.48, roll: 0, zoom: 1, dragging: false,
  dragStart: null, showCell: true, showVectors: false, showPlane: false, showBZ: false,
  atomStyle: 'small', stackLayers: 4, stackExpansion: 1, animationId: 0, rotSpeed: 1, atomAlpha: 1, atomBrightness: 1
};

// 向量运算统一来自 crystal-model.js（此前这里复制了一份，且 sub/average 从未使用）


function project(point, center, scale) {
  const cy=Math.cos(state.yaw), sy=Math.sin(state.yaw), cp=Math.cos(state.pitch), sp=Math.sin(state.pitch), cr=Math.cos(state.roll), sr=Math.sin(state.roll);
  let x=point.x*cy-point.z*sy, z=point.x*sy+point.z*cy;
  let y=point.y*cp-z*sp; z=point.y*sp+z*cp;
  const rx=x*cr-y*sr, ry=x*sr+y*cr;
  const camera=10, perspective=camera/Math.max(2.4,camera-z);
  return {x:center.x+rx*scale*perspective,y:center.y-ry*scale*perspective,depth:z,perspective};
}

function line(ctx,a,b,center,scale,color,width=1,dash=[]) {
  const pa=project(a,center,scale), pb=project(b,center,scale);
  ctx.save(); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(pa.x,pa.y); ctx.lineTo(pb.x,pb.y); ctx.stroke(); ctx.restore();
}
function arrow(ctx,a,b,center,scale,color,label='') {
  const pa=project(a,center,scale), pb=project(b,center,scale), angle=Math.atan2(pb.y-pa.y,pb.x-pa.x);
  ctx.save(); ctx.strokeStyle=color; ctx.fillStyle=color; ctx.lineWidth=1.8;
  ctx.beginPath(); ctx.moveTo(pa.x,pa.y); ctx.lineTo(pb.x,pb.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(pb.x,pb.y); ctx.lineTo(pb.x-8*Math.cos(angle-.45),pb.y-8*Math.sin(angle-.45)); ctx.lineTo(pb.x-8*Math.cos(angle+.45),pb.y-8*Math.sin(angle+.45)); ctx.closePath(); ctx.fill();
  if(label){ctx.font='11px system-ui';ctx.fillText(label,pb.x+6,pb.y-6);} ctx.restore();
}
function cube(ctx,center,scale,half,color,dash=[]) {
  const c=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(p=>({x:p[0]*half,y:p[1]*half,z:p[2]*half}));
  [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([a,b])=>line(ctx,c[a],c[b],center,scale,color,1.2,dash));
}
// 常规晶胞线框：统一画在 [0,1]³（以原点原子为一个角点）。三种结构的角点/面心/体心都因此落在真实格位上。
// 此前画在原点对称的 [-½,½]³，只有 BCC 碰巧角点全是原子——SC 看起来像体心立方、FCC 角点悬空，与事实卡叙述矛盾。
function cellCube(ctx,center,scale,color,dash=[]) {
  const c=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(p=>({x:p[0],y:p[1],z:p[2]}));
  [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([a,b])=>line(ctx,c[a],c[b],center,scale,color,1.2,dash));
}
function primitiveCell(ctx,center,scale,vectors,color) {
  const origin=mul(add(add(vectors[0],vectors[1]),vectors[2]),-.5);
  const pts=Array.from({length:8},(_,m)=>add(origin,add(m&1?vectors[0]:{x:0,y:0,z:0},add(m&2?vectors[1]:{x:0,y:0,z:0},m&4?vectors[2]:{x:0,y:0,z:0}))));
  [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]].forEach(([a,b])=>line(ctx,pts[a],pts[b],center,scale,color,1.4,[5,4]));
}
function point(ctx,point,center,scale,color,radius,label='',pre) {
  const p=pre||project(point,center,scale), r=Math.max(2.4,radius*p.perspective);
  const amber=color==='amber';
  ctx.save(); ctx.globalAlpha=.88*state.atomAlpha; ctx.beginPath(); ctx.arc(p.x,p.y,r+4,0,TAU); ctx.fillStyle=amber?'rgba(255,202,122,.13)':color==='purple'?'rgba(191,156,255,.13)':'rgba(118,227,209,.13)'; ctx.fill();
  ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fillStyle=amber?'#ffca7a':color==='purple'?'#bf9cff':'#76e3d1';ctx.globalAlpha=state.atomAlpha;ctx.fill();
  if(state.atomBrightness<1){ ctx.globalAlpha=state.atomAlpha*(1-state.atomBrightness); ctx.fillStyle='#0a1622'; ctx.fill(); } // 亮度压暗：在球面上叠一层深色
  ctx.beginPath();ctx.arc(p.x-r*.34,p.y-r*.38,Math.max(1,r*.2),0,TAU);ctx.fillStyle='#fff';ctx.globalAlpha=.7*state.atomAlpha*state.atomBrightness;ctx.fill();
  if(label){ctx.globalAlpha=.95;ctx.fillStyle=amber?'#ffe2b3':color==='purple'?'#d7c5ff':'#bdfcf2';ctx.font='10px system-ui';ctx.fillText(label,p.x+r+5,p.y-r-4);} ctx.restore();
}
function layerColor(layer) { return ['#76e3d1','#ffca7a','#bf9cff'][layer%3]; }
function drawLayerPlanes(ctx,points,center,scale) {
  for(const layer of [...new Set(points.map(p=>p.layer))]) {
    const ps=points.filter(p=>p.layer===layer), minX=Math.min(...ps.map(p=>p.x))-.42, maxX=Math.max(...ps.map(p=>p.x))+.42;
    const minZ=Math.min(...ps.map(p=>p.z))-.42, maxZ=Math.max(...ps.map(p=>p.z))+.42, y=ps[0].y;
    const corners=[{x:minX,y,z:minZ},{x:maxX,y,z:minZ},{x:maxX,y,z:maxZ},{x:minX,y,z:maxZ}].map(p=>project(p,center,scale));
    ctx.save();ctx.beginPath();corners.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=layerColor(layer)+'16';ctx.fill();ctx.strokeStyle=layerColor(layer)+'55';ctx.setLineDash([4,5]);ctx.stroke();ctx.restore();
  }
}
function drawLayerBonds(ctx,points,center,scale) {
  for(const layer of [...new Set(points.map(p=>p.layer))]) {
    const ps=points.filter(p=>p.layer===layer), distances=[];
    for(let i=0;i<ps.length;i++) for(let j=i+1;j<ps.length;j++) {
      const d=Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z); if(d>1e-7) distances.push(d);
    }
    const nearest=Math.min(...distances);
    for(let i=0;i<ps.length;i++) for(let j=i+1;j<ps.length;j++) {
      const d=Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);
      if(Math.abs(d-nearest)<nearest*.08) line(ctx,ps[i],ps[j],center,scale,layerColor(layer)+'8c',1.25,[3,4]);
    }
  }
}
function axes(ctx,center,scale) {
  arrow(ctx,{x:0,y:0,z:0},{x:1.25,y:0,z:0},center,scale,'#ff8c91','x');
  arrow(ctx,{x:0,y:0,z:0},{x:0,y:1.25,z:0},center,scale,'#76e3d1','y');
  arrow(ctx,{x:0,y:0,z:0},{x:0,y:0,z:1.25},center,scale,'#bf9cff','z');
}
// 分层堆叠视图的坐标已被重映射（x=层内 u、y=层法向 n、z=层内 v），沿用 x/y/z 标签会把世界轴标错
function axesUVN(ctx,center,scale) {
  arrow(ctx,{x:0,y:0,z:0},{x:1.25,y:0,z:0},center,scale,'#ff8c91','u 层内');
  arrow(ctx,{x:0,y:0,z:0},{x:0,y:1.25,z:0},center,scale,'#76e3d1','n 法向');
  arrow(ctx,{x:0,y:0,z:0},{x:0,y:0,z:1.25},center,scale,'#bf9cff','v 层内');
}
function drawPlane111(ctx,center,scale) {
  // 截面取模型层的 plane111：x+y+z=a，顶点 (a,0,0)/(0,a,0)/(0,0,a) 对三种结构都是真实格点；
  // FCC 的面心原子还恰好落在三条边的中点（教科书式 (111) 三角截面）。此前自绘的 x+y+z=a/2 平面对 SC/FCC 是间隙面。
  const p=plane111(1).map(v=>project(v,center,scale));
  ctx.save();ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fillStyle='rgba(255,202,122,.16)';ctx.fill();ctx.strokeStyle='rgba(255,202,122,.7)';ctx.stroke();ctx.fillStyle='#ffca7a';ctx.font='10px system-ui';ctx.fillText('(111) 常规坐标截面',p[1].x+5,p[1].y-6);ctx.restore();
}
function contact(ctx,center,scale,type) {
  // 接触路径来自模型层 contactPath()：SC 沿 [100] 立方边、BCC 沿 [111] 体对角线、FCC 沿 [110] 面对角线。
  // 此前在视图里硬编码的路径端点不在格点上（SC 的路径悬空碰不到任何原子）。
  const pts=contactPath(type,1); for(let i=0;i<pts.length-1;i++) line(ctx,pts[i],pts[i+1],center,scale,'#ffca7a',3); const mid=mul(add(pts[0],pts[pts.length-1]),.5), p=project(mid,center,scale); ctx.save();ctx.fillStyle='#ffca7a';ctx.font='10px system-ui';ctx.fillText('接触路径',p.x+5,p.y-5);ctx.restore();
}
function neighbors(ctx,center,scale,type) {
  const shell=nearestShell(type,1);
  shell.points.forEach(p=>line(ctx,{x:0,y:0,z:0},p,center,scale,'rgba(255,202,122,.64)',1.65,[3,3]));
  const p=project({x:0,y:0,z:0},center,scale);ctx.save();ctx.strokeStyle='#ffca7a';ctx.beginPath();ctx.arc(p.x,p.y,7,0,TAU);ctx.stroke();ctx.fillStyle='#ffca7a';ctx.font='10px system-ui';ctx.fillText('最近邻 ' + shell.points.length + ' 个',p.x+10,p.y-7);ctx.restore();
}
function sceneLabel(ctx,text,x){ctx.fillStyle='#93a8ba';ctx.font='11px system-ui';ctx.fillText(text,x,24);}

function realScene(ctx,box,mode) {
  const d=crystals[state.structure], points=realPoints(state.structure,1,-state.extent,state.extent).map(p=>({x:p.x,y:p.y,z:p.z}));
  const center={x:box.x+box.width/2,y:box.y+box.height/2+18};
  const world=Math.max(1.45,state.extent+0.85), scale=Math.min(box.width,box.height)*.36/world*state.zoom*(state.a/1.2);
  const label=mode==='neighbors'?'真实空间 · 最近邻壳层':'真实空间 · ' + d.label + ' 常规晶胞'; sceneLabel(ctx,label,box.x+18);
  axes(ctx,center,scale*1.03);
  if(state.showCell) cellCube(ctx,center,scale,'rgba(118,227,209,.42)');
  if(state.showVectors) primitiveCell(ctx,center,scale,primitiveVectors(state.structure,1),'rgba(154,244,229,.72)');
  if(state.showPlane) drawPlane111(ctx,center,scale);
  if(mode==='neighbors') neighbors(ctx,center,scale,state.structure); else contact(ctx,center,scale,state.structure);
  // 接触球：半径 = atomRadius×a（理想硬球，最近邻恰好相切）；缩小球：22% 半径便于看内部
  points.map(p=>({p,pr:project(p,center,scale)})).sort((a,b)=>a.pr.depth-b.pr.depth).forEach(({p,pr})=>point(ctx,p,center,scale,p.k==='B'?'amber':'teal',scale*d.atomRadius*(state.atomStyle==='contact'?1:.22),'',pr));
  ctx.save();ctx.fillStyle='#74899b';ctx.font='10px system-ui';ctx.fillText('硬球半径仅用于视觉比例；晶胞边长 a=' + state.a.toFixed(1) + ' nm',box.x+18,box.y+box.height-10);ctx.restore();
}
// 倒格点按 2π 归一化（画面上的单位坐标）；点选和绘制共用同一套相机
function reciprocalPointsNorm() {
  return reciprocalPoints(state.structure,1,-state.extent,state.extent).map(p=>({x:p.x/(2*Math.PI),y:p.y/(2*Math.PI),z:p.z/(2*Math.PI),indices:p.indices}));
}
function reciprocalCamera(box) {
  const d=crystals[state.structure], conventionalHalf=d.reciprocalClass==='SC'?1:2;
  const world=Math.max(conventionalHalf+.6,state.extent+1);
  return {center:{x:box.x+box.width/2,y:box.y+box.height/2+18}, scale:Math.min(box.width,box.height)*.35/world*state.zoom*(1.2/state.a), conventionalHalf};
}
function reciprocalBox() { return state.mode==='compare'?{x:582,y:42,width:500,height:566}:{x:18,y:42,width:1064,height:566}; }
function reciprocalScene(ctx,box) {
  const d=crystals[state.structure], points=reciprocalPointsNorm(), {center,scale,conventionalHalf}=reciprocalCamera(box);
  sceneLabel(ctx,'倒空间 · ' + d.reciprocalClass + '（G = h b₁ + k b₂ + l b₃）',box.x+18); axes(ctx,center,scale*1.03);
  const rv=reciprocalVectors(primitiveVectors(state.structure,1)).map(v=>mul(v,1/(2*Math.PI)));
  if(state.showCell) {
    if(state.structure==='hcp') {
      // 六方点阵的常规倒晶胞是菱方棱柱（b1、b2 夹 120°，沿 b3 拉伸）——立方线框对 HCP 是误导
      const [b1,b2,b3]=rv;
      const C=(i,j,k)=>({x:(i-.5)*b1.x+(j-.5)*b2.x+(k-.5)*b3.x,y:(i-.5)*b1.y+(j-.5)*b2.y+(k-.5)*b3.y,z:(i-.5)*b1.z+(j-.5)*b2.z+(k-.5)*b3.z});
      const P=[C(0,0,0),C(1,0,0),C(1,1,0),C(0,1,0),C(0,0,1),C(1,0,1),C(1,1,1),C(0,1,1)];
      [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(([a,b])=>line(ctx,P[a],P[b],center,scale,'rgba(191,156,255,.45)',1.2));
    } else cube(ctx,center,scale,conventionalHalf,'rgba(191,156,255,.45)');
  }
  if(state.showVectors) primitiveCell(ctx,center,scale,rv,'rgba(215,188,255,.75)');
  points.map(p=>({p,pr:project(p,center,scale)})).sort((a,b)=>a.pr.depth-b.pr.depth).forEach(({p,pr})=>point(ctx,p,center,scale,'purple',4.2,p.indices.every(v=>v===0)?'G=0':'',pr));
  {
    const [h,k,l]=state.gsel, gD={x:rv[0].x*h+rv[1].x*k+rv[2].x*l, y:rv[0].y*h+rv[1].y*k+rv[2].y*l, z:rv[0].z*h+rv[1].z*k+rv[2].z*l};
    const gp=project(gD,center,scale);
    arrow(ctx,{x:0,y:0,z:0},gD,center,scale,'#ffca7a','G('+state.gsel.join(',')+')');
    ctx.save();ctx.strokeStyle='#ffca7a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(gp.x,gp.y,9,0,TAU);ctx.stroke();ctx.restore();
  }
  // 第一布里渊区（Wigner–Seitz 胞）金色线框 + Γ 点标注
  if(state.showBZ) {
    const bz=brillouinZone(state.structure,1);
    ctx.setLineDash([]); ctx.strokeStyle='rgba(255,202,122,.95)'; ctx.lineWidth=2;
    bz.E.forEach(([i,j])=>line(ctx,bz.V[i],bz.V[j],center,scale,'rgba(255,202,122,.95)',2));
    const g=project({x:0,y:0,z:0},center,scale);
    ctx.beginPath();ctx.arc(g.x,g.y,4,0,TAU);ctx.fillStyle='#ffca7a';ctx.fill();
    ctx.fillStyle='#ffca7a';ctx.font='700 12px Georgia, serif';ctx.fillText('Γ',g.x+7,g.y-7);
  }
  ctx.save();ctx.fillStyle='#8791ab';ctx.font='10px system-ui';ctx.fillText('真实倒格子数值带 2π/a；点一个倒格点选 G',box.x+18,box.y+box.height-10);ctx.restore();
}
function compare(ctx) {
  realScene(ctx,{x:18,y:42,width:500,height:566},'real'); reciprocalScene(ctx,{x:582,y:42,width:500,height:566});
  ctx.save();ctx.strokeStyle='rgba(178,198,212,.24)';ctx.setLineDash([3,7]);ctx.beginPath();ctx.moveTo(525,315);ctx.lineTo(575,315);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#8898a8';ctx.font='10px system-ui';ctx.fillText('a 增大 → b 变小',510,302);ctx.restore();
}
function stackingScene(ctx,box) {
  const d=crystals[state.structure], raw=stackingPoints(state.structure,state.a,state.stackLayers), normal=stackNormal(state.structure);
  const first=state.structure==='fcc'?unit({x:.5,y:-.5,z:0}):{x:1,y:0,z:0}, second=unit(cross(normal,first));
  const pts=raw.map(p=>({x:dot(p,first),y:dot(p,normal)*state.stackExpansion,z:dot(p,second),layer:p.layer,label:p.label}));
  const min={x:Math.min(...pts.map(p=>p.x)),y:Math.min(...pts.map(p=>p.y)),z:Math.min(...pts.map(p=>p.z))}, max={x:Math.max(...pts.map(p=>p.x)),y:Math.max(...pts.map(p=>p.y)),z:Math.max(...pts.map(p=>p.z))};
  const center={x:box.x+box.width/2,y:box.y+box.height/2+20}, extent=Math.max(max.x-min.x,max.y-min.y,max.z-min.z)/2+.5, scale=Math.min(box.width,box.height)*.34/extent*state.zoom;
  const visibleSequence=Array.from({length:state.stackLayers},(_,i)=>stackLabel(state.structure,i)).join('');
  sceneLabel(ctx,'分层堆叠 · ' + d.direction + ' · ' + d.layerGeometry + ' · ' + visibleSequence,box.x+18); axesUVN(ctx,center,scale*.8);
  drawLayerPlanes(ctx,pts,center,scale); drawLayerBonds(ctx,pts,center,scale);
  const colors=['teal','amber','purple']; pts.map(p=>({p,pr:project(p,center,scale)})).sort((a,b)=>a.pr.depth-b.pr.depth).forEach(({p,pr})=>point(ctx,p,center,scale,colors[p.layer%3],scale*d.atomRadius*(state.atomStyle==='contact'?1:.38),p.label,pr));
  for(let i=0;i<Math.min(6,state.stackLayers);i++){ const sample=pts.find(p=>p.layer===i); if(sample){ const q=project(sample,center,scale);ctx.save();ctx.fillStyle=layerColor(i);ctx.font='700 11px system-ui';ctx.fillText('层 '+(i+1)+' · '+stackLabel(state.structure,i),box.x+18,box.y+42+i*16);ctx.restore(); } }
  ctx.save();ctx.fillStyle='#93a8ba';ctx.font='10px system-ui';ctx.fillText('当前显示 ' + state.stackLayers + ' 层；展开倍数 ' + state.stackExpansion.toFixed(2) + '×（仅视觉）',box.x+18,box.y+box.height-10);ctx.restore();
}
function drawStacking2D(canvas) {
  const ctx=canvas.getContext('2d'), width=400, height=270, d=crystals[state.structure], layers=Math.min(6,state.stackLayers), points=stackingPoints(state.structure,state.a,layers);
  ctx.clearRect(0,0,width,height);ctx.fillStyle='#0a1420';ctx.fillRect(0,0,width,height);
  const normal=state.structure==='fcc'?unit({x:1,y:1,z:1}):{x:0,y:0,z:1}, first=state.structure==='fcc'?unit({x:1,y:-1,z:0}):{x:1,y:0,z:0}, second=cross(normal,first);
  const q=points.map(p=>({layer:p.layer,label:p.label,u:dot(p,first),v:dot(p,second)})), minU=Math.min(...q.map(p=>p.u)), maxU=Math.max(...q.map(p=>p.u)), minV=Math.min(...q.map(p=>p.v)), maxV=Math.max(...q.map(p=>p.v));
  const top=21,bottom=18,row=(height-top-bottom)/layers,left=42,scale=Math.min(26,(width-left-10)/Math.max(1,maxU-minU)), colors={A:'#76e3d1',B:'#ffca7a',C:'#bf9cff'};
  ctx.fillStyle='#9ab0c1';ctx.font='10px system-ui';ctx.fillText('同一平面投影 · 颜色表示层位',8,12);
  for(let i=0;i<layers;i++){ const layer=q.filter(p=>p.layer===i), cy=top+row*i+row/2, label=stackLabel(state.structure,i);ctx.fillStyle=i%2?'rgba(151,184,205,.035)':'rgba(151,184,205,.08)';ctx.fillRect(0,top+i*row,width,row);ctx.fillStyle=colors[label];ctx.font='700 11px system-ui';ctx.fillText(label,15,cy+4);layer.forEach(p=>{const x=left+(p.u-minU)*scale,y=cy+(p.v-(minV+maxV)/2)*Math.min(4,scale*.18);ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.fillStyle=colors[p.label];ctx.fill();ctx.beginPath();ctx.arc(x-1.3,y-1.5,1.2,0,TAU);ctx.fillStyle='#fff';ctx.globalAlpha=.65;ctx.fill();ctx.globalAlpha=1;});}
  ctx.fillStyle='#73879b';ctx.font='9px system-ui';ctx.fillText(d.direction+' · 相邻层距 '+d.layerSpacing,8,height-4);
}
function updateFacts() {
  const d=crystals[state.structure], av=primitiveVectors(state.structure,state.a), rv=reciprocalVectors(av), side=reciprocalSide(state.structure,state.a);
  const set=(id,value)=>{const e=document.getElementById(id);if(e)e.textContent=value;};
  set('factStructure',d.label+' · '+state.structure.toUpperCase()); set('factAtoms',String(d.conventionalAtoms));set('factCount',d.count);set('factCoordination',d.coordinationText||String(d.coordination));set('factPacking',d.packingFraction==null?'—':(d.packingFraction*100).toFixed(1)+'%');set('factContact',d.contactDirection);set('factRadiusRule',d.radiusRule);set('factLayerSpacing','沿 '+d.direction+' · '+d.layerGeometry+' · 层间距 '+d.layerSpacing);set('stackingDirection',d.direction+' · '+d.layerGeometry);set('stackSequence',Array.from({length:Math.min(6,state.stackLayers)},(_,i)=>stackLabel(state.structure,i)).join(' → '));set('stackingNote',d.stackNote);set('factReciprocal',state.structure.toUpperCase()+' ↔ '+d.reciprocalClass);set('factReciprocalText',d.reciprocalText);set('factModelCheck',dualityError(state.structure,state.a).toExponential(1));set('reciprocalSideValue',side.toFixed(2)+' nm⁻¹');set('primitiveVolumeValue',cellVolume(primitiveVectors(state.structure,state.a)).toFixed(3)+' nm³');set('overlayA',state.a.toFixed(1));set('overlayB',length(rv[0]).toFixed(2));
  {
    const [h,k,l]=state.gsel, gv=add(add(mul(rv[0],h),mul(rv[1],k)),mul(rv[2],l)), glen=length(gv), gd=TAU/glen;
    const close=x=>Math.abs(x-Math.round(x))<1e-9?String(Math.round(x)):x.toFixed(3);
    set('gVector','('+state.gsel.join(', ')+') → ('+gv.x.toFixed(2)+', '+gv.y.toFixed(2)+', '+gv.z.toFixed(2)+') nm⁻¹');
    if(glen<1e-9){ set('gLength','0'); set('gSpacing','—（G = 0 没有对应的晶面）'); set('gDots','0 / 0 / 0 / 0（G = 0 时点积恒为 0）'); }
    else {
      set('gLength',glen.toFixed(2)+' nm⁻¹');
      set('gSpacing',gd.toFixed(3)+' nm'+(state.structure==='sc'?'（= a/√(h²+k²+l²) = '+(state.a/Math.hypot(h,k,l)).toFixed(3)+' nm）':''));
      const Rs=[av[0],av[1],av[2],add(add(av[0],av[1]),av[2])];
      set('gDots',Rs.map(R=>close(dot(R,gv)/TAU)).join(' / '));
    }
  }set('latticeAValue',state.a.toFixed(1)+' nm');set('latticeLayersValue',state.extent+' × '+state.extent+' × '+state.extent+' 晶胞');
  set('neighborsWhy',d.neighborsWhy); set('legendBText',d.bLegend||'B 位原子');
  const lb=document.getElementById('legendB'); if(lb) lb.hidden=!d.basisKinds;
  set('vectorReadout',rv.map((v,i)=>'b'+(i+1)+' = ('+v.x.toFixed(3)+', '+v.y.toFixed(3)+', '+v.z.toFixed(3)+') nm⁻¹').join('\n'));
  set('pnContact',d.contactDirection);set('pnRadius',d.radiusRule);set('pnCoordination',String(d.coordination));
  const note=document.getElementById('radiusNote');if(note)note.textContent=state.atomStyle==='contact'?'按理想硬球半径绘制；接触线与球面仅用于教学观察。':'缩小球只为避免遮住内部点位；是否接触请看接触线和公式。';
  const sl=document.getElementById('stackLayersValue');if(sl)sl.textContent=state.stackLayers+' 层'; const se=document.getElementById('stackExpansionValue');if(se)se.textContent=state.stackExpansion.toFixed(2)+' ×';
}
function updateModeUI() {
  const labels={real:'常规晶胞 · 原子在哪里',stacking:'分层堆叠 · 相邻层怎样错开',neighbors:'最近邻 · 配位数来自哪里',compare:'真实空间 ↔ 倒空间',reciprocal:'倒格子 · 周期性的波矢点'};
  const notes={real:'先确认常规晶胞中角点、体心和面心的位置。',stacking:'每一层来自同一个三维晶格；拉开层间距只是为了看清错位。',neighbors:'虚线连接中心原子和最近邻，数量应与结构档案一致。',compare:'左右不是两种材料，而是同一个周期性在 r 空间与 k 空间的两种表达。',reciprocal:'倒格点不是原子；它们由原胞基矢的叉乘关系生成。'};
  $$('#latticeView [data-lattice-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.latticeMode===state.mode);b.setAttribute('aria-pressed',String(b.dataset.latticeMode===state.mode));});
  $$('#latticeView [data-g-hkl]').forEach(b=>{const on=b.dataset.gHkl===state.gsel.join(',');b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
  $$('#latticeView .mode-panel').forEach(p=>p.classList.toggle('hidden',p.dataset.modePanel!==state.mode));
  $('#latticeStageTitle').textContent=labels[state.mode]; $('#sceneNote').textContent=notes[state.mode]; $('#stackControls').classList.toggle('hidden',state.mode!=='stacking'); $('#geometryControls').classList.toggle('hidden',state.mode==='stacking'); $('#extentControl').classList.toggle('hidden',state.mode==='stacking');
}
function draw() {
  state.drawCount=(state.drawCount||0)+1;
  const ctx=state.ctx;ctx.clearRect(0,0,1100,650);const bg=ctx.createLinearGradient(0,0,1100,650);bg.addColorStop(0,'#101e2d');bg.addColorStop(1,'#091420');ctx.fillStyle=bg;ctx.fillRect(0,0,1100,650);ctx.strokeStyle='rgba(151,184,205,.08)';for(let x=0;x<1100;x+=44){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,650);ctx.stroke();}for(let y=0;y<650;y+=44){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1100,y);ctx.stroke();}
  if(state.mode==='compare')compare(ctx);else if(state.mode==='reciprocal')reciprocalScene(ctx,{x:18,y:42,width:1064,height:566});else if(state.mode==='stacking')stackingScene(ctx,{x:18,y:42,width:1064,height:566});else realScene(ctx,{x:18,y:42,width:1064,height:566},state.mode);
  // 事实卡与下方 2D 堆叠投影只依赖结构/尺寸参数，与旋转缩放无关——按需重绘，避免每帧几十次 DOM 写入拖慢拖拽
  const sk=[state.structure,state.a,state.stackLayers,state.stackExpansion].join('|');
  if(sk!==lastStackKey){ lastStackKey=sk; drawStacking2D($('#stackingCanvas')); }
  const fk=[state.structure,state.a,state.extent,state.stackLayers,state.stackExpansion,state.atomStyle,state.gsel.join(',')].join('|');
  if(fk!==lastFactsKey){ lastFactsKey=fk; updateFacts(); }
  if(state.playing&&!state.dragging&&latticeActive&&!document.hidden){state.yaw+=.004*state.rotSpeed;requestAnimationFrame(draw);}
}
let frameQueued=false,lastFactsKey='',lastStackKey='';
// 高频输入（拖拽/滚轮/滑块/按键）经由 rAF 合帧：一帧至多重绘一次；120Hz+ 指针事件不再触发过量重绘
function requestDraw(){ if(frameQueued) return; frameQueued=true; requestAnimationFrame(()=>{ frameQueued=false; draw(); }); }
function setView(name){if(name==='top'){state.yaw=0;state.pitch=1.12;state.roll=0;}else if(name==='front'){state.yaw=0;state.pitch=0;state.roll=0;}else{state.yaw=-.72;state.pitch=.48;state.roll=0;}requestDraw();}
export function initLatticeLab({showToast}) {
  state.canvas=$('#latticeCanvas');state.ctx=resizeCanvas(state.canvas,1100,650);resizeCanvas($('#stackingCanvas'),400,270);
  const update=()=>{updateModeUI();requestDraw();};
  modeChanger = (m) => { if (['real', 'stacking', 'neighbors', 'compare', 'reciprocal'].includes(m)) { state.mode = m; update(); } };
  // (111) 立方坐标截面只对立方结构有意义；HCP 非立方坐标下禁用
  const syncPlane=()=>{ const off=state.structure==='hcp'; if(off){state.showPlane=false; $('#showPlane').checked=false;} $('#showPlane').disabled=off; const lab=$('#showPlaneLabel'); if(lab) lab.textContent=off?'常规坐标 (111) 截面（HCP 不适用）':'常规坐标 (111) 截面'; };
  $('#latticeA').addEventListener('input',e=>{state.a=Number(e.target.value);update();});
  $('#latticeLayers').addEventListener('input',e=>{state.extent=Number(e.target.value);update();});
  $('#structureSelect').addEventListener('change',e=>{state.structure=e.target.value;syncPlane();if(['reciprocal','compare'].includes(state.mode))labTouch('c1-17');update();showToast('已切换为'+crystals[state.structure].label+'模型');});
  $('#atomStyle').addEventListener('change',e=>{state.atomStyle=e.target.value;update();});
  $('#rotSpeed').addEventListener('input',e=>{state.rotSpeed=Number(e.target.value);$('#rotSpeedValue').textContent=state.rotSpeed.toFixed(1)+' ×';});
  $('#atomAlpha').addEventListener('input',e=>{state.atomAlpha=Number(e.target.value)/100;$('#atomAlphaValue').textContent=e.target.value+'%';requestDraw();});
  $('#atomBright').addEventListener('input',e=>{state.atomBrightness=Number(e.target.value)/100;$('#atomBrightValue').textContent=e.target.value+'%';requestDraw();});
  $('#stackLayers').addEventListener('input',e=>{state.stackLayers=Number(e.target.value);update();});
  $('#stackExpansion').addEventListener('input',e=>{state.stackExpansion=Number(e.target.value);update();});
  $$('#latticeView [data-lattice-mode]').forEach(b=>b.addEventListener('click',()=>{state.mode=b.dataset.latticeMode;update();}));
  $$('#latticeView [data-g-hkl]').forEach(b=>b.addEventListener('click',()=>{state.gsel=b.dataset.gHkl.split(',').map(Number);labTouch('c1-15','c1-16');updateModeUI();updateFacts();requestDraw();}));
  ['showCell','showVectors','showPlane'].forEach(id=>$('#'+id).addEventListener('change',e=>{state[id]=e.target.checked;requestDraw();}));
  // 布里渊区在倒空间里：在真实空间勾选时自动切到倒格子视图，否则勾了也看不到
  $('#showBZ').addEventListener('change',e=>{state.showBZ=e.target.checked;if(state.showBZ&&!['reciprocal','compare'].includes(state.mode)){state.mode='reciprocal';updateModeUI();}requestDraw();});
  $('#zoomOut').addEventListener('click',()=>{state.zoom=Math.max(.65,state.zoom*.9);requestDraw();});$('#zoomIn').addEventListener('click',()=>{state.zoom=Math.min(1.8,state.zoom*1.1);requestDraw();});
  $('#viewOblique').addEventListener('click',()=>setView('oblique'));$('#viewTop').addEventListener('click',()=>setView('top'));$('#viewFront').addEventListener('click',()=>setView('front'));
  $('#resetLattice').addEventListener('click',()=>{Object.assign(state,{a:1.2,extent:1,structure:'sc',mode:'real',gsel:[1,0,0],playing:false,yaw:-.72,pitch:.48,roll:0,zoom:1,showCell:true,showVectors:false,showPlane:false,showBZ:false,atomStyle:'small',stackLayers:4,stackExpansion:1,rotSpeed:1,atomAlpha:1,atomBrightness:1});$('#latticeA').value=1.2;$('#latticeLayers').value=1;$('#structureSelect').value='sc';$('#atomStyle').value='small';$('#stackLayers').value=4;$('#stackExpansion').value=1;['showCell','showVectors','showPlane','showBZ'].forEach(id=>$('#'+id).checked=state[id]);$('#rotSpeed').value=1;$('#rotSpeedValue').textContent='1.0 ×';$('#atomAlpha').value=100;$('#atomAlphaValue').textContent='100%';$('#atomBright').value=100;$('#atomBrightValue').textContent='100%';syncPlane();$('#playLattice').textContent='▶ 自动旋转';update();showToast('晶体模型已重置');});
  $('#playLattice').addEventListener('click',e=>{state.playing=!state.playing;e.currentTarget.textContent=state.playing?'Ⅱ 暂停':'▶ 自动旋转';if(state.playing)draw();});
  // 记录/恢复闭环：存档后出现「恢复状态」按钮，一键回到保存的视角与参数
  const SNAPSHOT_KEY='physics-space-lattice';
  const clampRange=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const applySnapshot=()=>{ try{
    const s=JSON.parse(localStorage.getItem(SNAPSHOT_KEY)||'null'); if(!s){ showToast('没有可恢复的存档'); return; }
    const num=x=>Number.isFinite(Number(x))?Number(x):null;
    if(s.structure&&crystals[s.structure]) state.structure=s.structure;
    if(num(s.a)!=null) state.a=clampRange(num(s.a),.4,2.4);
    if(num(s.extent)!=null) state.extent=clampRange(Math.round(num(s.extent)),1,3);
    if(num(s.stackLayers)!=null) state.stackLayers=clampRange(Math.round(num(s.stackLayers)),1,6);
    if(num(s.stackExpansion)!=null) state.stackExpansion=clampRange(num(s.stackExpansion),1,2.5);
    if(num(s.zoom)!=null) state.zoom=clampRange(num(s.zoom),.65,1.8);
    ['yaw','pitch','roll'].forEach(k=>{ if(num(s[k])!=null) state[k]=num(s[k]); });
    if(['real','stacking','neighbors','compare','reciprocal'].includes(s.mode)) state.mode=s.mode;
    ['showCell','showVectors','showPlane','showBZ'].forEach(k=>{ if(typeof s[k]==='boolean'&&!(k==='showPlane'&&state.structure==='hcp')) state[k]=s[k]; });
    if(num(s.rotSpeed)!=null) state.rotSpeed=clampRange(num(s.rotSpeed),.2,6);
    if(num(s.atomBrightness)!=null) state.atomBrightness=clampRange(num(s.atomBrightness),.3,1);
    if(num(s.atomAlpha)!=null) state.atomAlpha=clampRange(num(s.atomAlpha),.15,1);
    if(['small','contact'].includes(s.atomStyle)) state.atomStyle=s.atomStyle;
    state.playing=false; $('#playLattice').textContent='▶ 自动旋转';
    $('#latticeA').value=state.a; $('#latticeLayers').value=state.extent; $('#structureSelect').value=state.structure; $('#atomStyle').value=state.atomStyle; $('#stackLayers').value=state.stackLayers; $('#stackExpansion').value=state.stackExpansion;
    ['showCell','showVectors','showPlane','showBZ'].forEach(id=>$('#'+id).checked=state[id]);
    syncPlane(); update(); showToast('已恢复保存的模型状态');
  }catch{ showToast('存档无法读取'); } };
  $('#snapshotLattice').addEventListener('click',()=>{ localStorage.setItem(SNAPSHOT_KEY,JSON.stringify({a:state.a,extent:state.extent,structure:state.structure,mode:state.mode,yaw:state.yaw,pitch:state.pitch,roll:state.roll,zoom:state.zoom,showCell:state.showCell,showVectors:state.showVectors,showPlane:state.showPlane,atomStyle:state.atomStyle,atomAlpha:state.atomAlpha,atomBrightness:state.atomBrightness,rotSpeed:state.rotSpeed,stackLayers:state.stackLayers,stackExpansion:state.stackExpansion})); $('#restoreLattice').hidden=false; showToast('模型状态已保存；点「恢复状态」随时取回'); });
  $('#restoreLattice').addEventListener('click',applySnapshot);
  if(localStorage.getItem(SNAPSHOT_KEY)) $('#restoreLattice').hidden=false;
  // 预测-判题卡由 quiz.js 统一渲染（app.js 调 initLatticeQuiz）
  const canvasLocal=e=>{const r=state.canvas.getBoundingClientRect(),k=1100/r.width;return {x:(e.clientX-r.left)*k,y:(e.clientY-r.top)*k};};
  const pickReciprocalPoint=local=>{
    if(!['reciprocal','compare'].includes(state.mode)) return false;
    const box=reciprocalBox(); if(!(local.x>box.x&&local.x<box.x+box.width&&local.y>box.y&&local.y<box.y+box.height)) return false;
    const {center,scale}=reciprocalCamera(box); let best=null;
    for(const p of reciprocalPointsNorm()){ const pr=project(p,center,scale), dd=Math.hypot(pr.x-local.x,pr.y-local.y); if(dd<18&&(!best||dd<best.dd)) best={p,dd}; }
    if(!best) return false;
    state.gsel=[...best.p.indices]; labTouch('c1-15','c1-16'); updateModeUI(); updateFacts(); requestDraw(); return true;
  };
  state.canvas.addEventListener('pointerdown',e=>{ if(pickReciprocalPoint(canvasLocal(e))){ e.preventDefault(); return; } state.dragging=true;state.dragStart={x:e.clientX,y:e.clientY};state.canvas.setPointerCapture(e.pointerId);state.canvas.classList.add('dragging');});
  state.canvas.addEventListener('pointermove',e=>{if(!state.dragging)return;const dx=e.clientX-state.dragStart.x,dy=e.clientY-state.dragStart.y;state.yaw-=dx*.009;state.pitch=Math.max(-1.15,Math.min(1.15,state.pitch+dy*.009));state.dragStart={x:e.clientX,y:e.clientY};requestDraw();});
  ['pointerup','pointercancel','pointerleave'].forEach(t=>state.canvas.addEventListener(t,()=>{const wasDragging=state.dragging;state.dragging=false;state.canvas.classList.remove('dragging');if(wasDragging&&state.playing){state.yaw+=.004;requestAnimationFrame(draw);}}));
  // 普通滚轮留给页面滚动（画布旁就是题目和事实卡，滚动劫持非常卡手）；Ctrl/⌘+滚轮与触控板捏合才缩放模型
  state.canvas.addEventListener('wheel',e=>{ if(!(e.ctrlKey||e.metaKey)) return; e.preventDefault(); state.zoom=Math.max(.65,Math.min(1.8,state.zoom*(e.deltaY>0?.92:1.08))); requestDraw(); },{passive:false});
  state.canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();state.yaw-=(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)*.08;state.pitch+=(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0)*.08;requestDraw();}if(e.key==='+'||e.key==='='){state.zoom=Math.min(1.8,state.zoom*1.08);requestDraw();}if(e.key==='-'){state.zoom=Math.max(.65,state.zoom*.92);requestDraw();}});
  update();
  let resizeQueued=false;
  window.addEventListener('resize', () => { if(resizeQueued) return; resizeQueued=true; requestAnimationFrame(()=>{ resizeQueued=false; state.ctx=resizeCanvas(state.canvas,1100,650); resizeCanvas($('#stackingCanvas'),400,270); draw(); }); });
}


