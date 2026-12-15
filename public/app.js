import { initLatticeLab, setLatticeMode, setLatticeActive } from './js/lattice-lab.js?v=0.33.0';
import { initLatticeQuiz, initExponentialQuiz, initPhononQuiz, initFormulaQuiz, initBandQuiz, initFTQuiz, initDiffractionQuiz, initCellQuiz, initMillerQuiz, initBondQuiz, initSymmetryQuiz, initLattQuiz, initThermalQuiz, initBlochQuiz, initSemiQuiz, renderAdaptedQuestion, pickDailyQuestion, getMastery, getHistory, getWrongQuestions, clearQuizRecords, addQuizRecord, mergeRemoteProgress, serializeProgress, renderQuiz } from './js/quiz.js?v=0.33.0';
import { initCellLab, refreshCellLayout, goCell as goCellLab } from './js/cell-lab.js?v=0.33.0';
import { initMillerLab, refreshMillerLayout, goMiller as goMillerLab } from './js/miller-lab.js?v=0.33.0';
import { initBondLab, refreshBondLayout, goBond as goBondLab, setBondActive } from './js/bond-lab.js?v=0.33.0';
import { initSymmetryLab, refreshSymmetryLayout, goSymmetry as goSymmetryLab } from './js/symmetry-lab.js?v=0.33.0';
import { initLattLab, refreshLattLayout, goLatt as goLattLab, setLattActive } from './js/latt-lab.js?v=0.33.0';
import { initThermalLab, refreshThermalLayout, goThermal as goThermalLab, setThermalActive } from './js/thermal-lab.js?v=0.33.0';
import { initBlochLab, refreshBlochLayout, goBloch as goBlochLab, setBlochActive } from './js/bloch-lab.js?v=0.33.0';
import { initSemiLab, refreshSemiLayout, goSemi as goSemiLab, setSemiActive } from './js/semi-lab.js?v=0.33.0';
import { initNotesMap, renderNotesMap, notesProgressText, mergeRemoteTouched, allNotes, noteStatus } from './js/notes-map.js?v=0.33.0';
import { initFourierFTLab, setActFT, setFTF, setFTN, refreshFTLayout, setFTActive } from './js/fourierFT.js?v=0.33.0';
import { initDiffractionLab, refreshDiffractionLayout } from './js/diffraction.js?v=0.33.0';
import { initCIFViewer, loadCIF, refreshCIFLayout } from './js/cifviewer.js?v=0.33.0';
import { initPhononLab, setK, setPhononVisible } from './js/phonon.js?v=0.33.0';
import { initFourierLab, refreshFourierLayout } from './js/fourier.js?v=0.33.0';
import { initBandLab, refreshBandLayout } from './js/band.js?v=0.33.0';
import { initAIPanel, openAIPanel, closeAIPanel, aiConfigured, aiGenerateQuestion } from './js/ai.js?v=0.33.0';
import { initCloudSync, openSyncPanel, closeSyncPanel } from './js/cloudsync.js?v=0.33.0';
import { initExam, renderExamPagePublic } from './js/exam.js?v=0.33.0';
import { resizeCanvas } from './js/canvas-util.js?v=0.33.0';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let closeQuizWindows = () => {};   // 题目浮窗的收起函数（initQuizWindows 里替换）
let exitCanvasFull = () => {};     // 画布全屏的退出函数（initMobileUI 里替换；切页时也要收）

const views = {
  overview: { section: 'overviewView', label: '首页总览', short: '首页' },
  guide: { section: 'guideView', label: '学习指南', short: '指南' },
  exam: { section: 'examView', label: '期末模拟', short: '期末' },
  lattice: { section: 'latticeView', label: '晶格与倒格子', short: '晶格' },
  cell: { section: 'cellView', label: '原胞手术台', short: '原胞' },
  miller: { section: 'millerView', label: '晶向与晶面', short: '晶向' },
  notes: { section: 'notesView', label: '笔记对照', short: '笔记' },
  ft: { section: 'ftView', label: '倒格子与傅里叶', short: '倒格子' },
  diff: { section: 'diffView', label: '衍射与布拉格', short: '衍射' },
  systems: { section: 'systemsView', label: '晶系与布拉维', short: '晶系' },
  bond: { section: 'bondView', label: '固体的结合', short: '结合' },
  cifviewer: { section: 'cifView', label: 'CIF 查看器', short: 'CIF' },
  exponential: { section: 'exponentialView', label: '指数与复指数', short: '指数' },
  phonon: { section: 'phononView', label: '声子与色散', short: '声子' },
  latt: { section: 'lattView', label: '晶格振动', short: '振动' },
  thermal: { section: 'thermalView', label: '声子与热学性质', short: '热学' },
  bloch: { section: 'blochView', label: '能带理论', short: '能带' },
  semi: { section: 'semiView', label: '半导体', short: '半导体' },
  band: { section: 'bandView', label: '能带入门', short: '能带入门' },
  formula: { section: 'formulaView', label: '公式实验台', short: '公式' },
  record: { section: 'recordView', label: '学习记录', short: '记录' }
};
const mobileQuery = matchMedia('(max-width: 900px)');
function viewLabel(view) { return mobileQuery.matches && view.short ? view.short : view.label; }

let currentView = 'overview';
let toastTimer;
function showToast(message, isErr) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.toggle('error', !!isErr); // 错误用红色变体，不再和成功同色
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), isErr ? 4000 : 2200);
}

function goTo(viewName) {
  const view = views[viewName] || views.overview;
  currentView = viewName;
  markVisited(viewName);
  closeQuizWindows();
  exitCanvasFull();
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === viewName));
  Object.values(views).forEach((item) => document.getElementById(item.section)?.classList.add('hidden'));
  document.getElementById(view.section)?.classList.remove('hidden');
  $('#breadcrumbCurrent').textContent = viewLabel(view);
  if (viewName === 'ft') refreshFTLayout(); // 隐藏期间画布量不到宽，切入时按真实宽度重排
  if (viewName === 'band') refreshBandLayout();
  if (viewName === 'diff') refreshDiffractionLayout();
  if (viewName === 'formula') refreshFourierLayout();
  if (viewName === 'cifviewer') refreshCIFLayout();
  if (viewName === 'cell') refreshCellLayout(); // 三个新页面的画布同样要在切入时重排
  if (viewName === 'miller') refreshMillerLayout();
  if (viewName === 'bond') refreshBondLayout();
  if (viewName === 'latt') refreshLattLayout();
  if (viewName === 'thermal') refreshThermalLayout(); // 声子与热学性质的画布同理
  if (viewName === 'bloch') refreshBlochLayout();     // 能带理论、半导体两页同理
  if (viewName === 'semi') refreshSemiLayout();
  if (viewName === 'systems') refreshSymmetryLayout(); // 固体的结合、立方体对称操作的画布同理
  if (viewName === 'notes') renderNotesMap();
  if (viewName === 'record') renderRecordPage();
  if (viewName === 'overview') { renderOverviewProgress(); renderTodayChallenge(); }
  if (viewName === 'guide') renderGuidePage();
  if (viewName === 'exam') renderExamPagePublic();
  renderTourCard();
  window.__aiContext = buildAIContext();
  // 只让当前可见的模块运行动画：隐藏画布的后台重绘会吃满主线程
  setFTActive(viewName === 'ft'); // 傅里叶第二幕动画门控（离开页面即停扫）
  setLatticeActive(viewName === 'lattice');
  setPhononVisible(viewName === 'phonon');
  setBondActive(viewName === 'bond'); // 势能井的振动、结合能的滑动只在本页可见时跑
  setLattActive(viewName === 'latt'); // 晶格振动的链、环、小球同理
  setThermalActive(viewName === 'thermal'); // 声子统计的链、热传导的粒子同理
  setBlochActive(viewName === 'bloch');     // 能带理论的离子和电子同理
  setSemiActive(viewName === 'semi');
  if (viewName === 'exponential') { resizeCanvas(exp.canvas, 900, 520); drawExp(); } // 重排清位图，切入必重画
  if (('#' + viewName) !== location.hash) history.replaceState(null, '', '#' + viewName); // 刷新后可停在当前页
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

$$('.nav-item').forEach((item) => item.addEventListener('click', () => goTo(item.dataset.view)));
$$('[data-jump]').forEach((item) => item.addEventListener('click', () => goTo(item.dataset.jump)));

// ---------- 帮助中心 + 首次访问引导 ----------
const helpOverlay = $('#helpOverlay');
// 浮层打开时把底下的页面设为 inert：键盘 Tab 不会走到被盖住的控件
function setHelpInert(on) {
  document.querySelectorAll('.app-shell, .ai-drawer, .toast').forEach((el) => { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); });
  if (on) $('#helpClose')?.focus();
}
function openHelp(fullReference) {
  helpOverlay?.classList.remove('hidden');
  setHelpInert(true);
  const ref = $('#helpReference');
  if (ref) ref.hidden = !fullReference;
}
function closeHelp() {
  helpOverlay?.classList.add('hidden');
  setHelpInert(false);
  localStorage.setItem('physics-space-onboarded', '1');
}
$('#helpClose')?.addEventListener('click', closeHelp);
$('#helpBrowse')?.addEventListener('click', closeHelp);
$('#helpStart')?.addEventListener('click', () => { closeHelp(); startTour(); });
helpOverlay?.addEventListener('click', (e) => { if (e.target === helpOverlay) closeHelp(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && helpOverlay && !helpOverlay.classList.contains('hidden')) closeHelp(); });
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  // 依序关最上层的浮层：帮助 > 预测抽屉 > 云同步 > AI 学伴
  if (helpOverlay && !helpOverlay.classList.contains('hidden')) { closeHelp(); return; }
  if (quizDrawer?.classList.contains('open')) { setQuizDrawer(false); return; }
  if ($('#syncDrawer')?.classList.contains('open')) { closeSyncPanel(); return; }
  if ($('#aiDrawer')?.classList.contains('open')) closeAIPanel();
});
$('#helpButton').addEventListener('click', () => openHelp(true));
if (!localStorage.getItem('physics-space-onboarded')) openHelp(false); // 首次访问：只弹三步引导

// ---------- 晶格页新手任务清单（四步打勾，全部完成或手动收起后不再出现） ----------
const TASK_KEY = 'physics-space-tasks';
const TASKS_HIDDEN_KEY = 'physics-space-tasks-hidden';
const taskState = Object.assign({ predict: false, slider: false, mode: false, correct: false }, JSON.parse(localStorage.getItem(TASK_KEY) || '{}'));
function renderTaskBar() {
  const bar = $('#newbieBar');
  if (!bar) return;
  if (localStorage.getItem(TASKS_HIDDEN_KEY)) { bar.hidden = true; return; }
  const allDone = Object.values(taskState).every(Boolean);
  if (allDone) { bar.hidden = true; localStorage.setItem(TASKS_HIDDEN_KEY, '1'); return; }
  // 未完成的任务可以点击：自动高亮对应控件（或打开预测抽屉），不用猜"a 滑块"是什么
  const items = [
    ['predict', '做一道预测', '在「预测挑战」抽屉里凭直觉选一个答案', () => setQuizDrawer(true)],
    ['slider', '拖一次「晶胞边长」滑块', '就是左栏的 a 滑块：拖动它，看模型变大、右上角 |b₁| 变小', () => pulseControl($('#latticeA')?.closest('.control-group'))],
    ['mode', '换一个观察视图', '画布上方的 01–05 标签：晶胞 / 分层堆叠 / 最近邻 / 双空间 / 倒格子', () => pulseControl($('.explore-tabs'))],
    ['correct', '答对一题', '答错也没关系，反馈会告诉你去哪验证', () => setQuizDrawer(true)]
  ];
  bar.innerHTML = `<b class="nb-title">新手任务</b>` + items.map(([k, label, tip]) => {
    if (taskState[k]) return `<span class="nb-item done"><i>✓</i>${label}</span>`;
    const it = items.find(([kk]) => kk === k);
    return `<button class="nb-item" data-task="${k}" title="${it[2]}">□ ${label}</button>`;
  }).join('')
    + `<button class="nb-close" id="nbClose" aria-label="收起新手任务">×</button>`;
  bar.hidden = false;
  bar.querySelectorAll('.nb-item[data-task]').forEach((b) => b.addEventListener('click', () => {
    items.find(([k]) => k === b.dataset.task)[3]?.();
  }));
  $('#nbClose')?.addEventListener('click', () => { localStorage.setItem(TASKS_HIDDEN_KEY, '1'); bar.hidden = true; });
}
// 把视线引到目标控件：闪两下描边并滚动到可见位置
function pulseControl(el) {
  if (!el) return;
  el.classList.remove('task-hint-pulse');
  void el.offsetWidth; // 重置动画
  el.classList.add('task-hint-pulse');
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  setTimeout(() => el.classList.remove('task-hint-pulse'), 2600);
}
function completeTask(key) {
  if (taskState[key]) return;
  taskState[key] = true;
  localStorage.setItem(TASK_KEY, JSON.stringify(taskState));
  renderTaskBar();
}
window.addEventListener('quiz-answer', (e) => {
  completeTask('predict');
  if (e.detail?.correct) completeTask('correct');
});
$('#latticeA')?.addEventListener('input', () => completeTask('slider'), { once: false });
$$('#latticeView [data-lattice-mode]').forEach((b) => b.addEventListener('click', () => completeTask('mode')));
renderTaskBar();

initLatticeLab({ showToast });
initPhononLab({ showToast });
initFourierLab({ showToast });
initBandLab({ showToast });
initFourierFTLab({ showToast });
initDiffractionLab({ showToast });
initCIFViewer({ showToast });
window.addEventListener('ai-need-context', () => { window.__aiContext = buildAIContext(); });
initAIPanel();
$('#aiButton')?.addEventListener('click', () => openAIPanel());
initCloudSync({ showToast, onSynced: () => { renderOverviewProgress(); if (!document.getElementById('recordView')?.classList.contains('hidden')) renderRecordPage(); }, mergeRemote: (r) => mergeRemoteProgress(r) });
$('#cloudButton')?.addEventListener('click', () => openSyncPanel());
$('#profileButton')?.addEventListener('click', () => openSyncPanel()); // 死按钮修复：账号/进度都在云同步抽屉里
$('#syncClose')?.addEventListener('click', () => closeSyncPanel());
window.__aiContext = buildAIContext();
initLatticeQuiz(goVerify);
initExponentialQuiz(goVerify);
initPhononQuiz(goPhonon);
initFormulaQuiz(goFormula);
initBandQuiz(goBand);
initFTQuiz(goFT);
function goDiff(act) {
  const view = document.getElementById('diffView');
  if (view?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="diff"]')?.click();
  if (act === 'diff-bragg') { const el = $('#dgTheta'); if (el) { el.value = 14; el.dispatchEvent(new Event('input', { bubbles: true })); } $('#dgCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (act === 'diff-spec') { $('#dgCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (act === 'diff-thermal') { const el = $('#dgA'); if (el) { el.value = 1.6; el.dispatchEvent(new Event('input', { bubbles: true })); } $('#dgCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  $('#dgCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
initDiffractionQuiz(goDiff);
initCellLab({ showToast });
initMillerLab({ showToast });
initCellQuiz(goCell);
initMillerQuiz(goMiller);
initBondLab({ showToast });
initBondQuiz(goBond);
initLattLab({ showToast });
initLattQuiz(goLatt);
initThermalLab();
initThermalQuiz(goThermal);
initBlochLab();
initBlochQuiz(goBloch);
initSemiLab();
initSemiQuiz(goSemi);
initSymmetryLab({ showToast });
initSymmetryQuiz(goSym);
// 原胞手术台 / 晶向与晶面页「→ 去验证」：先切页，再把实验调到题目对应的状态
function goCell(act) {
  if (document.getElementById('cellView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="cell"]')?.click();
  document.getElementById(goCellLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function goMiller(act) {
  if (document.getElementById('millerView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="miller"]')?.click();
  document.getElementById(goMillerLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 固体的结合页「→ 去验证」：先切页，再把实验调到题目对应的状态
function goBond(act) {
  if (document.getElementById('bondView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="bond"]')?.click();
  document.getElementById(goBondLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
// 晶格振动页「→ 去验证」：先切页，再把实验调到题目对应的状态
function goLatt(act) {
  if (document.getElementById('lattView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="latt"]')?.click();
  document.getElementById(goLattLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
// 声子与热学性质页「→ 去验证」：先切页，再把实验调到题目对应的状态
function goBloch(act) {
  if (document.getElementById('blochView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="bloch"]')?.click();
  document.getElementById(goBlochLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function goSemi(act) {
  if (document.getElementById('semiView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="semi"]')?.click();
  document.getElementById(goSemiLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function goThermal(act) {
  if (document.getElementById('thermalView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="thermal"]')?.click();
  document.getElementById(goThermalLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
// 晶系页「→ 去验证」：把立方体调到题目说的那一转
function goSym(act) {
  if (document.getElementById('systemsView')?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="systems"]')?.click();
  document.getElementById(goSymmetryLab(act))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 公式台/能带页「→ 去验证」：按动线调参数
function goFormula(act) {
  const fv = document.getElementById('formulaView');
  if (fv?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="formula"]')?.click();
  if (act === 'formula-n') {
    const el = $('#fourierN'); if (el) { el.value = 49; el.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  $('#fourierCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function goBand(act) {
  const bv = document.getElementById('bandView');
  if (bv?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="band"]')?.click();
  if (act === 'band-controls') { $('#bandT')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const el = $('#bandNe'); const target = act === 'band-fill2' ? '2' : act === 'band-fill1' ? '1' : null;
  if (el && target) { el.value = target; el.dispatchEvent(new Event('input', { bubbles: true })); }
  $('#bandCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function goFT(act) {
  const view = document.getElementById('ftView');
  if (view?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="ft"]')?.click();
  if (act === 'ft-act1') { setActFT(1); $('#ftAct1Canvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (act === 'ft-wind') { setActFT(2); setFTF(1); $('#ftAct2Canvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (act === 'ft-small') { setActFT(3); setFTN(2); $('#ftCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  setLatticeMode('reciprocal');
  $('#ftCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 预测挑战抽屉：舞台右上按钮开合；「→ 去验证」先关抽屉再切模式，保证画布可见
const quizDrawer = $('#quizDrawer');
const quizToggle = $('#quizToggle');
let applyPredictWindow = () => {};
function setQuizDrawer(open) {
  quizDrawer?.classList.toggle('open', open);
  quizDrawer?.setAttribute('aria-hidden', String(!open));
  quizToggle?.setAttribute('aria-expanded', String(open));
  if (open) applyPredictWindow();
}
// 预测挑战浮窗：可拖动/缩放，几何记在本机
function initPredictWindow() {
  const d = $('#quizDrawer');
  if (!d) return;
  const head = d.querySelector('.quiz-drawer-head');
  if (!head) return;
  const KEY = 'physics-space-predict-window';
  const mobile = () => matchMedia('(max-width: 900px)').matches;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const save = (g) => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* 静默 */ } };
  const clamp = (g) => {
    const minW = 320, minH = 360, pad = 8, bottom = mobile() ? 60 : 8;
    g.w = Math.min(Math.max(minW, g.w), Math.max(minW, innerWidth - pad * 2));
    g.h = Math.min(Math.max(minH, g.h), Math.max(minH, innerHeight - bottom - 8));
    g.x = Math.min(Math.max(pad, g.x), Math.max(pad, innerWidth - g.w - pad));
    g.y = Math.min(Math.max(8, g.y), Math.max(8, innerHeight - g.h - bottom));
    return g;
  };
  const apply = (g) => {
    d.style.left = g.x + 'px'; d.style.top = g.y + 'px';
    d.style.width = g.w + 'px'; d.style.height = g.h + 'px';
    d.style.right = 'auto'; d.style.bottom = 'auto';
  };
  let geo = read();
  if (!geo) {
    const m = mobile();
    const w = m ? Math.min(innerWidth - 16, 420) : 400;
    const h = m ? Math.min(Math.round(innerHeight * 0.6), 560) : 600;
    geo = { x: innerWidth - w - 8, y: innerHeight - h - (m ? 60 : 12), w, h };
  }
  geo = clamp(geo);
  applyPredictWindow = () => { geo = clamp(geo); apply(geo); };
  apply(geo);
  if (!d.querySelector('.quiz-resize')) {
    const grip = document.createElement('div');
    grip.className = 'quiz-resize'; grip.setAttribute('aria-hidden', 'true');
    d.appendChild(grip);
    let start = null;
    grip.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, g: { ...geo } };
      try { grip.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
      e.preventDefault();
    });
    grip.addEventListener('pointermove', (e) => {
      if (!start) return;
      geo.w = start.g.w + e.clientX - start.x;
      geo.h = start.g.h + e.clientY - start.y;
      geo = clamp(geo); apply(geo);
    });
    const end = () => { if (!start) return; start = null; save(geo); };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  }
  let start = null;
  head.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    start = { x: e.clientX, y: e.clientY, g: { ...geo } };
    try { head.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
    e.preventDefault();
  });
  head.addEventListener('pointermove', (e) => {
    if (!start) return;
    geo.x = start.g.x + e.clientX - start.x;
    geo.y = start.g.y + e.clientY - start.y;
    geo = clamp(geo); apply(geo);
  });
  const end = () => { if (!start) return; start = null; save(geo); };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  window.addEventListener('resize', () => { geo = clamp(geo); apply(geo); });
}
initPredictWindow();
quizToggle?.addEventListener('click', () => setQuizDrawer(!quizDrawer?.classList.contains('open')));
$('#quizDrawerClose')?.addEventListener('click', () => setQuizDrawer(false));

// 判题反馈的「→ 去验证」动线：一键切换到对应视图并滚到画布；晶格页题卡在抽屉里，跳转前先收起
function goVerify(act) {
  setQuizDrawer(false);
  const view = document.getElementById('latticeView');
  if (view?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="lattice"]')?.click();
  setLatticeMode(act);
  $('#latticeCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 指数页「→ 去验证」：切页并滚到模型
function goExp(act) {
  const view = document.getElementById('exponentialView');
  if (view?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="exponential"]')?.click();
  $('#expCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 声子页「→ 去验证」：直接把模型拉到要验证的 k 位置
function goPhonon(act) {
  const view = document.getElementById('phononView');
  if (view?.classList.contains('hidden')) document.querySelector('.nav-item[data-view="phonon"]')?.click();
  if (act === 'phonon-kmax') setK(1);
  else if (act === 'phonon-k0') setK(0.02);
  $('#phononCanvas')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 指数页「提示」：基于当前参数读数的动态说理（本地规则，不装 AI）
$('#expHint')?.addEventListener('click', () => {
  const box = $('#expHintBox');
  if (!box) return;
  if (!box.hidden) { box.hidden = true; return; }
  const mag = Math.exp(-exp.rate * (exp.time / 2)), theta = exp.frequency * exp.time + exp.phase * 0.2;
  box.innerHTML = `此刻读数：|z| = <b>${mag.toFixed(2)}</b>，θ = <b>${theta.toFixed(2)}</b>。看半径——模长只由衰减 e<sup>−x/λ</sup> 决定，调 λ⁻¹ 滑块；看转圈——角速度就是 ω，调 ω 滑块。先预测，再拖动验证。`;
  box.hidden = false;
});

// 首页学习进度：概念掌握度聚合（随模块扩展自动纳入）
function renderOverviewProgress() {
  const mastery = getMastery();
  const find = (c) => mastery.find((m) => m.concept === c) || { solved: 0, total: 0 };
  const nodes = [
    { id: 'pathStatusLattice', concepts: ['倒格子对偶', '配位数', '堆叠层序', '正倒空间联动', '布里渊区'] },
    { id: 'pathStatusExp', concepts: ['指数衰减', '复指数旋转'] },
    { id: 'pathStatusPhonon', concepts: ['色散关系', '群速度', '长波极限'] },
    { id: 'pathStatusFormula', concepts: ['傅里叶合成'] },
    { id: 'pathStatusBand', concepts: ['能带宽度', '填充与导电'] },
    { id: 'pathStatusFT', concepts: ['傅里叶变换'] },
    { id: 'pathStatusDiff', concepts: ['布拉格衍射', '结构因子与消光'] },
    { id: 'pathStatusSystems', concepts: ['晶系与布拉维', '对称操作'] },
    { id: 'pathStatusBond', concepts: ['结合能', '势能与作用力', '离子晶体结构', '马德隆常数', '离子晶体结合能', '共价结合', '金属结合', '范德瓦耳斯结合', '负电性'] },
    { id: 'pathStatusLatt', concepts: ['两种波长', '周期边界', '滤波器', '双原子链', '3n 支', '简谐近似', '声子', '长声学波', '三维布里渊区', '布里渊区体积', '长光学波', '实验测定'] },
    { id: 'pathStatusThermal', concepts: ['声子统计', '模式密度', '热容', '倒逆过程', '热传导', '热膨胀'] },
    { id: 'pathStatusBloch', concepts: ['三大近似', '布洛赫定理', '布洛赫判定', '近自由电子近似', '紧束缚近似', '两种近似的异同', '能态密度与费米面', '满带不导电', '能带的叫法'] },
    { id: 'pathStatusSemi', concepts: ['能带结构与导电性', '本征光吸收', '直接与间接带隙', '复合发光', '有效质量', '施主与受主'] }
  ].map((n) => {
    const st = n.concepts.reduce((a, c) => a + find(c).solved, 0);
    const tt = n.concepts.reduce((a, c) => a + find(c).total, 0);
    return { ...n, st, tt, done: tt > 0 && st >= tt };
  });
  const firstOpen = nodes.find((n) => !n.done);
  nodes.forEach((n, i) => {
    const el = document.getElementById(n.id);
    if (!el) return;
    el.classList.toggle('planned', !n.done);
    el.textContent = n.done ? '已完成 ✓'
      : n.st > 0 ? `学习中 ${n.st}/${n.tt}`
      : (nodes.findIndex((m) => !m.done) === i ? '正在学习' : '推荐下一步');
  });
  const note = $('#progressNote');
  if (note) {
    const solved = nodes.reduce((a, n) => a + Math.min(n.st, n.tt), 0);
    const total = nodes.reduce((a, n) => a + n.tt, 0);
    note.textContent = `概念掌握 ${solved} / ${total}`;
  }
  const notesEntry = document.getElementById('notesEntryStat'); // 首页「对照笔记学习」入口卡上的进度
  if (notesEntry) notesEntry.textContent = notesProgressText();
}
renderOverviewProgress();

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
  renderWrongBook();
  const log = getHistory();
  $('#historyHost').innerHTML = log.length
    ? log.slice(0, 12).map((it) => `<div class="history-row"><span class="history-mark ${it.correct ? 'ok' : 'bad'}">${it.correct ? '✓' : '✗'}</span><span>${esc(it.concept)}</span><span style="flex:1"></span><span>${esc(String(it.at).slice(5, 16)).replace('T', ' ')}</span></div>`).join('')
    : '<p style="color:var(--text-3);font-size:11px;margin:0">还没有答题记录。晶格、指数、傅里叶、衍射、声子、能带、公式实验台各页都有「预测挑战」——去任何一页做第一道预测。</p>';
}
// 错题本：最近一次答错的题，答对一次就移出
const wrongState = { list: [], idx: 0, filter: '' };
function renderWrongBook() {
  const host = $('#wrongHost'); if (!host) return;
  const wrong = getWrongQuestions();
  const counts = new Map();
  wrong.forEach(({ q }) => counts.set(q.concept, (counts.get(q.concept) || 0) + 1));
  if (wrongState.filter && !counts.has(wrongState.filter)) wrongState.filter = '';
  const shown = wrongState.filter ? wrong.filter(({ q }) => q.concept === wrongState.filter) : wrong;
  $('#wrongCount').textContent = wrong.length ? `${wrong.length} 道待复习 · ${counts.size} 个概念` : '没有错题';
  $('#wrongStart').disabled = !wrong.length;
  const chips = wrong.length && counts.size > 1
    ? `<div class="wrong-chips"><button class="wrong-chip${wrongState.filter ? '' : ' active'}" data-wrong-filter="">全部 ${wrong.length}</button>${[...counts].map(([c, n]) => `<button class="wrong-chip${wrongState.filter === c ? ' active' : ''}" data-wrong-filter="${esc(c)}">${esc(c)} ${n}</button>`).join('')}</div>`
    : '';
  host.innerHTML = chips + (shown.length
    ? shown.slice(0, 8).map(({ q }) => `<div class="wrong-row">
        <div class="wrong-body"><b>${esc(q.concept)}</b><span>${esc(q.prompt)}</span></div>
        <div class="wrong-actions"><button class="stage-action" data-wrong-review="${esc(q.qid)}">重做</button>${q.go ? `<button class="stage-action" data-wrong-go="${esc(q.go.act)}">去验证</button>` : ''}</div>
      </div>`).join('') + (shown.length > 8 ? `<p class="control-help" style="margin:10px 0 0">还有 ${shown.length - 8} 道，开始重练会依次出现。</p>` : '')
    : `<p class="control-help" style="margin:0">${wrong.length ? '这个分类下没有错题了。' : '答错的题会自动收进这里；答对一次就移出。'}</p>`);
}
function closeWrongReview() {
  const modal = $('#wrongModal'); if (modal) modal.hidden = true;
  $('#wrongQuizHost')?.replaceChildren();
  renderWrongBook();
}
function renderWrongQuestion() {
  const { list, idx } = wrongState;
  if (idx >= list.length) { closeWrongReview(); return; }
  const item = list[idx];
  $('#wrongProgress').textContent = `第 ${idx + 1} / ${list.length} 道 · ${item.q.concept}`;
  $('#wrongNext').hidden = true;
  const holder = document.createElement('div');
  $('#wrongQuizHost').replaceChildren(holder);
  renderQuiz(holder, [item.q], $('#wrongState'), (act) => { closeWrongReview(); routeGo(act); }, (qid, ok) => {
    if (!ok) return;
    $('#wrongNext').hidden = false;
    renderRecordPage();
  });
}
function openWrongReview(qid) {
  const all = getWrongQuestions().filter((x) => !wrongState.filter || x.q.concept === wrongState.filter);
  if (!all.length) return;
  const start = Math.max(0, all.findIndex((x) => x.q.qid === qid));
  wrongState.list = all; wrongState.idx = start;
  $('#wrongModal').hidden = false;
  renderWrongQuestion();
}
$('#wrongStart')?.addEventListener('click', () => openWrongReview(null));
$('#wrongHost')?.addEventListener('click', (e) => {
  const f = e.target.closest('[data-wrong-filter]');
  if (f) { wrongState.filter = f.dataset.wrongFilter; renderWrongBook(); return; }
  const r = e.target.closest('[data-wrong-review]');
  if (r) { openWrongReview(r.dataset.wrongReview); return; }
  const g = e.target.closest('[data-wrong-go]');
  if (g) routeGo(g.dataset.wrongGo);
});
$('#wrongClose')?.addEventListener('click', closeWrongReview);
$('#wrongNext')?.addEventListener('click', () => { wrongState.idx += 1; renderWrongQuestion(); });
$('#wrongSkip')?.addEventListener('click', () => { wrongState.idx += 1; renderWrongQuestion(); });
$('#wrongModal')?.addEventListener('click', (e) => { if (e.target.id === 'wrongModal') closeWrongReview(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#wrongModal') && !$('#wrongModal').hidden) closeWrongReview(); });

// 清空记录：点一次先变成「再点一次清空」，4 秒内再点才真清
let clearArmed = false, clearTimer = 0;
$('#clearQuizRecords')?.addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (!clearArmed) {
    clearArmed = true; btn.textContent = '再点一次清空';
    clearTimer = setTimeout(() => { clearArmed = false; btn.textContent = '清空记录'; }, 4000);
    return;
  }
  clearTimeout(clearTimer); clearArmed = false; btn.textContent = '清空记录';
  clearQuizRecords(); renderRecordPage(); showToast('学习记录已清空');
});
// 导出备份：答题记录 + 笔记「已动手」
$('#exportRecords')?.addEventListener('click', () => {
  const data = {
    app: '物理空间实验室', exportedAt: new Date().toISOString(),
    quiz: JSON.parse(serializeProgress()),
    notesTouched: (() => { try { return JSON.parse(localStorage.getItem('physics-space-notes-v1') || '{}'); } catch { return {}; } })()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `physics-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); URL.revokeObjectURL(a.href);
  showToast('已导出学习记录备份');
});
$('#importRecords')?.addEventListener('click', () => $('#importFile')?.click());
$('#importFile')?.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const quiz = typeof data?.quiz === 'string' ? JSON.parse(data.quiz) : data?.quiz;
    if (!quiz || typeof quiz !== 'object' || !quiz.latest) throw new Error('文件里没有答题记录');
    mergeRemoteProgress(JSON.stringify({ quiz: JSON.stringify(quiz) }));
    const notes = typeof data?.notesTouched === 'string' ? JSON.parse(data.notesTouched) : data?.notesTouched;
    if (notes && typeof notes === 'object') mergeRemoteTouched(JSON.stringify(notes));
    renderRecordPage();
    renderOverviewProgress();
    renderNotesMap();
    showToast('备份已导入：答题记录与笔记动手记录已合并');
  } catch (err) {
    showToast('导入失败：' + (err && err.message ? err.message : '文件格式不对'), true);
  } finally {
    e.target.value = '';
  }
});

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
  const expActive = !document.getElementById('exponentialView')?.classList.contains('hidden') && !document.hidden;
  if (exp.playing && expActive) { exp.time += .02; if (exp.time > 6.28) exp.time = 0; $('#expTime').value = exp.time.toFixed(2); exp.phase += .02; requestAnimationFrame(drawExp); }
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
resizeCanvas(exp.canvas, 900, 520); drawExp();
function bindExpControls() {
  $('#expRate').addEventListener('input', (event) => { exp.rate = Number(event.target.value); drawExp(); });
  $('#expFrequency').addEventListener('input', (event) => { exp.frequency = Number(event.target.value); drawExp(); });
  $('#expTime').addEventListener('input', (event) => { exp.time = Number(event.target.value); drawExp(); });
  $('#resetExponential').addEventListener('click', () => { exp.rate = .6; exp.frequency = 1; exp.time = 2; $('#expRate').value = .6; $('#expFrequency').value = 1; $('#expTime').value = 2; drawExp(); showToast('指数模型已重置'); });
  $('#playExp').addEventListener('click', (event) => { exp.playing = !exp.playing; event.currentTarget.textContent = exp.playing ? 'Ⅱ 暂停' : '▶ 动画'; if (exp.playing) drawExp(); });
}
bindExpControls();

// ---------- 今日挑战：按掌握度从题库自适应出题（答错的优先，每天轮换） ----------
const DAILY_KEY = 'physics-space-daily';
function routeGo(act) {
  const a = String(act);
  if (a.startsWith('phonon')) return goPhonon(a);
  if (a.startsWith('diff')) return goDiff(a);
  if (a.startsWith('ft-')) return goFT(a);
  if (a.startsWith('formula')) return goFormula(a);
  if (a.startsWith('band')) return goBand(a);
  if (a.startsWith('exp-')) return goExp(a);
  if (a.startsWith('cell')) return goCell(a);
  if (a.startsWith('miller')) return goMiller(a);
  if (a.startsWith('bond')) return goBond(a);
  if (a.startsWith('latt-')) return goLatt(a);
  if (a.startsWith('thermal-')) return goThermal(a);
  if (a.startsWith('bloch-')) return goBloch(a);
  if (a.startsWith('semi-')) return goSemi(a);
  if (a.startsWith('systems-sym')) return goSym(act);
  return goVerify(a); // 晶格页四视图（compare/neighbors/reciprocal/stacking）
}
// 笔记对照页：登记表、动手状态与「测一测」面板（依赖上面的 views / goTo / routeGo）
initNotesMap({ views, goTo, routeGo });
initExam({ goTo, routeGo, showToast });

// ---------- 学习指南：5 分钟导览、章节路线、错题复习、页面地图 ----------
const VISIT_KEY = 'physics-space-visited';
const TOUR_KEY = 'physics-space-tour-v1';
const GUIDE_TOUR = [
  ['lattice', '晶格与倒格子', '拖动旋转，切换 SC / BCC / FCC，看三种立方结构', '拖动旋转一次，或者切换一种结构'],
  ['cell', '原胞手术台', '换基矢，数一数原胞里到底有几个格点', '换一次基矢，看格点数怎么变'],
  ['miller', '晶向与晶面', '拖截距，读出密勒指数', '拖一次截距滑块，读出一个密勒指数'],
  ['ft', '倒格子与傅里叶', '三幕看完：波 → 缠绕 → 倒格子', '点「下一幕」，把三幕看完'],
  ['notes', '笔记对照', '对照你的笔记，看现在学到哪一章', '找到你正在学的那一章，点一个「去动手」'],
  ['record', '学习记录', '答几道题，看掌握度和错题本', '答一道题，看看掌握度和错题本']
];
const PAGE_MAP = [
  ['overview', '首页总览', '路线入口和今日挑战'],
  ['lattice', '晶格与倒格子', '8 种结构、5 个视图'],
  ['cell', '原胞手术台', '换基矢、逐壳切 WS 原胞'],
  ['miller', '晶向与晶面', '晶向、密勒指数、面密度'],
  ['ft', '倒格子与傅里叶', '三幕看懂倒格子'],
  ['diff', '衍射与布拉格', '衍射峰、结构因子与消光'],
  ['systems', '晶系与布拉维', '7 晶系、14 种布拉维、对称操作'],
  ['bond', '固体的结合', '势能井、马德隆常数、负电性'],
  ['cifviewer', 'CIF 查看器', '上传自己的晶体结构'],
  ['exponential', '指数与复指数', '衰减与复平面旋转'],
  ['phonon', '声子与色散', '色散曲线、群速度'],
  ['latt', '晶格振动', '两种波长、双原子链、滤波器'],
  ['thermal', '声子与热学性质', '声子统计、热容、热传导'],
  ['band', '能带入门', '一维紧束缚与电子填充'],
  ['bloch', '能带理论', '布洛赫定理、近自由电子、紧束缚'],
  ['semi', '半导体', '光吸收、带隙、LED、掺杂'],
  ['formula', '公式实验台', '用傅里叶合成方波'],
  ['exam', '期末模拟', '2023–2024 真题，100 分 / 120 分钟'],
  ['notes', '笔记对照', '60 个知识点与课程进度'],
  ['record', '学习记录', '掌握度、错题本、备份']
];
function loadVisits() {
  try { return JSON.parse(localStorage.getItem(VISIT_KEY) || '{}') || {}; } catch { return {}; }
}
function markVisited(viewName) {
  if (!views[viewName]) return;
  const m = loadVisits();
  if (m[viewName]) return;
  m[viewName] = Date.now();
  try { localStorage.setItem(VISIT_KEY, JSON.stringify(m)); } catch { /* 隐私模式静默 */ }
}
function loadTour() {
  let t = null;
  try { t = JSON.parse(localStorage.getItem(TOUR_KEY) || 'null'); } catch { t = null; }
  const done = Array.isArray(t && t.done) ? t.done.map(Boolean) : [];
  while (done.length < GUIDE_TOUR.length) done.push(false);
  return { active: !!(t && t.active), step: Math.min(Math.max(0, Number(t && t.step) || 0), GUIDE_TOUR.length - 1), done };
}
function saveTour(t) { try { localStorage.setItem(TOUR_KEY, JSON.stringify(t)); } catch { /* 静默 */ } }
function renderTourCard() {
  const card = $('#tourCard');
  if (!card) return;
  const t = loadTour();
  if (!t.active || currentView === 'guide') { card.hidden = true; $('#newbieBar')?.classList.remove('tour-hidden'); return; }
  const step = GUIDE_TOUR[t.step];
  $('#newbieBar')?.classList.add('tour-hidden');
  card.hidden = false;
  $('#tourStepLabel').textContent = `${t.step + 1} / ${GUIDE_TOUR.length}`;
  if (currentView !== step[0]) {
    $('#tourTaskText').textContent = `下一站：${step[1]}。你现在在别的页面，点「回到这一站」。`;
    $('#tourNextStop').textContent = '回到这一站';
  } else {
    $('#tourTaskText').textContent = `${step[3]}${t.done[t.step] ? '（已完成，可以下一站）' : ''}`;
    $('#tourNextStop').textContent = t.step === GUIDE_TOUR.length - 1 ? '完成导览' : '下一站';
  }
}
function startTour() {
  const t = loadTour();
  t.active = true;
  const first = t.done.findIndex((d) => !d);
  t.step = first < 0 ? 0 : first;
  saveTour(t);
  goTo(GUIDE_TOUR[t.step][0]);
  renderTourCard();
}
function tourAdvance() {
  const t = loadTour();
  if (!t.active) return;
  const step = GUIDE_TOUR[t.step];
  if (currentView !== step[0]) { goTo(step[0]); return; }
  if (t.step >= GUIDE_TOUR.length - 1) {
    t.active = false; saveTour(t); renderTourCard();
    showToast('5 分钟导览走完了；接下来可以按「跟着课程」继续');
    goTo('record');
    return;
  }
  t.step += 1; saveTour(t);
  goTo(GUIDE_TOUR[t.step][0]);
  renderTourCard();
}
function markTourAction() {
  const t = loadTour();
  if (!t.active) return;
  const step = GUIDE_TOUR[t.step];
  if (!step || currentView !== step[0] || t.done[t.step]) return;
  t.done[t.step] = true;
  saveTour(t);
  renderTourCard();
  if (currentView === 'guide') renderGuidePage();
}
function renderGuidePage() {
  const t = loadTour();
  const done = t.done.filter(Boolean).length;
  $('#guideTourCount').textContent = `已完成 ${done} / ${GUIDE_TOUR.length}`;
  $('#guideTourSteps').innerHTML = GUIDE_TOUR.map(([v, title, hint], i) => `<li class="guide-step${t.done[i] ? ' done' : ''}" data-guide-index="${i}"><span class="guide-mark">${t.done[i] ? '✓' : i + 1}</span><div><b>${esc(title)}</b><span>${esc(hint)}</span></div></li>`).join('');
  $('#guideTourNext').textContent = t.active ? '继续导览' : done === 0 ? '开始 5 分钟导览' : done === GUIDE_TOUR.length ? '再走一遍' : '继续导览';
  // 章节路线：按笔记章节聚合，继续按钮直接跳到第一个没掌握的知识点的实验
  const chapters = [];
  for (const n of allNotes()) {
    let c = chapters.find((x) => x.id === n.chapter.id);
    if (!c) { c = { id: n.chapter.id, title: n.chapter.title, range: n.chapter.range, points: [] }; chapters.push(c); }
    c.points.push(n);
  }
  $('#guideChapters').innerHTML = chapters.map((c) => {
    const got = c.points.filter((p) => noteStatus(p) === 'done').length;
    const pct = Math.round((got / c.points.length) * 100);
    const first = c.points.find((p) => noteStatus(p) !== 'done' && p.demo);
    return `<div class="guide-chapter"><div class="guide-chapter-top"><b>${esc(c.title)}</b><span>${esc(c.range)} · ${got}/${c.points.length}</span></div><div class="mastery-bar"><i style="width:${pct}%"></i></div><button class="stage-action" data-guide-view="${first ? first.demo.view : 'notes'}" data-guide-act="${first ? esc(first.demo.act) : ''}">${got === c.points.length ? '已完成' : '继续'}</button></div>`;
  }).join('');
  const wrong = getWrongQuestions();
  $('#guideWrongText').textContent = wrong.length ? `有 ${wrong.length} 道错题待复习，已经按概念分好组。` : '还没有错题；答错的题会自动收进错题本。';
  $('#guideMapHost').innerHTML = PAGE_MAP.map(([v, t2, d]) => `<button class="guide-page" data-guide-view="${v}"><b>${esc(t2)}</b><span>${esc(d)}</span></button>`).join('');
}
$('#guideTourNext')?.addEventListener('click', () => {
  const t = loadTour();
  if (!t.active) startTour(); else goTo(GUIDE_TOUR[t.step][0]);
});
$('#guideTourReset')?.addEventListener('click', () => {
  saveTour({ active: false, step: 0, done: GUIDE_TOUR.map(() => false) });
  renderTourCard(); renderGuidePage();
});
$('#guideTourSteps')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-guide-index]'); if (!b) return;
  const t = loadTour(); t.active = true; t.step = Number(b.dataset.guideIndex); saveTour(t);
  goTo(GUIDE_TOUR[t.step][0]);
});
$('#tourNextStop')?.addEventListener('click', tourAdvance);
$('#tourExit')?.addEventListener('click', () => { const t = loadTour(); t.active = false; saveTour(t); renderTourCard(); });
// 真正的「动手」才算完成：拖画布、改控件、点模式页签、答题、笔记去动手
document.addEventListener('pointerup', (e) => { if (e.target.closest('canvas')) markTourAction(); });
document.addEventListener('change', (e) => { if (e.target.closest('.control-rail, .control-panel, .ft-stage, .stage-col, .mode-rail')) markTourAction(); });
document.addEventListener('input', (e) => { if (e.target.closest('.control-rail, .control-panel, .ft-stage, .stage-col, .mode-rail')) markTourAction(); });
document.addEventListener('click', (e) => {
  if (e.target.closest('.tour-card, #guideView, .nav-item, .topbar, .ai-drawer, .quiz-drawer, .sync-drawer, .help-overlay')) return;
  if (e.target.closest('.explore-tabs button, .stage-action, .ft-dot, .quiz-block button, [data-note-go], [data-wrong-review]')) markTourAction();
});
window.addEventListener('notes-touch', markTourAction);
window.addEventListener('quiz-answer', markTourAction);
$('#guideChapters')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-guide-view]'); if (!b) return;
  goTo(b.dataset.guideView);
  if (b.dataset.guideAct) setTimeout(() => routeGo(b.dataset.guideAct), 30);
});
$('#guideMapHost')?.addEventListener('click', (e) => { const b = e.target.closest('[data-guide-view]'); if (b) goTo(b.dataset.guideView); });
$('#guideWrongGo')?.addEventListener('click', () => goTo('record'));
function renderTodayChallenge() {
  const badge = $('#taskBadge'), host = $('#todayHost'), qEl = $('#taskQuestionText');
  if (!host) return;
  const { q, allMastered, sourceHint } = pickDailyQuestion();
  const today = new Date().toISOString().slice(0, 10);
  let daily = {};
  try { daily = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}'); } catch { daily = {}; }
  const doneToday = daily.date === today && !!daily.correct; // 今天答对过即完成，与具体哪题解耦
  if (badge) {
    badge.textContent = doneToday ? '今日已完成 ✓' : allMastered ? '复习模式' : '1 个待完成';
    badge.classList.toggle('done', doneToday || allMastered);
  }
  if (qEl) qEl.innerHTML = `${esc(q.prompt)}<br/><span style="font-size:10px;color:var(--text-4)">${doneToday ? '今日挑战已完成 ✓——这题是加餐，可做可不做。' : allMastered ? '全站概念已全部掌握，今天这题是复习。' : (sourceHint || '每日一题 · 随学习进度挑选')}</span>`;
  host.innerHTML = q.options.map((o, i) => `<button data-i="${i}">${esc(o.label)}</button>`).join('');
  host.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    const opt = q.options[Number(b.dataset.i)];
    addQuizRecord(q.qid, q.concept, opt.correct);
    renderOverviewProgress();
    [...host.querySelectorAll('button')].forEach((x) => { x.classList.remove('correct', 'incorrect'); if (opt.correct) x.disabled = true; });
    b.classList.add(opt.correct ? 'correct' : 'incorrect');
    const fb = $('#overviewFeedback');
    if (fb) {
      fb.classList.toggle('error', !opt.correct);
      fb.textContent = opt.explain;
      if (q.go) {
        const gb = document.createElement('button');
        gb.className = 'quiz-go';
        gb.textContent = '→ ' + q.go.label;
        gb.addEventListener('click', () => routeGo(q.go.act));
        fb.appendChild(gb);
      }
    }
    if (opt.correct) {
      localStorage.setItem(DAILY_KEY, JSON.stringify({ date: today, correct: true }));
      renderTodayChallenge(); // 徽章翻转为已完成，并选出下一题作为加餐
    }
  };
}
// AI 学伴上下文：把当前页面读数与薄弱概念喂给 AI（红线：AI 只讲解与出题，数值以页面模型为准）
function buildAIContext() {
  const pick = (id) => document.getElementById(id)?.textContent || '';
  const visible = (id) => !document.getElementById(id)?.classList.contains('hidden');
  const ctx = [];
  if (visible('latticeView')) ctx.push(`页面=晶格与倒格子；结构=${pick('factStructure')}；配位数=${pick('factCoordination')}；堆积因子=${pick('factPacking')}；接触=${pick('factContact')}；当前视图=${pick('latticeStageTitle')}；a=${pick('overlayA')}nm`);
  else if (visible('ftView')) ctx.push(`页面=倒格子与傅里叶（正空间 δ 串 ↔ 倒空间 |FT|）；N=${pick('ftNValue')}；a=${pick('ftAValue')}；峰间距=${pick('ftPeak')}；峰宽=${pick('ftWidth')}`);
  else if (visible('phononView')) ctx.push(`页面=声子与色散；ω_max=${pick('phWmax')}；当前ω=${pick('phOmega')}；群速度=${pick('phVg')}；k=${pick('phKValue')}`);
  else if (visible('bandView')) ctx.push(`页面=能带入门；带宽=${pick('bandWidthValue')}；E_F=${pick('bandEFValue')}；填充率=${pick('bandFillValue')}`);
  else if (visible('formulaView')) ctx.push(`页面=公式实验台（傅里叶合成）；最高谐波=${pick('fourierNValue')}`);
  else if (visible('bondView')) ctx.push(`页面=固体的结合；模式=${pick('bondStageTitle')}；读数=${pick('bondOverlay')}；势能井 r=${pick('wellR')}、rₘ=${pick('wellRm')}、抗张强度=${pick('wellTensile')}；马德隆精确值=${pick('madExact')}；结合能=${pick('enFacts')}；配位数=${pick('covFacts')}`);
  else if (visible('lattView')) ctx.push(`页面=晶格振动（笔记第三章 p17–33）；模式=${pick('lattStageTitle')}；读数=${pick('lattOverlay')}；${[...document.querySelectorAll('#lattView [data-latt-panel]')].find((p) => !p.classList.contains('hidden'))?.textContent || ''}`);
  else if (visible('thermalView')) ctx.push(`页面=声子与热学性质（笔记第三章 p22–23、28、30–33）；模式=${pick('thStageTitle')}；读数=${pick('thOverlay')}；${[...document.querySelectorAll('#thermalView [data-th-panel]')].find((p) => !p.classList.contains('hidden'))?.textContent || ''}`);
  else if (visible('blochView')) ctx.push(`页面=能带理论（笔记第四章 p34–41）；模式=${pick('blStageTitle')}；读数=${pick('blOverlay')}；${[...document.querySelectorAll('#blochView [data-bl-panel]')].find((p) => !p.classList.contains('hidden'))?.textContent || ''}`);
  else if (visible('semiView')) ctx.push(`页面=半导体（笔记第五章 p42–46）；模式=${pick('smStageTitle')}；读数=${pick('smOverlay')}；${[...document.querySelectorAll('#semiView [data-sm-panel]')].find((p) => !p.classList.contains('hidden'))?.textContent || ''}`);
  else if (visible('systemsView')) ctx.push(`页面=晶系与布拉维（七大晶系/14 种布拉维格子速查表 + 立方体对称操作收集）；${pick('symOverlay')}；当前判定=${pick('symVerdict')}`);
  else if (visible('diffView')) ctx.push(`页面=衍射与布拉格；λ=${pick('dgLambdaValue')}；a=${pick('dgAValue')}；当前2θ=${pick('dgThetaValue')}；结构=${document.getElementById('dgStruct')?.value || 'nacl'}`);
  else if (visible('cellView')) ctx.push(`页面=原胞手术台；盒子判定=${pick('cellVerdict')}；WS 形状=${pick('ws3Shape')}；三维格子=${document.getElementById('ws3Bravais')?.value || 'bcc'}`);
  else if (visible('millerView')) ctx.push(`页面=晶向与晶面；当前指数=${pick('millerOverlay')}；晶向=${pick('dirIndex')}；晶面=${pick('planeResult')}`);
  else if (visible('guideView')) ctx.push(`页面=学习指南；入门进度=${pick('guideTourCount')}；薄弱概念见下`);
  else if (visible('examView')) ctx.push(`页面=期末模拟（2023–2024 固体物理期末卷）；计时=${pick('examTimer')}；状态=${pick('examStatus')}`);
  else if (visible('notesView')) ctx.push(`页面=笔记对照（48 页笔记的 60 个知识点登记表）；${notesProgressText()}`);
  else ctx.push('页面=首页总览');
  const weak = getMastery().filter((m) => m.total > 0 && m.solved < m.total).map((m) => `${m.concept}(${m.solved}/${m.total})`);
  if (weak.length) ctx.push('薄弱概念：' + weak.join('、'));
  return ctx.join('；');
}
// AI 加练：针对薄弱概念出一题（AI 出题，判题与记录仍在本地）
$('#aiExtraBtn')?.addEventListener('click', async () => {
  const btn = $('#aiExtraBtn');
  if (!aiConfigured()) { openAIPanel(); return; }
  btn.disabled = true; btn.textContent = '✦ AI 出题中…';
  try {
    const mastery = getMastery();
    const weak = mastery.filter((m) => m.total > 0 && m.solved < m.total).map((m) => m.concept);
    const { q } = await aiGenerateQuestion(weak.length ? weak : mastery.map((m) => m.concept));
    renderAdaptedQuestion($('#aiQuizHost'), q, goVerify);
    btn.textContent = '✦ 再来一题';
  } catch (e) {
    btn.disabled = false; btn.textContent = '✦ 让 AI 针对薄弱概念出一题';
    showToast(e.message, true);
  }
});
function refreshAIExtraBtn() { const b = $('#aiExtraBtn'); if (b) b.hidden = !aiConfigured(); }
refreshAIExtraBtn();
window.addEventListener('ai-config-changed', refreshAIExtraBtn);
renderTodayChallenge();

window.addEventListener('resize', () => { resizeCanvas(exp.canvas, 900, 520); drawExp(); });

// 桌面端题目窗口：把页面下方的题库收进可拖动/缩放的浮窗，画布和题目能同时看
const QUIZ_WIN_KEY = 'physics-space-quiz-window';
function initQuizWindows() {
  const panels = $$('.quiz-panel');
  if (!panels.length) return;
  const mq = matchMedia('(min-width: 901px)');
  const readGeo = () => { try { return JSON.parse(localStorage.getItem(QUIZ_WIN_KEY) || 'null'); } catch { return null; } };
  const saveGeo = (g) => { try { localStorage.setItem(QUIZ_WIN_KEY, JSON.stringify(g)); } catch { /* 静默 */ } };
  let geo = readGeo() || { x: innerWidth - 438, y: innerHeight - 618, w: 420, h: 600 };
  const clamp = (g) => {
    const minW = 320, minH = 360, pad = 8;
    g.w = Math.min(Math.max(minW, g.w), Math.max(minW, innerWidth - pad * 2));
    g.h = Math.min(Math.max(minH, g.h), Math.max(minH, innerHeight - pad * 2));
    g.x = Math.min(Math.max(pad, g.x), Math.max(pad, innerWidth - g.w - pad));
    g.y = Math.min(Math.max(pad, g.y), Math.max(pad, innerHeight - g.h - pad));
    return g;
  };
  const apply = (panel) => {
    panel.style.left = geo.x + 'px'; panel.style.top = geo.y + 'px';
    panel.style.width = geo.w + 'px'; panel.style.height = geo.h + 'px';
    panel.style.right = 'auto'; panel.style.bottom = 'auto';
  };
  geo = clamp(geo);
  closeQuizWindows = () => {
    $$('.quiz-panel.quiz-window').forEach((p) => {
      p.classList.remove('quiz-window');
      p.style.left = p.style.top = p.style.width = p.style.height = '';
      const b = p.closest('.page-section')?.querySelector('.quiz-window-btn');
      if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = '题目'; }
    });
  };
  const open = (panel, btn) => {
    closeQuizWindows();
    panel.classList.add('quiz-window');
    apply(panel);
    btn.setAttribute('aria-pressed', 'true');
    btn.textContent = '题目已开';
  };
  panels.forEach((panel) => {
    const section = panel.closest('.page-section');
    if (!section) return;
    const actions = section.querySelector('.stage-top .stage-actions') || section.querySelector('.stage-actions');
    if (!actions) return;
    const top = panel.querySelector('.challenge-top');
    if (top && !top.querySelector('.quiz-window-title')) {
      const title = document.createElement('b');
      title.className = 'quiz-window-title'; title.textContent = '题目';
      top.prepend(title);
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'quiz-window-close'; close.textContent = '✕';
      close.setAttribute('aria-label', '关闭题目窗口');
      close.addEventListener('click', () => closeQuizWindows());
      top.appendChild(close);
    }
    if (!panel.querySelector('.quiz-resize')) {
      const grip = document.createElement('div');
      grip.className = 'quiz-resize'; grip.setAttribute('aria-hidden', 'true');
      panel.appendChild(grip);
      let start = null;
      grip.addEventListener('pointerdown', (e) => {
        start = { x: e.clientX, y: e.clientY, g: { ...geo } };
        try { grip.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
        e.preventDefault();
      });
      grip.addEventListener('pointermove', (e) => {
        if (!start) return;
        geo.w = start.g.w + e.clientX - start.x;
        geo.h = start.g.h + e.clientY - start.y;
        geo = clamp(geo); apply(panel);
      });
      const end = () => { if (!start) return; start = null; saveGeo(geo); };
      grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    }
    if (top && !top.dataset.dragBound) {
      top.dataset.dragBound = '1';
      let start = null;
      top.addEventListener('pointerdown', (e) => {
        if (!panel.classList.contains('quiz-window') || e.target.closest('button')) return;
        start = { x: e.clientX, y: e.clientY, g: { ...geo } };
        try { top.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
        e.preventDefault();
      });
      top.addEventListener('pointermove', (e) => {
        if (!start) return;
        geo.x = start.g.x + e.clientX - start.x;
        geo.y = start.g.y + e.clientY - start.y;
        geo = clamp(geo); apply(panel);
      });
      const end = () => { if (!start) return; start = null; saveGeo(geo); };
      top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
    }
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'stage-action quiz-window-btn'; btn.textContent = '题目';
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      if (panel.classList.contains('quiz-window')) closeQuizWindows(); else open(panel, btn);
    });
    actions.appendChild(btn);
  });
  mq.addEventListener('change', (e) => { if (!e.matches) closeQuizWindows(); });
  window.addEventListener('resize', () => {
    const p = $('.quiz-panel.quiz-window');
    if (p) { geo = clamp(geo); apply(p); }
  });
}
initQuizWindows();

// 手机端操作界面（≤900px）：抽屉式导航 + 参数面板默认折叠。桌面端这些按钮由 CSS 隐藏。
function initMobileUI() {
  const mq = matchMedia('(max-width: 900px)');
  const sidebar = $('#appSidebar'), menu = $('#mobileMenu'), backdrop = $('#navBackdrop'), close = $('#navClose');
  const setOpen = (open) => {
    document.body.classList.toggle('nav-open', open);
    menu?.setAttribute('aria-expanded', String(open));
    if (backdrop) backdrop.hidden = !open;
    if (sidebar) sidebar.inert = mq.matches && !open;
    if (open) setTimeout(() => sidebar?.querySelector('.nav-item.active')?.focus(), 60);
    else if (mq.matches) menu?.focus();
  };
  menu?.addEventListener('click', () => setOpen(!document.body.classList.contains('nav-open')));
  backdrop?.addEventListener('click', () => setOpen(false));
  close?.addEventListener('click', () => setOpen(false));
  $$('.nav-item[data-view]').forEach((b) => b.addEventListener('click', () => { if (mq.matches) setOpen(false); }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setOpen(false); });
  mq.addEventListener('change', () => {
    setOpen(false);
    const v = views[currentView];
    if (v) $('#breadcrumbCurrent').textContent = viewLabel(v);
  });
  // 软键盘：CSS 用 --kb 把浮窗和抽屉抬到键盘上方（安卓/iOS 都会触发 visualViewport）
  const vv = window.visualViewport;
  if (vv) {
    const syncKeyboard = () => {
      const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty('--kb', kb + 'px');
    };
    vv.addEventListener('resize', syncKeyboard);
    vv.addEventListener('scroll', syncKeyboard);
    syncKeyboard();
  }
  setOpen(false);
  // 画布全屏：手机上横过来看，画布接近 1:1
  $$('.canvas-wrap').forEach((w) => {
    if (w.querySelector(':scope > .canvas-expand')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'canvas-expand';
    btn.setAttribute('aria-label', '全屏看画布'); btn.textContent = '⤢';
    btn.addEventListener('click', async () => {
      const open = !w.classList.contains('canvas-full');
      w.classList.toggle('canvas-full', open);
      document.body.classList.toggle('canvas-full-open', open);
      btn.textContent = open ? '✕' : '⤢';
      btn.setAttribute('aria-label', open ? '退出全屏' : '全屏看画布');
      if (open) {
        // 真全屏后安卓才能锁横屏：画布从 362 宽变成 765 宽，字和线都大一倍
        try { await w.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* iOS 不支持时退回 CSS 全屏 */ }
        try { await screen.orientation?.lock?.('landscape'); } catch { /* 桌面/ iOS 静默失败 */ }
      } else {
        try { await document.exitFullscreen?.(); } catch { /* 本来就不在全屏 */ }
        try { screen.orientation?.unlock?.(); } catch { /* 静默 */ }
      }
    });
    w.appendChild(btn);
    // 傅里叶三幕页没有底部抽屉，也给它一个横屏入口（每幕一个，只显示当前幕）
    if (w.closest('#ftView') && !w.parentElement.querySelector(':scope > .canvas-rotate-tip')) {
      const tip = document.createElement('button');
      tip.type = 'button'; tip.className = 'canvas-rotate-tip';
      tip.textContent = '↻ 横屏看大图（画布大一倍）';
      tip.addEventListener('click', () => btn.click());
      w.after(tip);
    }
  });
  const closeCanvasFull = () => {
    $$('.canvas-wrap.canvas-full').forEach((w) => {
      w.classList.remove('canvas-full'); const b = w.querySelector('.canvas-expand'); if (b) { b.textContent = '⤢'; b.setAttribute('aria-label', '全屏看画布'); }
    });
    document.body.classList.remove('canvas-full-open');
    try { screen.orientation?.unlock?.(); } catch { /* 静默 */ }
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCanvasFull(); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) closeCanvasFull(); });
  exitCanvasFull = closeCanvasFull;

  // 控制面板：手机上默认折叠，只留标题和「参数与操作」
  $$('.control-rail, .control-panel').forEach((p) => {
    if (p.querySelector(':scope > .mobile-control-toggle')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'stage-action mobile-control-toggle';
    btn.textContent = '参数与操作'; btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', () => {
      const open = p.classList.toggle('controls-open');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? '收起参数' : '参数与操作';
    });
    const head = p.querySelector(':scope > .panel-head');
    if (head) head.after(btn); else p.prepend(btn);
  });
}
initMobileUI();

// 手机端实验模式（≤900px）：画布占主屏，参数 / 读数 / 题目收进底部抽屉
function initMobileLab() {
  const mq = matchMedia('(max-width: 900px)');
  const sections = $$('.page-section').filter((s) => s.querySelector('canvas') && s.querySelector('.control-rail, .control-panel'));
  const closeAll = () => {
    sections.forEach((s) => { s.classList.remove('sheet-params', 'sheet-readout', 'sheet-quiz', 'sheet-open'); s.querySelectorAll('.mobile-labbar button').forEach((b) => b.setAttribute('aria-pressed', 'false')); });
    document.body.classList.remove('lab-sheet-open');
  };
  sections.forEach((s) => {
    s.classList.add('mobile-lab');
    const params = s.querySelector('.control-rail, .control-panel');
    const readout = s.querySelector('.mode-rail, .insight-panel');
    const quiz = s.querySelector('.quiz-panel');
    const backdrop = document.createElement('div');
    backdrop.className = 'lab-sheet-backdrop';
    backdrop.addEventListener('click', closeAll);
    s.appendChild(backdrop);
    const bar = document.createElement('div');
    bar.className = 'mobile-labbar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '实验操作');
    const items = [['params', '参数', !!params], ['readout', '读数', !!readout], ['quiz', '题目', !!quiz]];
    items.filter(([, , on]) => on).forEach(([kind, label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.sheet = kind; b.textContent = label; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        const open = s.classList.contains('sheet-' + kind);
        closeAll();
        if (open) return;
        s.classList.add('sheet-' + kind, 'sheet-open');
        document.body.classList.add('lab-sheet-open');
        b.setAttribute('aria-pressed', 'true');
        if (kind === 'params' && params) params.classList.add('controls-open');
        const panel = kind === 'params' ? params : kind === 'readout' ? readout : quiz;
        if (panel) { panel.setAttribute('tabindex', '-1'); panel.focus({ preventScroll: true }); }
      });
      bar.appendChild(b);
    });
    // 抽屉顶部的小横条：向下滑或点一下都能收起
    const bindGrab = (panel) => {
      if (!panel || panel.querySelector(':scope > .sheet-grab')) return;
      const g = document.createElement('div');
      g.className = 'sheet-grab'; g.setAttribute('aria-hidden', 'true');
      panel.prepend(g);
      let startY = null;
      g.addEventListener('pointerdown', (e) => { startY = e.clientY; try { g.setPointerCapture(e.pointerId); } catch { /* 合成事件没有活动指针 */ } });
      g.addEventListener('pointermove', (e) => { if (startY == null) return; if (e.clientY - startY > 54) { startY = null; closeAll(); } });
      const end = () => { startY = null; };
      g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
      g.addEventListener('click', closeAll);
    };
    [params, readout, quiz].forEach(bindGrab);
    // 竖屏时画布里的字会被缩得很小：给一个一键横屏全屏的入口
    const firstWrap = s.querySelector('.canvas-wrap');
    if (firstWrap && !s.querySelector('.canvas-rotate-tip')) {
      const tip = document.createElement('button');
      tip.type = 'button'; tip.className = 'canvas-rotate-tip';
      tip.textContent = '↻ 横屏看大图（画布大一倍）';
      tip.addEventListener('click', () => s.querySelector('.canvas-expand')?.click());
      firstWrap.after(tip);
    }
    const full = s.querySelector('.canvas-expand');
    if (full) {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.sheet = 'full'; b.textContent = '全屏'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { closeAll(); full.click(); });
      bar.appendChild(b);
    }
    s.appendChild(bar);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeAll();
  });
  $$('.nav-item[data-view]').forEach((b) => b.addEventListener('click', closeAll));
  window.addEventListener('hashchange', closeAll);
  mq.addEventListener('change', closeAll);
}
initMobileLab();


// 启动按 hash 恢复页面（B6）：#/diff 等直接落到对应页，刷新不再弹回首页
const bootView = decodeURIComponent(location.hash.slice(1));
if (bootView && views[bootView]) goTo(bootView);
