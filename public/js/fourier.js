// fourier.js —— 公式实验台：傅里叶合成。用奇次谐波叠加逼近对称方波。
// S_N(x) = (4/π) Σ_{n=1,3,5..N} sin(nx)/n；周期函数 = 波的叠加——与倒格子"周期可分解"同源。
// 静态绘图（仅参数变化时重绘，无动画循环），吉布斯过冲实时计算。

const $ = (selector) => document.querySelector(selector);

const state = { canvas: null, ctx: null, N: 5 };

const synthesis = (x, N) => { let s = 0; for (let n = 1; n <= N; n += 2) s += Math.sin(n * x) / n; return (4 / Math.PI) * s; };

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}

function draw() {
  const ctx = state.ctx, W = 900, H = 400;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const box = { x: 60, y: 40, width: W - 100, height: 280 };
  const px = (x) => box.x + (x / (2 * Math.PI)) * box.width;
  const py = (v) => box.y + box.height / 2 - v * (box.height / 2) * 0.86;

  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('傅里叶合成：谐波叠加逼近方波（x 以 π 为单位，周期 2π）', box.x, box.y - 14);
  // 网格与轴
  ctx.strokeStyle = 'rgba(135,164,186,.16)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) { const gx = box.x + (box.width * i) / 8; ctx.beginPath(); ctx.moveTo(gx, box.y); ctx.lineTo(gx, box.y + box.height); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(box.x, py(0)); ctx.lineTo(box.x + box.width, py(0)); ctx.stroke();
  // 目标方波（虚线）
  ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,202,122,.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(px(0), py(1)); ctx.lineTo(px(Math.PI), py(1)); ctx.lineTo(px(Math.PI), py(-1)); ctx.lineTo(px(2 * Math.PI), py(-1));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.fillText('目标方波', px(0.12), py(1) - 8);
  // 合成曲线
  ctx.beginPath();
  const steps = 480;
  let maxY = 0;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * 2 * Math.PI;
    const v = synthesis(x, state.N);
    if (Math.abs(v) > maxY) maxY = Math.abs(v);
    const X = px(x), Y = py(v);
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#76e3d1'; ctx.fillText('合成 S_' + state.N + '(x)', px(1.15), py(1) + 22);
  // 跳跃处的过冲标注（吉布斯）
  if (state.N >= 3) {
    const overshoot = Math.max(0, (maxY - 1) * 100);
    ctx.fillStyle = '#93a8ba';
    ctx.fillText('边缘最大过冲 ' + overshoot.toFixed(1) + '%（吉布斯现象）', box.x + box.width - 220, box.y + 16);
  }
  ctx.fillStyle = '#73879b'; ctx.font = '10px system-ui';
  ctx.fillText('0', box.x - 8, py(0) + 14); ctx.fillText('2π', box.x + box.width - 14, py(0) + 14);
  // 底部：参与叠加的谐波清单
  const terms = []; for (let n = 1; n <= state.N; n += 2) terms.push(n);
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui';
  ctx.fillText('参与叠加的谐波：' + (terms.length ? terms.map((n) => n + ' 次 (系数 1/' + n + ')').join('、') : '无'), box.x, H - 16);
}

function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('fourierNValue', state.N + ' 次');
  const count = Math.ceil(state.N / 2);
  set('fourierCountValue', count + ' 项');
}

export function initFourierLab({ showToast }) {
  state.canvas = $('#fourierCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 400);
  $('#fourierN').addEventListener('input', (e) => {
    state.N = Number(e.target.value);
    if (state.N % 2 === 0) state.N -= 1; // 只取奇次
    $('#fourierN').value = state.N;
    updateReadouts(); draw();
  });
  $('#resetFourier').addEventListener('click', () => {
    state.N = 5; $('#fourierN').value = 5;
    updateReadouts(); draw(); showToast('公式实验台已重置');
  });
  updateReadouts(); draw();
  let resizeQueued = false;
  window.addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; state.ctx = resizeCanvas(state.canvas, 900, 400); draw(); }); });
}
