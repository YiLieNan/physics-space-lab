// band.js —— 能带与费米面：一维紧束缚 E(k) = ε₀ − 2t·cos(ka)（取 ε₀=0、a=1，E 以 |t| 为单位）。
// 交互：跳跃积分 t（带宽 W=4t）与每原子电子数 ne（计自旋，0–2）→ 费米能级与填充可视化。
// 静态绘图（仅参数变化时重绘）。

const $ = (selector) => document.querySelector(selector);

const state = { canvas: null, ctx: null, t: 1, ne: 1 };

const energy = (k) => -2 * state.t * Math.cos(k);          // 紧束缚色散
const bandWidth = () => 4 * state.t;
const fillFraction = () => state.ne / 2;                    // 计自旋：每原子 2 个电子填满
const kFermi = () => fillFraction() * Math.PI;              // 1D 态密度均匀 → |k_F| = f·π
const eFermi = () => energy(kFermi());

function resizeCanvas(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr; canvas.height = height * dpr;
  canvas.style.aspectRatio = width + ' / ' + height;
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return ctx;
}

function draw() {
  const ctx = state.ctx, W = 900, H = 460;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const t = state.t;
  const eTop = 2.3 * t, eBot = -eTop;
  const box = { x: 60, y: 36, width: W - 100, height: 268 };
  const px = (k) => box.x + box.width / 2 + (k / Math.PI) * (box.width / 2);
  const py = (E) => box.y + (eTop - E) / (eTop - eBot) * box.height;

  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('一维紧束缚能带 E(k) = −2t·cos(ka)　（第一布里渊区，E 以 |t| 为单位）', box.x, box.y - 12);
  // 网格/轴/区边界
  ctx.strokeStyle = 'rgba(135,164,186,.15)';
  for (let i = 0; i <= 4; i++) { const gx = box.x + (box.width * i) / 4; ctx.beginPath(); ctx.moveTo(gx, box.y); ctx.lineTo(gx, box.y + box.height); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.4)';
  ctx.beginPath(); ctx.moveTo(box.x, box.y + box.height); ctx.lineTo(box.x + box.width, box.y + box.height); ctx.stroke();
  ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,202,122,.55)';
  [box.x, box.x + box.width].forEach((gx) => { ctx.beginPath(); ctx.moveTo(gx, box.y); ctx.lineTo(gx, box.y + box.height); ctx.stroke(); });
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.font = '10px system-ui';
  ctx.fillText('−π/a', box.x, box.y + box.height + 15);
  ctx.fillText('+π/a', box.x + box.width - 26, box.y + box.height + 15);

  // 自由电子抛物线（虚线，周期延拓的两支）——对比"从抛物线到能带"
  ctx.strokeStyle = 'rgba(191,156,255,.45)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 1.3;
  for (const shift of [0, -2 * Math.PI, 2 * Math.PI]) {
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const k = -Math.PI + (i / 120) * 2 * Math.PI;
      const E = ((k + shift) ** 2) * (2 * t / (Math.PI * Math.PI)); // 过 (0,0) 与 (±π, 2t)
      const X = px(k), Y = py(E);
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#bf9cff'; ctx.fillText('自由电子抛物线（周期延拓）', box.x + box.width - 180, box.y + 14);

  // 能带曲线：已填充段加粗着色
  const kf = kFermi();
  const drawBand = (k1, k2, color, width) => {
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const k = k1 + (i / 140) * (k2 - k1);
      const X = px(k), Y = py(energy(k));
      if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    }
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  };
  drawBand(-Math.PI, Math.PI, 'rgba(118,227,209,.35)', 1.6);
  drawBand(-kf, kf, '#76e3d1', 3);

  // 费米能级
  ctx.setLineDash([6, 4]); ctx.strokeStyle = '#ffca7a'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(box.x, py(eFermi())); ctx.lineTo(box.x + box.width, py(eFermi())); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ffca7a'; ctx.fillText('E_F', box.x + 4, py(eFermi()) - 5);

  ctx.fillStyle = '#73879b'; ctx.font = '10px system-ui';
  ctx.fillText('k = 0（Γ）', px(0) - 18, box.y + box.height + 15);

  // ---------- 下条：第一布里渊区状态填充条 ----------
  const sy = box.y + box.height + 42, sh = 26;
  ctx.fillStyle = '#8092a5'; ctx.font = '11px system-ui';
  ctx.fillText('布里渊区内的电子填充（每点 = 一个 k 态，可容纳自旋↑↓ 两个电子）', box.x, sy - 8);
  const dots = 36;
  for (let i = 0; i < dots; i++) {
    const k = -Math.PI + (i / (dots - 1)) * 2 * Math.PI;
    const filled = Math.abs(k) <= kf + 1e-9;
    ctx.beginPath(); ctx.arc(box.x + (box.width * i) / (dots - 1), sy + sh / 2, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = filled ? '#76e3d1' : 'rgba(150,175,200,.25)'; ctx.fill();
  }
  ctx.fillStyle = '#93a8ba';
  const judge = state.ne >= 2 ? '满带 → 绝缘体（没有空态可去）' : state.ne <= 0 ? '空带 → 无电子可导电' : '未填满 → 金属（费米能级附近有空态）';
  ctx.fillText('填充 ' + (fillFraction() * 100).toFixed(0) + '%　·　' + judge, box.x, sy + sh + 18);
}

function updateReadouts() {
  const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  set('bandTValue', state.t.toFixed(2));
  set('bandNeValue', state.ne.toFixed(1));
  set('bandWidthValue', bandWidth().toFixed(2) + ' |t|');
  set('bandEFValue', eFermi().toFixed(2) + ' |t|');
  set('bandFillValue', (fillFraction() * 100).toFixed(0) + '%');
}

export function initBandLab({ showToast }) {
  state.canvas = $('#bandCanvas');
  state.ctx = resizeCanvas(state.canvas, 900, 460);
  $('#bandT').addEventListener('input', (e) => { state.t = Number(e.target.value); updateReadouts(); draw(); });
  $('#bandNe').addEventListener('input', (e) => { state.ne = Number(e.target.value); updateReadouts(); draw(); });
  $('#resetBand').addEventListener('click', () => {
    state.t = 1; state.ne = 1;
    $('#bandT').value = 1; $('#bandNe').value = 1;
    updateReadouts(); draw(); showToast('能带模型已重置');
  });
  updateReadouts(); draw();
  let resizeQueued = false;
  window.addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; state.ctx = resizeCanvas(state.canvas, 900, 460); draw(); }); });
}
