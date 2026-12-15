// plot-util.js —— 能带理论、半导体两页共用的画图小工具（声子页同名工具的抽取版）。
import { line } from './draw3d.js?v=0.33.0';

export const W = 880, H = 520, PI = Math.PI, TAU = 2 * PI;
export const CYAN = '#76e3d1', AMBER = '#ffca7a', BLUE = '#8cb7ff', RED = '#ff8c91', PURPLE = '#bf9cff', INK = '#c4d3df', WHITE = '#f4f7fa', DIM = '#8fa3b3';
export const AX = 'rgba(151,184,205,.3)', TICK = 'rgba(151,184,205,.5)';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// 保留 d 位小数；d = 0 时只取整，不能把 100 的零也削掉
export function trim(x, d = 3) {
  const s = Number.isInteger(x) ? String(x) : d > 0 ? x.toFixed(d).replace(/0+$/, '').replace(/\.$/, '') : x.toFixed(0);
  return s.replace('-', '−');
}
export const signed = (x, d = 3) => (x < 0 ? '−' : '+') + trim(Math.abs(x), d);
export const pct = (x, d = 1) => `${trim(100 * x, d)}%`;
export const factRow = (k, v) => `<div class="fact-row"><span>${k}</span><strong>${v}</strong></div>`;
export const pow10 = (n) => `10${sup(n)}`;
export const sci = (x, d = 2) => { const a = Math.abs(x); if (!(a > 0)) return '0'; if (a >= 0.01) return trim(x, d); const e = Math.floor(Math.log10(a)); return `${(x / 10 ** e).toFixed(d)}×${pow10(e)}`; };
// 整数上标；也把负号换成 −
export function sup(n) { return String(n).replace(/-/g, '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]); }
// 以 π/a 为单位的波矢
export const kPi = (k, d = 2) => `${trim(k / PI, d)} π/a`;

export function background(ctx, title) {
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#101e2d'); bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(151,184,205,.07)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#93a8ba'; ctx.font = '11px system-ui'; ctx.fillText(title, 18, 24);
}
// 画布虚拟宽 880，在 1366 宽的笔记本上只显示到约 680px：说明文字 13px、读数 15px 才看得清
export function txt(ctx, text, x, y, color = INK, size = 12, align = 'left', weight = 400) {
  const px = size <= 12 ? 13 : size === 13 ? 15 : size;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${px}px system-ui, "Microsoft YaHei", sans-serif`;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}
export function curve(ctx, x0, x1, f, color, width = 2, dash = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  let pen = false;
  for (let x = x0; x <= x1 + 1e-6; x += 2) {
    const y = f(x);
    if (!Number.isFinite(y)) { pen = false; continue; }
    if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.restore();
}
export function frame(ctx, box, color = AX) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.restore();
}
export const inside = (pt, box, pad = 0) => pt.x > box.x - pad && pt.x < box.x + box.w + pad && pt.y > box.y - pad && pt.y < box.y + box.h + pad;
// 两套坐标：线性和对数。X/Y 把数据换成像素，inv 把横坐标的像素换回数据，inY 越界时给 NaN（曲线画到边就断）
export function linBox(box, x0, x1, y0, y1) {
  return {
    X: (v) => box.x + ((v - x0) / (x1 - x0)) * box.w,
    Y: (v) => box.y + box.h - ((v - y0) / (y1 - y0)) * box.h,
    inv: (sx) => x0 + ((sx - box.x) / box.w) * (x1 - x0),
    inY: (v) => (v < y0 || v > y1 ? NaN : box.y + box.h - ((v - y0) / (y1 - y0)) * box.h)
  };
}
export const lg = Math.log10;
export function logBox(box, x0, x1, y0, y1) {
  return {
    X: (v) => box.x + ((lg(Math.max(v, x0)) - lg(x0)) / (lg(x1) - lg(x0))) * box.w,
    Y: (v) => box.y + box.h - ((lg(Math.max(v, y0)) - lg(y0)) / (lg(y1) - lg(y0))) * box.h,
    inv: (sx) => 10 ** (lg(x0) + ((sx - box.x) / box.w) * (lg(x1) - lg(x0))),
    inY: (v) => (v < y0 || v > y1 ? NaN : box.y + box.h - ((lg(v) - lg(y0)) / (lg(y1) - lg(y0))) * box.h)
  };
}
// 沿横轴逐点画一条曲线（越界的点不画）
export function plot(ctx, box, B, f, color, width = 2, dash = []) {
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  let pen = false;
  for (let sx = box.x; sx <= box.x + box.w + 1e-6; sx += 2) {
    const y = B.inY(f(B.inv(sx)));
    if (!Number.isFinite(y)) { pen = false; continue; }
    if (!pen) { ctx.moveTo(sx, y); pen = true; } else ctx.lineTo(sx, y);
  }
  ctx.stroke(); ctx.restore();
}
export function xTicks(ctx, box, B, list, fmt = (v) => String(v)) {
  list.forEach((v) => { line(ctx, { x: B.X(v), y: box.y + box.h }, { x: B.X(v), y: box.y + box.h + 5 }, TICK, 1); txt(ctx, fmt(v), B.X(v), box.y + box.h + 22, DIM, 12, 'center'); });
}
export function yTicks(ctx, box, B, list, fmt = (v) => String(v)) {
  list.forEach((v) => { line(ctx, { x: box.x - 5, y: B.Y(v) }, { x: box.x, y: B.Y(v) }, TICK, 1); txt(ctx, fmt(v), box.x - 10, B.Y(v) + 4, DIM, 12, 'right'); });
}
export function marker(ctx, box, sx, color = 'rgba(244,247,250,.6)') {
  line(ctx, { x: sx, y: box.y }, { x: sx, y: box.y + box.h }, color, 1.2, [5, 4]);
}
// 把一个数抬高成 1、1.5、2、3、5 开头的「整数」，当坐标轴的上限
export function niceMax(v) {
  const e = Math.floor(lg(v)), b = v / 10 ** e;
  return (b <= 1 ? 1 : b <= 1.5 ? 1.5 : b <= 2 ? 2 : b <= 3 ? 3 : b <= 5 ? 5 : 10) * 10 ** e;
}
export function tri(ctx, x, y, col) {
  ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 10); ctx.lineTo(x + 6, y + 10); ctx.closePath(); ctx.fill(); ctx.restore();
}
// 压在曲线、格线上面的短标签：先垫一块深色底，字才不会被线穿过去
export function tag(ctx, text, x, y, color) {
  ctx.save(); ctx.font = '600 15px system-ui, "Microsoft YaHei", sans-serif';
  const w = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(9,20,32,.9)'; ctx.fillRect(x - 5, y - 15, w + 10, 21);
  ctx.restore();
  txt(ctx, text, x, y, color, 13, 'left', 600);
}
// 空心小三角按钮样式的一行读数
export function chip(ctx, text, x, y, color, align = 'left') {
  ctx.save(); ctx.font = '600 15px system-ui, "Microsoft YaHei", sans-serif';
  const w = ctx.measureText(text).width, x0 = align === 'right' ? x - w - 16 : align === 'center' ? x - w / 2 - 8 : x;
  ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.strokeRect(x0, y - 17, w + 16, 24);
  ctx.restore();
  txt(ctx, text, x0 + 8, y, color, 13, 'left', 600);
  return { x: x0, y: y - 17, w: w + 16, h: 24 };
}
// 光标样式：可拖动的画布
export const GRAB = 'cursor:grab', GRABBING = 'cursor:grabbing';
