// lab-kit.js —— 训练场页面的骨架：模式切换、面板显隐、按需重绘、只在页面可见时跑动画。
// 能带理论、半导体两页共用；各页只写每个模式的画法和控件。
import { resizeCanvas } from './canvas-util.js?v=0.29.0';
import { W, H } from './plot-util.js?v=0.29.0';
import { labTouch } from './notes-map.js?v=0.29.0';

// section：页面的 <section>；attr：data-xxx-mode / -panel / -ctrl 的 xxx；canvasId：画布 id
// modes：{ 模式名: 画图函数 }；titles：{ 模式名: [标题, 说明] }；notesOf(模式) → 这个模式对应的知识点
// overlayText(模式) → 画布左上角的读数；updatePanels(模式) → 刷新右侧读数面板；animate(模式) → 是否一直动
export function createLab({ section, attr, canvasId, modes, titles, notesOf, overlayText, updatePanels, animate = () => false, onReset }) {
  const S = { mode: Object.keys(modes)[0], ctx: null, active: false, paused: false, t: 0 };
  const q = (s) => section.querySelector(s), qa = (s) => [...section.querySelectorAll(s)], id = (s) => attr.replace(/^data-/, '') + s;   // 控件 id 的前缀：data-bl → bl
  const draw = () => { if (S.ctx) modes[S.mode](S.ctx); };
  let frameQueued = false;
  // 改了参数不立刻画，等下一帧一起画
  const requestDraw = () => { if (frameQueued) return; frameQueued = true; requestAnimationFrame(() => { frameQueued = false; draw(); }); };
  function updateModeUI() {
    const m = S.mode;
    qa(`[${attr}-mode]`).forEach((b) => { b.classList.toggle('active', b.getAttribute(attr + '-mode') === m); b.setAttribute('aria-pressed', String(b.getAttribute(attr + '-mode') === m)); });
    qa(`[${attr}-panel]`).forEach((p) => p.classList.toggle('hidden', p.getAttribute(attr + '-panel') !== m));
    qa(`[${attr}-ctrl]`).forEach((c) => c.classList.toggle('hidden', !c.getAttribute(attr + '-ctrl').split(' ').includes(m)));
    q(`#${id('StageTitle')}`).textContent = titles[m][0];
    q(`#${id('Note')}`).textContent = titles[m][1];
    q(`#${id('Overlay')}`).textContent = overlayText(m);
  }
  function apply(touch = false) {
    updatePanels(S.mode);
    updateModeUI();
    requestDraw();
    if (touch) labTouch(...notesOf(S.mode));
  }
  function setMode(mode) {
    if (!modes[mode]) return;
    S.mode = mode;
    apply();
  }
  function refresh() {
    S.ctx = resizeCanvas(q(`#${canvasId}`), W, H);
    draw();
  }
  // 只在本页可见时跑动画；按真实时间推进，帧率高低快慢一致
  let rafId = 0, lastTs = 0;
  function loop(ts) {
    rafId = 0;
    if (!S.active) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    if (!S.paused) { S.t += dt; if (animate(S.mode, dt)) draw(); }
    rafId = requestAnimationFrame(loop);
  }
  function setActive(on) {
    S.active = on;
    lastTs = 0;
    if (on) { refresh(); if (!rafId) rafId = requestAnimationFrame(loop); }
    else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }
  // hit(pt) 返回拖动函数 move(pt)，或者 null。在画布上拖动超过 8 像素才算「动手」
  const draggers = [];
  function init() {
    const canvas = q(`#${canvasId}`);
    let drag = null;
    const local = (e) => { const rect = canvas.getBoundingClientRect(), k = rect.width / W; return { x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k }; };
    canvas.addEventListener('pointerdown', (e) => {
      const pt = local(e);
      for (const hit of draggers) { const move = hit(pt); if (move) { drag = { move, from: pt, moved: 0 }; break; } }
      if (!drag) return;
      canvas.setPointerCapture(e.pointerId);
      drag.move(pt);
      updatePanels(S.mode); requestDraw();   // 拖动时读数与画面都跟着走（此前只改了 state）
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const pt = local(e);
      drag.moved = Math.max(drag.moved, Math.hypot(pt.x - drag.from.x, pt.y - drag.from.y));
      drag.move(pt);
      updatePanels(S.mode); requestDraw();
    });
    const endDrag = () => { const moved = drag && drag.moved >= 8; drag = null; if (moved) labTouch(...notesOf(S.mode)); };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    qa(`[${attr}-mode]`).forEach((b) => b.addEventListener('click', () => setMode(b.getAttribute(attr + '-mode'))));
    q(`#${id('Pause')}`).addEventListener('click', () => { S.paused = !S.paused; q(`#${id('Pause')}`).textContent = S.paused ? '▶ 播放' : '❚❚ 暂停'; });
    q(`#${id('Reset')}`).addEventListener('click', () => { onReset(); S.paused = false; q(`#${id('Pause')}`).textContent = '❚❚ 暂停'; setMode(Object.keys(modes)[0]); });
    let resizeQueued = false;
    window.addEventListener('resize', () => {
      if (resizeQueued) return;
      resizeQueued = true;
      resizeQueued = requestAnimationFrame(() => { resizeQueued = false; refresh(); });
    });
    apply();   // 一进页面就写好标题、说明、读数，不要等第一次操作
  }
  // 滑块、下拉框、开关：改了状态就 apply(true)
  const bind = (id, fn, evt = 'input') => { const el = q(id); el.addEventListener(evt, (e) => { fn(e.target); apply(true); }); };
  const bindBtn = (sel, fn) => qa(sel).forEach((b) => b.addEventListener('click', () => { fn(b); apply(true); }));
  return { S, q, qa, draw, requestDraw, apply, setMode, refresh, setActive, init, draggers, bind, bindBtn };
}
