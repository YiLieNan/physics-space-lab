// fourierFT.js —— 三幕式傅里叶直觉页（0.7.1 重构）
// 讲法采纳公认最佳入门：3Blue1Brown「缠绕机」+ 配方类比 + jackschaedler 分步交互。
// 第一幕·波的配方：3 个纯余弦成分叠加 → "波形 = 配方之和"
// 第二幕·缠绕机：把信号绕到圆上，缠绕频率匹配 → 质心飞出 → "峰为什么在那里"
// 第三幕·从波到倒格子：有限链狄利克雷核（精密读数）→ 正格子 FT → 倒格子
// 红线：所有数值实时计算；动画只在所属幕可见时运行（0.4.2 约定）；零依赖

const $ = (selector) => document.querySelector(selector);
const TAU = Math.PI * 2;

const state = {
  act: 1,
  parts: [
    { on: true, amp: 1.0, freq: 1 },
    { on: true, amp: 0.6, freq: 3 },
    { on: false, amp: 0.5, freq: 5 }
  ],
  f: 0.2, sweep: true, sweepV: 0.012, // 第二幕缠绕频率与自动扫描
  N: 8, a: 1, G: 1,                    // 第三幕
  ctxs: {}, raf: false, active: false
};

const signal = (x) => state.parts.reduce((s, p) => s + (p.on ? p.amp * Math.cos(p.freq * x) : 0), 0);
const maxAmp = () => Math.max(0.1, state.parts.reduce((s, p) => s + (p.on ? p.amp : 0), 0));
// 狄利克雷核：有限链 |FT|，峰归一化到 N
const dirichlet = (x, N) => { const s = Math.sin(x / 2); return Math.abs(s) < 1e-9 ? N : Math.abs(Math.sin(N * x / 2) / s); };

// 响应式画布：位图 = 容器宽 × DPR 原生渲染，绘制代码保持 900×H 虚拟坐标（等比变换，宽屏不再拉伸模糊）。
// 隐藏中的画布量不到宽度，退回虚拟尺寸；切幕时 setAct 会重新量一次。
function resizeCanvas(canvas, vW, vH) {
  if (!canvas) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || vW;
  const s = cssW / vW;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssW * (vH / vW) * dpr);
  canvas.style.aspectRatio = vW + ' / ' + vH;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
  return { ctx };
}

// ---------- 第一幕 · 波的配方 ----------
function drawAct1() {
  const ctx = state.ctxs.a1?.ctx; if (!ctx) return;
  const W = 900, H = 380;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // 上：合成波（各成分淡影 + 合成粗线）
  const wave = { x: 60, y: 26, width: W - 110, height: 150 };
  const px = (x) => wave.x + (x / TAU) * wave.width;
  const py = (v) => wave.y + wave.height / 2 - (v / maxAmp()) * (wave.height / 2) * 0.88;
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText('合成波 = 打开的纯波之和', wave.x, wave.y - 8);
  ctx.strokeStyle = 'rgba(135,164,186,.16)';
  for (let i = 0; i <= 8; i++) { const gx = wave.x + (wave.width * i) / 8; ctx.beginPath(); ctx.moveTo(gx, wave.y); ctx.lineTo(gx, wave.y + wave.height); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(wave.x, py(0)); ctx.lineTo(wave.x + wave.width, py(0)); ctx.stroke();
  const tints = ['rgba(118,227,209,.30)', 'rgba(255,202,122,.30)', 'rgba(191,156,255,.30)'];
  state.parts.forEach((p, i) => {
    if (!p.on) return;
    ctx.beginPath();
    for (let s = 0; s <= 200; s++) { const x = (s / 200) * TAU; const X = px(x), Y = py(p.amp * Math.cos(p.freq * x)); if (s === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
    ctx.strokeStyle = tints[i]; ctx.lineWidth = 1.2; ctx.stroke();
  });
  ctx.beginPath();
  for (let s = 0; s <= 240; s++) { const x = (s / 240) * TAU; const X = px(x), Y = py(signal(x)); if (s === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.6; ctx.stroke();

  // 下：配方条形图（每个频率一根柱 = 傅里叶变换的直觉）
  const bars = { x: 60, y: 216, width: W - 110, height: 130 };
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText('配方表（傅里叶变换的直觉）：每个频率一根柱，柱高 = 用量', bars.x, bars.y - 8);
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(bars.x, bars.y + bars.height); ctx.lineTo(bars.x + bars.width, bars.y + bars.height); ctx.stroke();
  const fMax = 6, bw = 64;
  state.parts.forEach((p, i) => {
    const bx = bars.x + 58 + ((p.freq - 1) / (fMax - 1)) * (bars.width - 116) - bw / 2;
    const bh = (p.amp / maxAmp()) * (bars.height - 34);
    ctx.fillStyle = p.on ? tints[i].replace('.30)', '.55)') : 'rgba(120,140,160,.15)';
    ctx.fillRect(bx, bars.y + bars.height - bh - 18, bw, Math.max(2, bh));
    ctx.strokeStyle = p.on ? 'rgba(118,227,209,.6)' : 'rgba(120,140,160,.25)';
    ctx.strokeRect(bx, bars.y + bars.height - bh - 18, bw, Math.max(2, bh));
    ctx.fillStyle = p.on ? '#bdfcf2' : '#65758c'; ctx.font = '11px system-ui';
    ctx.fillText(`纯音 f=${p.freq}`, bx - 6, bars.y + bars.height - 2);
    ctx.fillText(p.on ? `×${p.amp.toFixed(1)}` : '关', bx + 12, bars.y + bars.height - bh - 26);
  });
  ctx.fillStyle = '#73879b'; ctx.font = '11px system-ui';
  ctx.fillText('x: 0 → 2π', wave.x + wave.width - 52, py(0) + 16);
}

// ---------- 第二幕 · 缠绕机 ----------
// 质心距离：com(f) = |(1/L) Σ g(x)·e^{ifx}|（g 采样 M 点）
function comDist(f) {
  const M = 220; let re = 0, im = 0;
  for (let i = 0; i < M; i++) { const x = (i / M) * TAU; const g = signal(x); re += g * Math.cos(f * x); im -= g * Math.sin(f * x); }
  return Math.hypot(re, im) / M;
}
function drawAct2() {
  const ctx = state.ctxs.a2?.ctx; if (!ctx) return;
  const W = 900, H = 420;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // 左：缠绕机（信号绕到圆上）
  const cc = { x: 230, y: 205, R: 148 };
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText('缠绕机：把信号绕到圆上（缠绕频率 f）', cc.x - 150, 26);
  ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(150,175,200,.3)';
  ctx.beginPath(); ctx.arc(cc.x, cc.y, cc.R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  // 缠绕图形：点 p(x) = g(x)·(cos fx, sin fx)，g 可负 → 穿过圆心
  const M = 240; let re = 0, im = 0;
  ctx.beginPath();
  for (let i = 0; i <= M; i++) {
    const x = (i / M) * TAU, g = signal(x);
    const X = cc.x + g * Math.cos(state.f * x) * (cc.R / maxAmp()) * 0.9;
    const Y = cc.y + g * Math.sin(state.f * x) * (cc.R / maxAmp()) * 0.9;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    if (i < M) { re += g * Math.cos(state.f * x); im -= g * Math.sin(state.f * x); }
  }
  ctx.strokeStyle = 'rgba(118,227,209,.75)'; ctx.lineWidth = 1.4; ctx.stroke();
  // 质心
  const comX = cc.x + (re / M) * (cc.R / maxAmp()) * 0.9, comY = cc.y + (im / M) * (cc.R / maxAmp()) * 0.9;
  const dist = Math.hypot(re, im) / M;
  ctx.beginPath(); ctx.moveTo(cc.x, cc.y); ctx.lineTo(comX, comY); ctx.strokeStyle = 'rgba(255,202,122,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.arc(comX, comY, 7, 0, TAU); ctx.fillStyle = '#ffca7a'; ctx.fill();
  ctx.fillStyle = '#ffca7a'; ctx.font = '13px system-ui';
  ctx.fillText(dist > 0.32 * maxAmp() ? '质心飞出 → 这里有峰！' : '质心缩在圆心 → 没有这个频率', cc.x - 118, cc.y + cc.R + 34);

  // 右：质心距离 vs f 曲线（就是 |FT|），当前 f 标记 + 成分频率刻度
  const gbox = { x: 458, y: 60, width: 402, height: 250 };
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText('质心距离随 f 的变化 = |傅里叶变换|', gbox.x, gbox.y - 14);
  const fMax = 6.3, gx = (f) => gbox.x + (f / fMax) * gbox.width;
  const gTop = Math.max(0.2, maxAmp() / 2 * 1.15);
  const gy = (d) => gbox.y + gbox.height - (d / gTop) * gbox.height;
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(gbox.x, gy(0)); ctx.lineTo(gbox.x + gbox.width, gy(0)); ctx.stroke();
  // 成分频率刻度（匹配点）
  state.parts.forEach((p) => { if (!p.on) return; ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(191,156,255,.5)'; ctx.beginPath(); ctx.moveTo(gx(p.freq), gbox.y); ctx.lineTo(gx(p.freq), gbox.y + gbox.height); ctx.stroke(); ctx.setLineDash([]); });
  // 曲线
  ctx.beginPath();
  const FS = 180;
  for (let i = 0; i <= FS; i++) { const f = (i / FS) * fMax; const X = gx(f), Y = gy(comDist(f)); if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.2; ctx.stroke();
  // 当前 f 标记
  ctx.beginPath(); ctx.arc(gx(state.f), gy(comDist(state.f)), 5.5, 0, TAU); ctx.fillStyle = '#ffca7a'; ctx.fill();
  ctx.fillStyle = '#73879b'; ctx.font = '11px system-ui';
  ctx.fillText('f = 0', gbox.x - 4, gbox.y + gbox.height + 16);
  ctx.fillText('f → 6.3', gbox.x + gbox.width - 34, gbox.y + gbox.height + 16);
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui';
  ctx.fillText('虚线 = 信号里的纯音频率（匹配点）', gbox.x + 6, gbox.y + 16);
}

// ---------- 第三幕 · 从波到倒格子（精密读数，沿用 0.7.0 画布） ----------
function drawDeltas(ctx, box) {
  const { x, y, width: w, height: h } = box;
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText(`正空间：一维原子链 ρ(x) = Σ δ(x − na)　（N = ${state.N} 个原子，间距 a）`, x, y - 10);
  const spacing = w / 11, cy = y + h * 0.62;
  ctx.strokeStyle = 'rgba(135,164,186,.35)';
  ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + w, cy); ctx.stroke();
  const start = x + (w - (10 * spacing)) / 2;
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2;
  for (let n = -5; n <= 5; n++) {
    const px = start + (n + 5) * spacing;
    ctx.beginPath(); ctx.moveTo(px, cy - 44); ctx.lineTo(px, cy + 4); ctx.stroke();
    ctx.beginPath(); ctx.arc(px, cy - 48, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#76e3d1'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,202,122,.7)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(start + 5 * spacing, cy + 14); ctx.lineTo(start + 6 * spacing, cy + 14); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '11px system-ui'; ctx.fillText('a', start + 5.4 * spacing, cy + 27);
  ctx.fillStyle = '#73879b'; ctx.font = '11px system-ui';
  ctx.fillText('真实晶体有限大 → 下图的峰不是无限细的 δ，宽度 ∝ 1/N', x, y + h + 2);
}
function drawFT(ctx, box) {
  const { x, y, width: w, height: h } = box;
  const a = state.a, kMax = (2 * Math.PI) / a * 1.15;
  const px = (k) => x + ((k / (kMax)) + 1) / 2 * w;
  const py = (v) => y + h - (v / 1.08) * h;
  ctx.fillStyle = '#8092a5'; ctx.font = '13px system-ui';
  ctx.fillText('倒空间：|FT| = |sin(N·ka/2) / sin(ka/2)|　（峰间距 2π/a = 倒格子）', x, y - 10);
  ctx.strokeStyle = 'rgba(135,164,186,.16)';
  for (let i = 0; i <= 8; i++) { const gx = x + (w * i) / 8; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(x, py(0)); ctx.lineTo(x + w, py(0)); ctx.stroke();
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,202,122,.5)';
  for (let m = -2; m <= 2; m++) { const gx = px(m * (2 * Math.PI) / a); ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '11px system-ui';
  ctx.fillText('倒格点 G = 2πm/a', px(2 * Math.PI / a) - 88, y + 14);
  ctx.beginPath();
  const steps = 500;
  for (let i = 0; i <= steps; i++) {
    const k = -kMax + (i / steps) * 2 * kMax;
    const v = dirichlet(k * a, state.N) / state.N;
    const X = px(k), Y = py(v);
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.4; ctx.stroke();
  const kProbe = state.G * Math.PI;
  ctx.beginPath(); ctx.arc(px(kProbe), py(dirichlet(kProbe * a, state.N) / state.N), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffca7a'; ctx.fill();
  ctx.fillStyle = '#73879b'; ctx.font = '11px system-ui';
  ctx.fillText(`−2π/a`, x, y + h + 15); ctx.fillText('+2π/a', x + w - 30, y + h + 15);
}
function drawAct3() {
  const ctx = state.ctxs.a3?.ctx; if (!ctx) return;
  const W = 900, H = 470;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawDeltas(ctx, { x: 60, y: 46, width: W - 100, height: 120 });
  drawFT(ctx, { x: 60, y: 226, width: W - 100, height: 168 });
}

function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const a = state.a;
  set('ftNValue', state.N + ' 个');
  set('ftAValue', a.toFixed(1) + ' nm');
  set('ftGValue', (state.G >= 0 ? '+' : '') + state.G.toFixed(2));
  set('ftPeak', (2 * Math.PI / a).toFixed(2) + ' nm⁻¹');
  set('ftWidth', (2.78 / (state.N * a)).toFixed(3) + ' nm⁻¹');
  const v = dirichlet(Math.abs(state.G * Math.PI) * a, state.N) / state.N;
  set('ftProbe', v >= 0.999 ? '1.00（正中倒格点）' : v.toFixed(3));
  const f = $('#ftFValue'); if (f) f.textContent = state.f.toFixed(2);
  const com = $('#ftComValue'); if (com) com.textContent = comDist(state.f).toFixed(3);
}

// ---------- 三幕状态机 ----------
function setAct(n) {
  state.act = Math.max(1, Math.min(3, n));
  document.querySelectorAll('#ftView .ft-act').forEach((el) => el.classList.toggle('hidden', Number(el.dataset.ftAct) !== state.act));
  document.querySelectorAll('#ftView .ft-dot').forEach((d) => d.classList.toggle('active', Number(d.dataset.act) === state.act));
  const prev = $('#ftPrev'), next = $('#ftNext');
  if (prev) prev.disabled = state.act === 1;
  if (next) next.disabled = state.act === 3;
  // 切幕先重新量尺寸：刚显示的画布此刻才能量到真实宽度（隐藏时初始化的是退回尺寸）
  if (state.act === 1) { state.ctxs.a1 = resizeCanvas($('#ftAct1Canvas'), 900, 380); drawAct1(); }
  if (state.act === 2) { state.ctxs.a2 = resizeCanvas($('#ftAct2Canvas'), 900, 420); startLoop(); } else stopLoop();
  if (state.act === 3) { state.ctxs.a3 = resizeCanvas($('#ftCanvas'), 900, 470); drawAct3(); }
}
function loop() {
  if (!(state.act === 2 && state.active && !document.hidden)) { state.raf = false; return; } // 0.4.2 可见性门控
  if (state.sweep) { state.f += state.sweepV; if (state.f > 6.3) state.f = -0.1; updateReadouts(); }
  drawAct2();
  state.raf = requestAnimationFrame(loop);
}
function startLoop() { if (!state.raf) state.raf = requestAnimationFrame(loop); }
function stopLoop() { if (state.raf) { cancelAnimationFrame(state.raf); state.raf = false; } }

export function setActFT(n) { setAct(n); }
// 页面切入时调用：隐藏期间画布量不到宽度，此刻按真实容器宽重排（RO 不响应 display:none→block）
export function refreshFTLayout() {
  if (state.act === 1) { state.ctxs.a1 = resizeCanvas($('#ftAct1Canvas'), 900, 380); drawAct1(); }
  if (state.act === 2) { state.ctxs.a2 = resizeCanvas($('#ftAct2Canvas'), 900, 420); drawAct2(); }
  if (state.act === 3) { state.ctxs.a3 = resizeCanvas($('#ftCanvas'), 900, 470); drawAct3(); }
}
export function setFTF(v) { state.f = v; state.sweep = false; const b = $('#ftSweep'); if (b) b.textContent = '▶ 自动扫描'; const el = $('#ftF'); if (el) el.value = String(v); updateReadouts(); if (state.act === 2) drawAct2(); }
export function setFTN(n) { state.N = Math.max(2, Math.min(32, Math.round(Number(n)) || 2)); const el = $('#ftN'); if (el) el.value = String(state.N); updateReadouts(); if (state.act === 3) drawAct3(); }

export function initFourierFTLab({ showToast }) {
  state.canvas = $('#ftCanvas');
  state.ctxs.a1 = resizeCanvas($('#ftAct1Canvas'), 900, 380);
  state.ctxs.a2 = resizeCanvas($('#ftAct2Canvas'), 900, 420);
  state.ctxs.a3 = resizeCanvas($('#ftCanvas'), 900, 470);
  // 第一幕成分控件
  state.parts.forEach((p, i) => {
    $(`#ftC${i}on`).addEventListener('change', (e) => { p.on = e.target.checked; updateReadouts(); if (state.act === 1) drawAct1(); });
    $(`#ftC${i}amp`).addEventListener('input', (e) => { p.amp = Number(e.target.value); $(`#ftC${i}ampVal`).textContent = p.amp.toFixed(1); updateReadouts(); if (state.act === 1) drawAct1(); });
  });
  // 第二幕
  $('#ftF').addEventListener('input', (e) => { state.f = Number(e.target.value); state.sweep = false; const b = $('#ftSweep'); if (b) b.textContent = '▶ 自动扫描'; updateReadouts(); drawAct2(); });
  $('#ftSweep').addEventListener('click', (e) => { state.sweep = !state.sweep; e.currentTarget.textContent = state.sweep ? 'Ⅱ 暂停扫描' : '▶ 自动扫描'; if (state.sweep) startLoop(); });
  // 第三幕
  $('#ftN').addEventListener('input', (e) => { state.N = Math.round(Number(e.target.value)); updateReadouts(); drawAct3(); });
  $('#ftA').addEventListener('input', (e) => { state.a = Number(e.target.value); updateReadouts(); drawAct3(); });
  $('#ftG').addEventListener('input', (e) => { state.G = Number(e.target.value); updateReadouts(); drawAct3(); });
  $('#resetFT').addEventListener('click', () => {
    Object.assign(state, { N: 8, a: 1, G: 1, f: 0.2, sweep: true });
    state.parts.forEach((p, i) => { p.on = i < 2; p.amp = [1, 0.6, 0.5][i]; $(`#ftC${i}on`).checked = p.on; $(`#ftC${i}amp`).value = p.amp; $(`#ftC${i}ampVal`).textContent = p.amp.toFixed(1); });
    $('#ftN').value = 8; $('#ftA').value = 1; $('#ftG').value = 1; $('#ftF').value = 0.2;
    const b = $('#ftSweep'); if (b) b.textContent = 'Ⅱ 暂停扫描';
    updateReadouts(); setAct(state.act); showToast('已重置');
  });
  // 步进
  $('#ftPrev').addEventListener('click', () => setAct(state.act - 1));
  $('#ftNext').addEventListener('click', () => setAct(state.act + 1));
  document.querySelectorAll('#ftView .ft-dot').forEach((d) => d.addEventListener('click', () => setAct(Number(d.dataset.act))));
  updateReadouts(); setAct(1);
  // ResizeObserver：页面切换/窗口缩放/侧栏变化导致画布宽度改变时，按新宽度原生重排
  // （画布位图尺寸不影响 CSS 布局盒，不会自触发死循环）。隐藏→显示（宽度 0→真实值）也走这里。
  let resizeQueued = false;
  const ro = new ResizeObserver(() => {
    if (resizeQueued) return; resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      if (state.act === 1) { state.ctxs.a1 = resizeCanvas($('#ftAct1Canvas'), 900, 380); drawAct1(); }
      if (state.act === 2) { state.ctxs.a2 = resizeCanvas($('#ftAct2Canvas'), 900, 420); drawAct2(); }
      if (state.act === 3) { state.ctxs.a3 = resizeCanvas($('#ftCanvas'), 900, 470); drawAct3(); }
    });
  });
  ['#ftAct1Canvas', '#ftAct2Canvas', '#ftCanvas'].forEach((sel) => { const c = $(sel); if (c) ro.observe(c); });
}
