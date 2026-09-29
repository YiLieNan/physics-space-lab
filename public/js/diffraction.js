// diffraction.js —— 衍射与布拉格：XRD 的物理核心。
// 布拉格定律 nλ = 2d·sinθ；粉末谱峰位 2θ = 2·asin(λ/2d)；峰的有无由结构因子决定（消光）。
// 全部数值由 crystal-model.js 实时计算（powderPeaks），零硬编码。静态重绘，无动画循环。

import { powderPeaks } from './crystal-model.js?v=0.9.0';

const $ = (selector) => document.querySelector(selector);
const TAU = Math.PI * 2;

const state = {
  canvas: null, ctx: null,
  lambda: 0.6,   // 波长（Å，相对 a）
  a: 1,          // 晶格常数（Å，相对）
  thetaDeg: 14,  // 掠射角 θ（度）
  structure: 'nacl'
};

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}

// 布拉格几何（上半）：晶面族 + 入射/衍射射线 + 光程差三角
function drawBragg(ctx, box) {
  const { x, y, width: w, height: h } = box;
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('布拉格几何：两晶面反射波的光程差 = 2d·sinθ', x, y - 8);

  const cx = x + w * 0.5, cy = y + h * 0.72;
  const faceHalf = w * 0.36;
  const dVis = Math.max(26, h * 0.2);   // 晶面间距（视觉）
  const rayLen = Math.min(h * 0.52, 120);
  const th = state.thetaDeg * Math.PI / 180;

  // 晶面族（三条水平线）
  ctx.strokeStyle = 'rgba(150,175,200,.5)'; ctx.lineWidth = 1.3;
  for (let i = -1; i <= 1; i++) {
    const yy = cy + i * dVis;
    ctx.beginPath(); ctx.moveTo(cx - faceHalf, yy); ctx.lineTo(cx + faceHalf, yy); ctx.stroke();
  }
  ctx.fillStyle = '#65758c'; ctx.font = '9px system-ui';
  ctx.fillText('d', cx + faceHalf + 4, cy + 3);

  // 入射线（左上→晶面中心）与衍射线（晶面中心→右上），入射角 = 反射角 = θ
  const dx = Math.cos(th), dy = -Math.sin(th);
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - dx * rayLen, cy + rayLen * Math.sin(th));
  ctx.lineTo(cx, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + dx * rayLen, cy - rayLen * Math.sin(th));
  ctx.stroke();
  // 法线
  ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(150,175,200,.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, cy - rayLen * 0.8); ctx.lineTo(cx, cy + rayLen * 0.5); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#65758c'; ctx.font = '9px system-ui'; ctx.fillText('法线', cx + 4, cy - rayLen * 0.72);

  // 光程差三角（在反射点右侧）
  ctx.strokeStyle = 'rgba(255,202,122,.9)'; ctx.lineWidth = 1.6;
  const ox = cx + dx * rayLen, oy = cy - rayLen * Math.sin(th);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(ox, cy);
  ctx.lineTo(ox, oy);
  ctx.stroke();
  ctx.fillStyle = '#ffca7a'; ctx.font = '10px system-ui';
  ctx.fillText('d·sinθ', cx + (ox - cx) * 0.45, cy + 12);
  ctx.fillText('d·sinθ', ox - 40, oy + (cy - oy) * 0.5);

  ctx.fillStyle = '#93a8ba'; ctx.font = '10px system-ui';
  ctx.fillText('θ = ' + state.thetaDeg.toFixed(0) + '°', cx - 16, cy - rayLen * 0.72);
}

// 粉末谱（下半）：Allowed 峰茎状图 + 当前 2θ 指示
function drawPattern(ctx, box, peaks, twoTheta) {
  const { x, y, width: w, height: h } = box;
  const tMax = 90;
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('粉末衍射谱（2θ）：峰的有无由结构因子决定（消光），峰位由 d 决定', x, y - 8);
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  const px = (t) => x + (t / tMax) * w;
  if (twoTheta <= tMax) {
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(118,227,209,.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px(twoTheta), y); ctx.lineTo(px(twoTheta), y + h); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#76e3d1'; ctx.font = '9px system-ui';
    ctx.fillText('当前 2θ', px(twoTheta) + 4, y + 10);
  }
  peaks.forEach((p) => {
    if (p.tt > tMax) return;
    const X = px(p.tt), H = (p.rel / 100) * (h - 16);
    ctx.strokeStyle = p.tt === twoTheta ? '#ffca7a' : '#76e3d1'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(X, y + h); ctx.lineTo(X, y + h - H); ctx.stroke();
    ctx.fillStyle = '#bdfcf2'; ctx.font = '9px system-ui';
    ctx.fillText('(' + p.hkl.split('').join(' ') + ')', X - 14, y + h - H - 4);
  });
  ctx.fillStyle = '#73879b'; ctx.font = '10px system-ui';
  ctx.fillText('2θ = 0°', x, y + h + 16);
  ctx.fillText('90°', x + w - 24, y + h + 16);
}

function draw() {
  const ctx = state.ctx; if (!ctx) return;
  const W = 900, H = 470;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const a = state.a, lambda = state.lambda;
  const peaks = powderPeaks(state.structure, a, lambda);
  const twoTheta = state.thetaDeg * 2;

  drawBragg(ctx, { x: 60, y: 40, width: W - 100, height: 168 }, a);
  drawPattern(ctx, { x: 60, y: 262, width: W - 100, height: 168 }, peaks, twoTheta);

  // 当前 θ 是否命中某峰（±0.5°）
  const near = peaks.find((p) => Math.abs(p.tt - twoTheta) < 0.5);
  ctx.fillStyle = near ? '#ffca7a' : '#65758c'; ctx.font = '12px system-ui';
  ctx.fillText(near
    ? `✓ 布拉格条件满足（${near.hkl}）：相长干涉，出现衍射峰`
    : '扫动 θ，寻找满足 nλ = 2d·sinθ 的方向…', 60, H - 10);
}

const EXTINCT_TEXT = {
  sc: '无系统消光：所有 (hkl) 都出现衍射。',
  bcc: 'h+k+l 为奇数时消光（体心原子散射相消）。',
  fcc: 'h,k,l 奇偶混杂时消光（面心原子贡献相抵）。',
  nacl: '同 FCC：全奇或全偶出现；全偶而 h+k+l=4n+2 为弱峰。',
  cscl: '无系统消光：简单格子，每个 (hkl) 都出现。',
  diamond: 'FCC 消光之外，h+k+l=4n+2 也消光——(200) 消失而 (111) 保留。',
  zns: '同金刚石：FCC 消光规律 + (h+k+l)/2 为奇数时消光。',
  hcp: '(00l) 中 l 为奇数时消光；其余由结构因子决定。'
};
function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('dgLambdaValue', state.lambda.toFixed(2) + ' Å');
  set('dgAValue', state.a.toFixed(1) + ' Å');
  set('dgThetaValue', (state.thetaDeg * 2).toFixed(1) + '°');
  set('dgExtinct', EXTINCT_TEXT[state.structure] || '');
}

export function initDiffractionLab({ showToast }) {
  state.canvas = $('#dgCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 470);
  const refresh = () => { updateReadouts(); draw(); };
  $('#dgLambda').addEventListener('input', (e) => { state.lambda = Number(e.target.value); refresh(); });
  $('#dgA').addEventListener('input', (e) => { state.a = Number(e.target.value); refresh(); });
  $('#dgTheta').addEventListener('input', (e) => { state.thetaDeg = Number(e.target.value); refresh(); });
  $('#dgStruct').addEventListener('change', (e) => { state.structure = e.target.value; refresh(); });
  $('#resetDG').addEventListener('click', () => {
    Object.assign(state, { lambda: 0.6, a: 1, thetaDeg: 14, structure: 'nacl' });
    $('#dgLambda').value = 0.6; $('#dgA').value = 1; $('#dgTheta').value = 14; $('#dgStruct').value = 'nacl';
    refresh(); showToast('衍射模型已重置');
  });
  // 暴露给「→ 去验证」：把 θ 定位到指定 2θ
  window.__dgSetTheta = (t) => { state.thetaDeg = Math.max(5, Math.min(45, t)); $('#dgTheta').value = String(state.thetaDeg / 2); refresh(); };
  refresh();
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return; resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; state.ctx = resizeCanvas(state.canvas, 900, 470); draw(); });
  });
}
