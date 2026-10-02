// canvas-util.js —— 全站共享画布工具：容器感知 HiDPI 渲染 + 统一 resize 重绘（0.10.0）。
// 方案（fourierFT 0.9.5 验证）：位图 = 容器宽 × DPR（≤2），绘制代码保持固定虚拟坐标，
// 通过 setTransform 等比缩放——宽屏不再放大 900px 位图导致模糊，高分屏同样锐利。

// 把画布位图设为容器实际宽度 × DPR，并返回按虚拟坐标 (vW×vH) 缩放好的 2D 上下文。
// 画布隐藏（display:none）时量不到宽度，退回虚拟尺寸；切页/切幕显示后需再调一次。
export function resizeCanvas(canvas, vW, vH) {
  if (!canvas) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || vW;
  const s = cssW / vW;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssW * (vH / vW) * dpr);
  canvas.style.aspectRatio = vW + ' / ' + vH;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
  return ctx;
}

// 监听画布尺寸变化（窗口缩放/布局变化/隐藏→显示），rAF 防抖后调用 redraw。
// redraw 由各模块提供，内部负责重新 resizeCanvas + 重画。返回断开函数。
export function attachResize(canvas, redraw) {
  if (!canvas || typeof ResizeObserver === 'undefined') return () => {};
  let queued = false;
  const ro = new ResizeObserver(() => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => { queued = false; redraw(); });
  });
  ro.observe(canvas);
  return () => ro.disconnect();
}
