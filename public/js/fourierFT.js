// fourierFT.js —— 倒格子与傅里叶：两块动手画布，补上"倒格子 = 正格子的傅里叶变换"这一环。
// ① δ 串分解：一维原子链 ρ(x)=Σδ(x−na)，其傅里叶变换仍是间距 2π/a 的 δ 串——一维倒格子。
// ② 有限链展宽：N 个原子的有限链，变换从 δ 峰展宽为主瓣宽度 4π/(Na) 的峰——晶粒越小衍射峰越宽。
// 峰位/峰宽全部按上式实时计算，无任何硬编码伪数据。

const $ = (selector) => document.querySelector(selector);

const state = {
  canvas: null, ctx: null, N: 8, a: 1, G: 0 // G 以 π/a 为单位（−2..2），探针位置
};

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}

// |FT|：有限链的变换 = sin(Nx/2)/sin(x/2)（狄利克雷核，x = k·a），归一化峰值 1
const dirichlet = (x, N) => { const s = Math.sin(x / 2); return Math.abs(s) < 1e-9 ? N : Math.abs(Math.sin(N * x / 2) / s); };

function draw() {
  const ctx = state.ctx, W = 900, H = 470;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  drawDeltas(ctx, { x: 60, y: 46, width: W - 100, height: 120 });
  drawFT(ctx, { x: 60, y: 226, width: W - 100, height: 168 });
}

// 上图：正空间——原子链（δ 串），标出 N 与 a
function drawDeltas(ctx, box) {
  const { x, y, width: w, height: h } = box;
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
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
  // 间距 a 标注
  ctx.strokeStyle = 'rgba(255,202,122,.7)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(start + 5 * spacing, cy + 14); ctx.lineTo(start + 6 * spacing, cy + 14); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '10px system-ui'; ctx.fillText('a', start + 5.4 * spacing, cy + 27);
  ctx.fillStyle = '#73879b'; ctx.font = '10px system-ui';
  ctx.fillText('真实晶体有限大 → 下图的峰不是无限细的 δ，宽度 ∝ 1/N', x, y + h + 2);
}

// 下图：倒空间——|FT| 曲线（狄利克雷核），峰位 2π/a 的整数倍；滑杆控制 N 与探针 G
function drawFT(ctx, box) {
  const { x, y, width: w, height: h } = box;
  const a = state.a, kMax = (2 * Math.PI) / a * 1.15;
  const px = (k) => x + ((k / (kMax)) + 1) / 2 * w;         // k ∈ [−kMax, kMax]
  const py = (v) => y + h - (v / 1.08) * h;                  // 归一化 0..1.08

  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('倒空间：|FT| = |sin(N·ka/2) / sin(ka/2)|　（峰间距 2π/a = 倒格子）', x, y - 10);
  ctx.strokeStyle = 'rgba(135,164,186,.16)';
  for (let i = 0; i <= 8; i++) { const gx = x + (w * i) / 8; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(x, py(0)); ctx.lineTo(x + w, py(0)); ctx.stroke();
  // 倒格点位置 G = 2πm/a（m = −2..2）
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,202,122,.5)';
  for (let m = -2; m <= 2; m++) { const gx = px(m * (2 * Math.PI) / a); ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '10px system-ui';
  ctx.fillText('倒格点 G = 2πm/a', px(2 * Math.PI / a) - 88, y + 14);
  // |FT| 曲线
  ctx.beginPath();
  const steps = 500;
  for (let i = 0; i <= steps; i++) {
    const k = -kMax + (i / steps) * 2 * kMax;
    const v = dirichlet(k * a, state.N) / state.N;
    const X = px(k), Y = py(v);
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.4; ctx.stroke();
  // 探针：当前 G 处的 |FT| 值
  const kProbe = state.G * Math.PI;
  ctx.beginPath(); ctx.arc(px(kProbe), py(dirichlet(kProbe * a, state.N) / state.N), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffca7a'; ctx.fill();
  ctx.fillStyle = '#73879b'; ctx.font = '10px system-ui';
  ctx.fillText(`−2π/a`, x, y + h + 15); ctx.fillText('+2π/a', x + w - 30, y + h + 15);
}

function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  const a = state.a, k = Math.abs(state.G * Math.PI);
  set('ftNValue', state.N + ' 个');
  set('ftAValue', a.toFixed(1) + ' nm');
  set('ftPeak', (2 * Math.PI / a).toFixed(2) + ' nm⁻¹');
  const v = dirichlet(k * a, state.N) / state.N;
  set('ftProbe', v >= 0.999 ? '1.00（正中倒格点）' : v.toFixed(3));
  // 主瓣宽度（半高全宽近似）：FWHM ≈ 0.9 × 2π/(Na)
  set('ftWidth', (2.78 / (state.N * a)).toFixed(3) + ' nm⁻¹');
}

export function initFourierFTLab({ showToast }) {
  state.canvas = $('#ftCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 470);
  $('#ftN').addEventListener('input', (e) => { state.N = Math.round(Number(e.target.value)); updateReadouts(); draw(); });
  $('#ftA').addEventListener('input', (e) => { state.a = Number(e.target.value); updateReadouts(); draw(); });
  $('#ftG').addEventListener('input', (e) => { state.G = Number(e.target.value); updateReadouts(); draw(); });
  $('#resetFT').addEventListener('click', () => {
    Object.assign(state, { N: 8, a: 1, G: 1 });
    $('#ftN').value = 8; $('#ftA').value = 1; $('#ftG').value = 1;
    updateReadouts(); draw(); showToast('已重置');
  });
  updateReadouts(); draw();
  let resizeQueued = false;
  window.addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; state.ctx = resizeCanvas(state.canvas, 900, 470); draw(); }); });
}
export function setFTG(quanta) { // 「→ 去验证」把探针拉到指定 G（以 π/a 计）
  state.G = Math.max(-2, Math.min(2, Number(quanta) || 0));
  const el = $('#ftG'); if (el) el.value = String(state.G);
  updateReadouts(); draw();
}
