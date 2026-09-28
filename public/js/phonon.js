// phonon.js —— 一维单原子链的色散关系与原子链动画。
// 物理：ω(k) = 2√(K/m)·|sin(ka/2)|，k 限制在第一布里渊区 [−π/a, π/a]；a = 1（长度以晶格常数为单位）。
// μ、κ 为相对量（m₀、K₀ 归一），只缩放频率轴。界面读数同样以 √(K₀/m₀) 为频率单位。
// 预测题由 quiz.js 驱动（app.js 调 initPhononQuiz）；本模块只暴露 setK() 供「→ 去验证」把 k 拉到边界/原点。

const $ = (selector) => document.querySelector(selector);
const TAU = Math.PI * 2;

const state = {
  canvas: null, ctx: null, mu: 1, kappa: 1, kQuanta: 0.38, // k 以 π/a 为单位（−1..1）
  N: 12, playing: true, t: 0, frameQueued: false, drawing: false
};
// 只在声子页可见时运行动画循环：隐藏画布的 60fps 重绘会吃满主线程，让其它页面拖不动
let viewVisible = false;
export function setPhononVisible(visible) {
  viewVisible = visible;
  if (visible && state.playing) draw();
}

const omegaMax = () => 2 * Math.sqrt(state.kappa / state.mu);
const kAbs = () => state.kQuanta * Math.PI;      // 物理波数（a=1）
const omegaAt = (k) => 2 * Math.sqrt(state.kappa / state.mu) * Math.abs(Math.sin(k / 2));
const groupVelocity = (k) => Math.sqrt(state.kappa / state.mu) * Math.cos(k / 2); // dω/dk（a=1）

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}

// ---------- 色散曲线（上半）+ 原子链动画（下半） ----------
function draw() {
  const ctx = state.ctx, W = 900, H = 520;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  drawDispersion(ctx, { x: 60, y: 34, width: W - 100, height: 300 });
  drawChain(ctx, { x: 60, y: 372, width: W - 100, height: 118 });

  if (state.playing && viewVisible && !document.hidden) {
    state.t += 0.045;
    requestAnimationFrame(() => draw());
  }
}
function requestDraw() { // 参数变化时的合帧重绘
  if (state.frameQueued) return;
  state.frameQueued = true;
  requestAnimationFrame(() => { state.frameQueued = false; draw(); });
}

function drawDispersion(ctx, box) {
  const { x, y, width: w, height: h } = box;
  const kMax = Math.PI, wMax = omegaMax();
  const px = (k) => x + w / 2 + (k / kMax) * (w / 2);
  const py = (om) => y + h - (om / (wMax * 1.12)) * h;
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('色散关系 ω(k)　（k 轴以 π/a 为单位）', x, y - 10);
  // 网格与轴
  ctx.strokeStyle = 'rgba(135,164,186,.16)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const gx = x + (w * i) / 4; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(0), y); ctx.lineTo(px(0), y + h); ctx.stroke();
  // 布里渊区边界
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,202,122,.55)';
  [-kMax, kMax].forEach((k) => { ctx.beginPath(); ctx.moveTo(px(k), y); ctx.lineTo(px(k), y + h); ctx.stroke(); });
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '10px system-ui';
  ctx.fillText('−π/a', px(-kMax) - 14, y + h + 16);
  ctx.fillText('+π/a（布里渊区边界）', px(kMax) - 96, y + h + 16);
  ctx.fillText('k = 0', px(0) - 10, y + h + 16);
  // 离散 k 点（N 个原子、周期性边界 → k 只能取这些值）
  ctx.fillStyle = 'rgba(191,156,255,.75)';
  for (let n = 0; n < state.N; n++) {
    let kn = (TAU * n) / state.N; if (kn > Math.PI) kn -= TAU;
    const r = 2.2; ctx.beginPath(); ctx.arc(px(kn), py(omegaAt(kn)), r, 0, TAU); ctx.fill();
  }
  // 曲线
  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const k = -kMax + (i / 160) * 2 * kMax;
    const X = px(k), Y = py(omegaAt(k));
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.4; ctx.stroke();
  // 当前 k 标记 + 群速度切线
  const kc = kAbs(), om = omegaAt(kc);
  ctx.beginPath(); ctx.arc(px(kc), py(om), 5.5, 0, TAU); ctx.fillStyle = '#ffca7a'; ctx.fill();
  const slope = groupVelocity(kc) * (w / 2) / ((wMax * 1.12) / h) * (h / (w / 2)); // 屏幕斜率
  const tl = 60, sx = px(kc), sy = py(om);
  ctx.beginPath(); ctx.moveTo(sx - tl, sy + slope * tl); ctx.lineTo(sx + tl, sy - slope * tl);
  ctx.strokeStyle = 'rgba(255,202,122,.5)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#93a8ba'; ctx.font = '10px system-ui';
  ctx.fillText('ω_max = ' + wMax.toFixed(2), x + 4, y + 14);
}

function drawChain(ctx, box) {
  const { x, y, width: w, height: h } = box;
  const N = state.N, k = kAbs(), om = omegaAt(k);
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('原子链振动（N = ' + N + ' 个原子，周期性边界）', x, y - 10);
  const spacing = w / N, amp = Math.min(16, h * 0.3), cy = y + h / 2;
  // 平衡位置虚线
  ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(135,164,186,.25)';
  ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + w, cy); ctx.stroke(); ctx.setLineDash([]);
  const px = (n) => x + spacing * (n + 0.5);
  const disp = (n) => amp * Math.cos(k * n - om * state.t); // u_n = A cos(kna − ωt)
  // 弹簧（相邻原子锯齿连线）
  ctx.strokeStyle = 'rgba(150,200,220,.4)'; ctx.lineWidth = 1.2;
  for (let n = 0; n < N; n++) {
    const x1 = px(n) + disp(n), x2 = px(n + 1 < N ? n + 1 : 0) + disp(n + 1 < N ? n + 1 : 0);
    ctx.beginPath(); ctx.moveTo(x1, cy);
    const seg = 5;
    for (let s = 1; s <= seg; s++) {
      const fx = x1 + ((x2 - x1) * s) / seg;
      ctx.lineTo(fx, cy + (s % 2 === 0 ? 7 : -7) * (s === seg ? 0 : 1));
    }
    ctx.lineTo(x2, cy); ctx.stroke();
  }
  // 原子
  for (let n = 0; n < N; n++) {
    const cx = px(n) + disp(n);
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, TAU); ctx.fillStyle = '#76e3d1'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx - 2, cy - 2.4, 2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
  }
  // 状态标注
  ctx.fillStyle = '#93a8ba'; ctx.font = '10px system-ui';
  const vg = groupVelocity(k);
  ctx.fillText(vg === 0 || Math.abs(k) > Math.PI - 0.01
    ? '边界 k=±π/a：相邻原子完全反相 → 驻波（不传播）'
    : '行波向 ' + (vg > 0 ? '右' : '左') + ' 传播，v_g = ' + Math.abs(vg).toFixed(2), x, y + h - 2);
}

function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const k = kAbs();
  set('phWmax', omegaMax().toFixed(2) + ' √(K₀/m₀)');
  set('phOmega', omegaAt(k).toFixed(2) + ' √(K₀/m₀)');
  const vg = groupVelocity(k);
  set('phVg', (Math.abs(k) > Math.PI - 1e-9 ? '0（驻波）' : vg.toFixed(2) + ' a·√(K₀/m₀)'));
  set('phMassValue', state.mu.toFixed(2));
  set('phKappaValue', state.kappa.toFixed(2));
  set('phKValue', (state.kQuanta >= 0 ? '+' : '') + state.kQuanta.toFixed(2) + ' π/a');
  set('phNValue', String(state.N));
}

export function setK(quanta) { // 「→ 去验证」把 k 拉到边界/原点
  state.kQuanta = Math.max(-1, Math.min(1, Number(quanta) || 0));
  const el = $('#phK'); if (el) el.value = String(state.kQuanta);
  updateReadouts(); requestDraw();
}
export function initPhononLab({ showToast }) {
  state.canvas = $('#phononCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 520);
  const update = () => { updateReadouts(); requestDraw(); };
  $('#phMass').addEventListener('input', (e) => { state.mu = Number(e.target.value); update(); });
  $('#phKappa').addEventListener('input', (e) => { state.kappa = Number(e.target.value); update(); });
  $('#phK').addEventListener('input', (e) => { state.kQuanta = Number(e.target.value); update(); });
  $('#phN').addEventListener('input', (e) => { state.N = Math.round(Number(e.target.value)); update(); });
  $('#playPhonon').addEventListener('click', (e) => {
    state.playing = !state.playing;
    e.currentTarget.textContent = state.playing ? 'Ⅱ 暂停' : '▶ 动画';
    if (state.playing) draw();
  });
  $('#resetPhonon').addEventListener('click', () => {
    Object.assign(state, { mu: 1, kappa: 1, kQuanta: 0.38, N: 12 });
    $('#phMass').value = 1; $('#phKappa').value = 1; $('#phK').value = 0.38; $('#phN').value = 12;
    update(); showToast('声子模型已重置');
  });
  update();
  let resizeQueued = false;
  window.addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; state.ctx = resizeCanvas(state.canvas, 900, 520); draw(); }); });
}
