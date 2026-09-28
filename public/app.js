import { initLatticeLab, setLatticeMode } from './js/lattice-lab.js';
import { initLatticeQuiz, initExponentialQuiz, getMastery, getHistory, clearQuizRecords, addQuizRecord } from './js/quiz.js';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const views = {
  overview: { section: 'overviewView', label: '首页总览' },
  lattice: { section: 'latticeView', label: '晶格与倒格子' },
  systems: { section: 'systemsView', label: '晶系与布拉维' },
  exponential: { section: 'exponentialView', label: '指数与复指数' },
  phonon: { section: 'placeholderView', label: '声子与色散', title: '声子与色散', text: '这个模块已经写入产品路线图，下一步将加入一维原子链、色散关系和群速度实验。' },
  band: { section: 'placeholderView', label: '能带与费米面', title: '能带与费米面', text: '这个模块将把自由电子、紧束缚模型、态密度和费米能级放进同一个可操作的实验台。' },
  formula: { section: 'placeholderView', label: '公式实验台', title: '公式实验台', text: '这里会收集指数、复数、傅里叶变换、特征值等数学工具，并把它们接回固体物理模型。' },
  record: { section: 'recordView', label: '学习记录' }
};

let currentView = 'overview';
let toastTimer;
function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function goTo(viewName) {
  const view = views[viewName] || views.overview;
  currentView = viewName;
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === viewName));
  Object.values(views).forEach((item) => document.getElementById(item.section)?.classList.add('hidden'));
  document.getElementById(view.section)?.classList.remove('hidden');
  $('#breadcrumbCurrent').textContent = view.label;
  if (view.section === 'placeholderView') {
    $('#placeholderTitle').textContent = view.title || view.label;
    $('#placeholderText').textContent = view.text || '模块正在设计中。';
  }
  if (viewName === 'record') renderRecordPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$$('.nav-item').forEach((item) => item.addEventListener('click', () => goTo(item.dataset.view)));
$$('[data-jump]').forEach((item) => item.addEventListener('click', () => goTo(item.dataset.jump)));
$('#helpButton').addEventListener('click', () => showToast('先选择一个模型，调整参数前先写下自己的预测。'));

function resizeCanvasForDpr(canvas, width, height) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.aspectRatio = `${width} / ${height}`;
  const context = canvas.getContext('2d');
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  return context;
}

initLatticeLab({ showToast });
initLatticeQuiz(goVerify);
initExponentialQuiz(goVerify);

// 预测挑战抽屉：舞台右上按钮开合；「→ 去验证」先关抽屉再切模式，保证画布可见
const quizDrawer = $('#quizDrawer');
const quizToggle = $('#quizToggle');
function setQuizDrawer(open) {
  quizDrawer?.classList.toggle('open', open);
  quizDrawer?.setAttribute('aria-hidden', String(!open));
  quizToggle?.setAttribute('aria-expanded', String(open));
}
quizToggle?.addEventListener('click', () => setQuizDrawer(!quizDrawer?.classList.contains('open')));
$('#quizDrawerClose')?.addEventListener('click', () => setQuizDrawer(false));

// 判题反馈的「→ 去验证」动线：一键切换到对应视图并滚到画布；晶格页题卡在抽屉里，跳转前先收起
function goVerify(act) {
  setQuizDrawer(false);
  if (act === 'exp-controls') { $('#expCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  setLatticeMode(act);
  $('#latticeCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 学习记录页：概念掌握度（每题取最近一次结果）+ 最近答题历史
function renderRecordPage() {
  const mHost = $('#masteryHost');
  mHost.innerHTML = getMastery().map((m) => {
    const pct = m.total ? Math.round((m.solved / m.total) * 100) : 0;
    return `<div class="mastery-row${pct === 100 ? ' done' : ''}">
      <div class="mastery-top"><span>${esc(m.concept)}</span><span>${m.solved} / ${m.total}</span></div>
      <div class="mastery-bar"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join('');
  const log = getHistory();
  $('#historyHost').innerHTML = log.length
    ? log.slice(0, 12).map((it) => `<div class="history-row"><span class="history-mark ${it.correct ? 'ok' : 'bad'}">${it.correct ? '✓' : '✗'}</span><span>${esc(it.concept)}</span><span style="flex:1"></span><span>${esc(String(it.at).slice(5, 16)).replace('T', ' ')}</span></div>`).join('')
    : '<p style="color:#68788d;font-size:11px;margin:0">还没有答题记录。去晶格页或指数页的 PREDICT 卡片做第一道预测。</p>';
}
$('#clearQuizRecords')?.addEventListener('click', () => { clearQuizRecords(); renderRecordPage(); showToast('学习记录已清空'); });

const exp = {
  canvas: $('#expCanvas'), ctx: $('#expCanvas').getContext('2d'), rate: .6, frequency: 1, time: 2, playing: false, phase: 0
};
function drawExp() {
  const ctx = exp.ctx;
  ctx.clearRect(0, 0, 900, 520);
  const bg = ctx.createLinearGradient(0, 0, 900, 520); bg.addColorStop(0, '#111d2c'); bg.addColorStop(1, '#0b1523'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 900, 520);
  const split = 462; ctx.strokeStyle = 'rgba(148,174,194,.16)'; ctx.setLineDash([4, 7]); ctx.beginPath(); ctx.moveTo(split, 52); ctx.lineTo(split, 468); ctx.stroke(); ctx.setLineDash([]);
  drawWavePlot(ctx, { x: 25, y: 46, width: 402, height: 408 });
  drawComplexPlane(ctx, { x: 495, y: 55, width: 350, height: 350 });
  $('#expRateValue').textContent = exp.rate.toFixed(2); $('#expFrequencyValue').textContent = exp.frequency.toFixed(2); $('#expTimeValue').textContent = exp.time.toFixed(2);
  if (exp.playing) { exp.time += .02; if (exp.time > 6.28) exp.time = 0; $('#expTime').value = exp.time.toFixed(2); exp.phase += .02; requestAnimationFrame(drawExp); }
}
function drawWavePlot(ctx, box) {
  const { x, y, width, height } = box; const left = x + 36; const right = x + width - 12; const top = y + 25; const bottom = y + height - 30;
  ctx.fillStyle = '#8092a5'; ctx.font = '10px system-ui'; ctx.fillText('指数衰减  e⁻ˣ/λ', left, y + 8);
  ctx.strokeStyle = 'rgba(135,164,186,.17)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) { const gx = left + ((right - left) * i) / 4; const gy = top + ((bottom - top) * i) / 4; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke(); ctx.beginPath(); ctx.moveTo(left, gy); ctx.lineTo(right, gy); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(165,189,207,.38)'; ctx.beginPath(); ctx.moveTo(left, bottom); ctx.lineTo(right, bottom); ctx.stroke(); ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= 120; i += 1) { const xx = i / 120 * 6; const val = Math.exp(-exp.rate * xx); const px = left + (right - left) * i / 120; const py = bottom - (bottom - top) * val; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.strokeStyle = '#ffca7a'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#75879a'; ctx.font = '9px system-ui'; ctx.fillText('0', left - 3, bottom + 16); ctx.fillText('x', right - 2, bottom + 16); ctx.fillText('1', left - 17, top + 3); ctx.fillText('0', left - 17, bottom + 3);
}
function drawComplexPlane(ctx, box) {
  const { x, y, width, height } = box; const cx = x + width / 2; const cy = y + height / 2; const radius = Math.min(width, height) * .33; const magnitude = Math.exp(-exp.rate * (exp.time / 2)); const theta = exp.frequency * exp.time + exp.phase * .2; const vx = Math.cos(theta) * radius * magnitude; const vy = Math.sin(theta) * radius * magnitude;
  ctx.fillStyle = '#8092a5'; ctx.font = '10px system-ui'; ctx.fillText('复指数  eⁱθ', x + 7, y - 13);
  ctx.strokeStyle = 'rgba(135,164,186,.17)'; ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - radius - 20, cy); ctx.lineTo(cx + radius + 20, cy); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx, cy - radius - 20); ctx.lineTo(cx, cy + radius + 20); ctx.stroke();
  ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(118,227,209,.2)'; ctx.beginPath(); ctx.arc(cx, cy, radius * magnitude, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + vx, cy - vy); ctx.strokeStyle = '#76e3d1'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx + vx, cy - vy, 6, 0, Math.PI * 2); ctx.fillStyle = '#76e3d1'; ctx.fill(); ctx.beginPath(); ctx.arc(cx + vx - 1.5, cy - vy - 1.5, 2, 0, Math.PI * 2); ctx.fillStyle = '#eafffc'; ctx.fill();
  ctx.fillStyle = '#77899c'; ctx.font = '9px system-ui'; ctx.fillText('Re', cx + radius + 8, cy - 7); ctx.fillText('Im', cx + 8, cy - radius - 8); ctx.fillText(`|z| = ${magnitude.toFixed(2)}`, x + 9, y + height + 18); ctx.fillText(`θ = ${theta.toFixed(2)}`, x + width - 83, y + height + 18);
}
resizeCanvasForDpr(exp.canvas, 900, 520); drawExp();
function bindExpControls() {
  $('#expRate').addEventListener('input', (event) => { exp.rate = Number(event.target.value); drawExp(); });
  $('#expFrequency').addEventListener('input', (event) => { exp.frequency = Number(event.target.value); drawExp(); });
  $('#expTime').addEventListener('input', (event) => { exp.time = Number(event.target.value); drawExp(); });
  $('#resetExponential').addEventListener('click', () => { exp.rate = .6; exp.frequency = 1; exp.time = 2; $('#expRate').value = .6; $('#expFrequency').value = 1; $('#expTime').value = 2; drawExp(); showToast('指数模型已重置'); });
  $('#playExp').addEventListener('click', (event) => { exp.playing = !exp.playing; event.currentTarget.textContent = exp.playing ? 'Ⅱ 暂停' : '▶ 动画'; if (exp.playing) drawExp(); });
}
bindExpControls();

$$('#overviewOptions button').forEach((button) => button.addEventListener('click', () => {
  const feedback = $('#overviewFeedback');
  $$('#overviewOptions button').forEach((item) => item.classList.remove('correct', 'incorrect'));
  const right = button.dataset.answer === 'right';
  addQuizRecord('ov-dual-scale', '正倒空间联动', right);
  if (right) { button.classList.add('correct'); feedback.textContent = '正确。因为 |b| ∝ 1/a，真实空间越宽，倒格子越紧。'; feedback.classList.remove('error'); }
  else { button.classList.add('incorrect'); feedback.textContent = '再想一步：倒格子基矢和真实空间基矢是对偶关系，尺度会反向变化。'; feedback.classList.add('error'); }
}));

window.addEventListener('resize', () => { resizeCanvasForDpr(exp.canvas, 900, 520); drawExp(); });
