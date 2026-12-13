// draw3d.js —— 轻量三维线框绘制，原胞手术台 / WS 原胞 / 晶向晶面三页共用。
// 透视投影 + 凸多面体背面剔除（只画朝向观察者的面，由远及近），不依赖任何库，也不做真实遮挡。
import { sub, unit } from './crystal-model.js?v=0.15.0';

const CAMERA = 9;
export function createCamera() {
  const cam = { yaw: -0.62, pitch: 0.46, zoom: 1 };
  // 先绕竖轴转（yaw），再前后俯仰（pitch）；旋转后 z 越大越靠近观察者
  cam.rot = (p) => {
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy;
    return { x, y: p.y * cp - z * sp, z: p.y * sp + z * cp };
  };
  // view = { center（世界坐标里的注视点）, cx, cy（画布虚拟坐标上的中心）, scale }
  cam.project = (p, view) => {
    const r = cam.rot(sub(p, view.center)), k = CAMERA / Math.max(2.4, CAMERA - r.z);
    return { x: view.cx + r.x * view.scale * k * cam.zoom, y: view.cy - r.y * view.scale * k * cam.zoom, z: r.z };
  };
  cam.rotateBy = (dx, dy) => {
    cam.yaw -= dx * 0.009; // 拖拽 = 抓住正面往拖动方向转
    cam.pitch = Math.max(-1.15, Math.min(1.15, cam.pitch + dy * 0.009));
  };
  cam.zoomBy = (f) => { cam.zoom = Math.max(0.55, Math.min(2.4, cam.zoom * f)); };
  cam.preset = (name) => {
    Object.assign(cam, name === 'top' ? { yaw: 0, pitch: 1.1 } : name === 'front' ? { yaw: 0, pitch: 0 } : { yaw: -0.62, pitch: 0.46 });
  };
  // 面法向朝向观察者的程度：> 0 的面可见
  cam.facing = (n) => cam.rot(n).z;
  return cam;
}

export function line(ctx, a, b, color, width = 1, dash = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
}
export function arrow(ctx, a, b, color, width = 2) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  line(ctx, a, b, color, width);
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 9 * Math.cos(angle - 0.42), b.y - 9 * Math.sin(angle - 0.42));
  ctx.lineTo(b.x - 9 * Math.cos(angle + 0.42), b.y - 9 * Math.sin(angle + 0.42)); ctx.closePath(); ctx.fill(); ctx.restore();
}
export function label(ctx, p, text, color, dx = 7, dy = -6, font = '11px system-ui') {
  ctx.save(); ctx.fillStyle = color; ctx.font = font; ctx.fillText(text, p.x + dx, p.y + dy); ctx.restore();
}
// 带柔光的圆点（与晶格页的原子点同一种观感）
export function glowDot(ctx, p, r, color, glow = 'rgba(118,227,209,.16)') {
  ctx.save(); ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.5, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  ctx.beginPath(); ctx.arc(p.x - r * 0.32, p.y - r * 0.36, Math.max(1, r * 0.24), 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.75; ctx.fill(); ctx.restore();
}
export function polygon(ctx, pts, { fill = null, stroke = null, width = 1, dash = [] } = {}) {
  if (pts.length < 3) return;
  ctx.save(); ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); }
  ctx.restore();
}
// 凸多面体：faces 的 normal 必须朝外（solid-model 的构造都满足）。faceStyle(face) 返回 polygon 的样式
export function polyhedron(ctx, poly, cam, view, faceStyle) {
  poly.faces
    .map((f) => ({ f, depth: cam.rot(f.center).z }))
    .filter(({ f }) => cam.facing(f.normal) > 0)
    .sort((x, y) => x.depth - y.depth)
    .forEach(({ f }) => polygon(ctx, f.idx.map((i) => cam.project(poly.V[i], view)), faceStyle(f)));
}
// 拖动旋转、Ctrl/⌘+滚轮缩放、方向键旋转、± 缩放。onTap：没有拖动的点击（给「点格点」用）
export function attachOrbit(canvas, cam, redraw, onTap = null) {
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.rotateBy(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
    redraw();
  });
  canvas.addEventListener('pointerup', (e) => {
    const wasTap = drag && drag.moved < 6;
    drag = null;
    canvas.classList.remove('dragging');
    if (wasTap && onTap) onTap(e);
  });
  ['pointercancel', 'pointerleave'].forEach((t) => canvas.addEventListener(t, () => { drag = null; canvas.classList.remove('dragging'); }));
  // 普通滚轮留给页面滚动，Ctrl/⌘+滚轮才缩放（与晶格页一致）
  canvas.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); cam.zoomBy(e.deltaY > 0 ? 0.92 : 1.08); redraw();
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (step) { e.preventDefault(); cam.rotateBy(step[0], step[1]); redraw(); }
    if (e.key === '+' || e.key === '=') { cam.zoomBy(1.08); redraw(); }
    if (e.key === '-') { cam.zoomBy(0.92); redraw(); }
  });
}
