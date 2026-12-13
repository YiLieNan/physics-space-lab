// semi-lab.js —— 半导体训练场（笔记第五章 p42–46）。
// 能带结构与导电性：按带隙把固体分成导体、绝缘体、半导体，看热激发和电阻率；
// 本征光吸收：拿不同波长的光子去打，吸收边在哪里；直接与间接带隙：光子出能量、声子出动量；
// 复合发光：带隙决定 LED 的颜色；有效质量：能带的曲率决定电子被加速的难易；
// 施主与受主：掺一点杂质，再调温度看电离。所有数值由 semi-model.js 计算。
import {
  PI, TAU, CYAN, AMBER, BLUE, RED, PURPLE, INK, WHITE, DIM, clamp, trim, signed, pct, factRow, sci, pow10,
  background, txt, curve, frame, inside, linBox, lg, plot, xTicks, yTicks
} from './plot-util.js?v=0.27.0';
import { line, arrow, glowDot } from './draw3d.js?v=0.27.0';
import { createLab } from './lab-kit.js?v=0.27.0';
import { addQuizRecord } from './quiz.js?v=0.27.0';
import { fillTwoBands, describeBands } from './band-model.js?v=0.27.0';
import {
  HC, KB, classifyResistivity, RESISTIVITY, thermalFactor, SEMI, GAPS, edgeWavelength, photonEnergy, absorbed, photonK, zoneK,
  wavelengthColor, rgbCss, tbMass, hydrogenEd, donorIonization
} from './semi-model.js?v=0.27.0';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const st = {
  solid: { preset: 'si', eg: 1.12, T: 300 },
  abs: { mat: 'si', lg: 3 },
  ind: { mat: 'gaas', e: 1.6, phonon: true, full: false },
  em: { eg: 1.9, direct: true },
  ms: { mat: 'si', k: 0.3, race: 0 },
  dope: { mat: 'si', dop: 0, T: 300, n: 16 },
  dv: { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false }
};
const colorName = (nm) => (nm < 410 ? '紫' : nm < 485 ? '蓝' : nm < 500 ? '青' : nm < 565 ? '绿' : nm < 590 ? '黄' : nm < 625 ? '橙' : '红');
// 一小段波浪线，代表光子或声子
function wave(ctx, x, y, len, color, vert = false, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
  for (let i = 0; i <= len; i += 1) { const off = 6 * Math.sin((i / len) * TAU * 1.5); if (vert) i ? ctx.lineTo(x + off, y - i) : ctx.moveTo(x + off, y); else i ? ctx.lineTo(x + i, y + off) : ctx.moveTo(x, y + off); }
  ctx.stroke(); ctx.restore();
}
// 光谱条：380–780 nm 按波长着色，两端标「紫外」「红外」
function spectrum(ctx, box, loExp, hiExp, loNm, hiNm) {
  for (let sx = box.x; sx < box.x + box.w; sx += 2) {
    const l = loNm * (hiNm / loNm) ** ((sx - box.x) / box.w), c = wavelengthColor(l);
    ctx.fillStyle = c ? rgbCss(c) : 'rgba(151,184,205,.14)';
    ctx.fillRect(sx, box.y, 2.2, box.h);
  }
  return (l) => box.x + box.w * (Math.log(l / loNm) / Math.log(hiNm / loNm));
}

// ---------- 能带结构与导电性 ----------
const SOLIDS = {
  li: { name: '锂 Li', n: 1, eg: 0.6, lines: ['形式 1：价带中只填充了部分电子。外加电场时，这些电子很容易', '在该能带中从低能级跃迁至较高能级，形成电流', 'Li：1s²2s¹，每个原子只有一个价电子，只能填满半个能带——电子导电型导体'] },
  mg: { name: '镁 Mg', n: 2, eg: -0.3, lines: ['形式 2：二价金属。Mg：1s²2s²2p⁶3s²，价电子正好把价带填满', '但价带和上面的空带交叠：电子分摊在两条带里，两条都没填满', '空穴对电流的贡献为主 → 空穴导电型；电子为主 → 电子导电型'] },
  na: { name: '钠 Na', n: 1, eg: -0.3, lines: ['形式 3：Na、K、Cu、Al、Ag。价带本来就没有被电子填满', '同时价带又与邻近的空带重叠，形成一个更宽的导带', '参与导电的是未被填满的价带中的电子——电子导电型导体'] },
  nacl: { name: '氯化钠 NaCl', n: 2, eg: 6, lines: ['绝缘体：充满电子的满带 + 很宽的禁带（E_g 约 5 ~ 10 eV）', 'NaCl 的能带由 Na⁺ 和 Cl⁻ 的能级构成：Na⁺ 最外层 2p、Cl⁻ 最外层 3p', '都已被电子填满，最高满带与空带之间是很宽的禁带，一般温度下很难激发'] },
  si: { name: '硅 Si', n: 2, eg: 1.12, lines: ['半导体：T = 0 K 时能带结构与绝缘体相似，只是禁带很窄（约 0.1 ~ 1.5 eV）', 'T > 0 K：价带顶的电子被热激发到空带，空带成为导带，同时在满带中产生空穴', '外加电场后，电子和空穴从低能级跃迁至较高能级，形成电流'] },
  sn: { name: '灰锡 α-Sn', n: 2, eg: 0, lines: ['零带隙半导体：α-Sn 的带隙宽度为零，导带底和价带顶在 k 空间相接触', '半导体带隙的宽度和类别，可以通过本征光吸收进行测定', '也可以用电导率随温度的变化来测定'] }
};
const SO_BANDS = { x: 100, y: 68, w: 320, h: 262 }, SO_RHO = { x: 470, y: 118, w: 390, h: 40 };
// 本征电阻率的粗略估计：只看热激发的指数因子 e^(−E_g/2k_BT)，用硅的室温值 2.3×10³ Ω·m 校准
const intrinsicRho = (eg, T) => 2.3e3 * (thermalFactor(1.12, 300) / thermalFactor(Math.max(eg, 0.02), T));
// 电阻率怎么写：很大、很小用科学记数，超过 10¹⁵ 就写 ≫
const rhoStr = (r) => { if (r > 1e15) return '≫ 10¹⁵'; const a = Math.abs(r); if (a > 0 && (a >= 1e4 || a < 0.01)) { const e = Math.floor(lg(a)); return `${trim(r / 10 ** e, 2)}×${pow10(e)}`; } return sci(r); };
// 热激发的电子画几个：真实比例太小（硅室温下约十亿分之一），点数按对数放大
// 点数按对数放大：热激发的份额从 10⁻¹² 到 10⁻² 对应 0 ~ 24 个点
const excDots = (eg, T) => { const c = 1 + lg(thermalFactor(Math.max(eg, 0.02), T)) / 10; return c <= 0 ? 0 : Math.round(24 * clamp(c, 0, 1)); };
function solidState() {
  const S = st.solid, P = SOLIDS[S.preset], eg = S.eg, f = fillTwoBands(P.n, Math.max(0, -eg));
  const bands = describeBands([{ lo: 0, hi: 1, fill: f.occ[0] }, { lo: 1 + eg, hi: 2 + eg, fill: f.occ[1] }]);
  return { P, eg, f, bands, kind: f.conducts ? '导体' : eg >= 3 ? '绝缘体' : eg > 0.05 ? '半导体' : '零带隙半导体', rho: f.conducts ? 1.7e-8 : intrinsicRho(eg, S.T) };
}
function drawSolid(ctx) {
  const S = st.solid, { P, eg, f, bands, kind, rho } = solidState(), exc = f.conducts ? 0 : eg < 0.05 ? 8 : eg > 3 ? excDots(eg, S.T) : Math.max(2, excDots(eg, S.T));
  background(ctx, '能带结构与导电性 · 带隙有多宽，决定它是导体、绝缘体还是半导体');
  // 左：两条能带。每条带装 2 个电子，带 2 的带底比带 1 的带顶高 E_g（小于 0 表示两条带交叠）
  const B = SO_BANDS, top = 2.4 + Math.max(eg, 0), Y = (E) => B.y + B.h - ((E + 0.25) / (top + 0.25)) * B.h, x0 = B.x + 62, x1 = B.x + B.w, ax = B.x + 36;
  txt(ctx, Math.abs(eg - P.eg) > 0.005 ? `假设：${P.name.split(' ')[0]}的禁带变成 ${trim(eg, 2)} eV` : `${P.name}　每个原胞 ${P.n} 个价电子`, B.x, B.y - 12, INK, 12, 'left', 600);
  arrow(ctx, { x: ax, y: Y(-0.25) }, { x: ax, y: Y(top) }, 'rgba(151,184,205,.6)', 1.2);
  txt(ctx, 'E', ax - 10, Y(top) + 6, DIM, 12, 'right');
  const band = (e0, e1, fill, part, holes) => {
    const y1 = Y(e1), y0 = Y(e0), hpx = y0 - y1, rows = clamp(Math.floor(hpx / 13), 1, 3), per = 24 / rows, count = Math.round(fill * 24);
    ctx.fillStyle = 'rgba(151,184,205,.08)'; ctx.fillRect(x0, y1, x1 - x0, hpx);
    ctx.strokeStyle = part ? AMBER : 'rgba(196,211,223,.6)'; ctx.lineWidth = 1.2; ctx.strokeRect(x0, y1, x1 - x0, hpx);
    for (let j = 0; j < count; j += 1) {
      const r = Math.floor(j / per), c = j % per, x = x0 + 20 + ((x1 - x0 - 40) * c) / (per - 1), y = y0 - 10 - (r * Math.max(0, hpx - 20)) / 2;
      if (holes && j >= count - holes) { ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, TAU); ctx.stroke(); }
      else { ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
    }
    return y1 + hpx / 2;
  };
  const midA = band(0, 1, f.occ[0], f.occ[0] > 0 && f.occ[0] < 1, exc), midB = band(1 + eg, 2 + eg, Math.max(f.occ[1], exc / 24), f.occ[1] > 0 && f.occ[1] < 1, 0);
  txt(ctx, bands.bands[0].fill >= 1 ? '满带 · 价带' : '价带（没填满）', ax - 8, midA + 4, INK, 12, 'right');
  txt(ctx, exc ? '导带（电子很少）' : bands.bands[1].fill <= 0 ? '空带' : '导带（没填满）', ax - 8, midB + 4, INK, 12, 'right');
  if (f.conducts) { line(ctx, { x: x0, y: Y(f.ef) }, { x: x1, y: Y(f.ef) }, AMBER, 1.2, [6, 5]); txt(ctx, 'E_F', x1 + 6, Y(f.ef) + 4, AMBER, 12, 'left', 600); }
  else if (eg > 0.05) { line(ctx, { x: x1 + 8, y: Y(1) }, { x: x1 + 8, y: Y(1 + eg) }, AMBER, 2); txt(ctx, `E_g = ${trim(eg, 2)} eV`, ax - 8, (Y(1) + Y(1 + eg)) / 2 + 4, AMBER, 13, 'right', 600); }
  else if (eg < -0.05) txt(ctx, '交叠', ax - 8, Y(1 + eg) + 16, RED, 13, 'right', 600);
  if (exc) txt(ctx, '上面那条带里的青点：被热激发的电子　琥珀圈：空穴（点数按对数放大）', B.x, B.y + B.h + 24, AMBER, 12);
  else txt(ctx, '青点：电子。拖动上面那条带可以改 E_g', B.x, B.y + B.h + 24, DIM, 12);
  // 右上：电阻率标尺。按笔记：10⁻⁸ Ω·m 以下是导体，10⁸ Ω·m 以上是绝缘体
  const R = SO_RHO, RX = (r) => R.x + ((lg(clamp(r, 1e-10, 1e15)) + 10) / 25) * R.w;
  txt(ctx, '电阻率（Ω·m，对数刻度）', R.x, R.y - 30, INK, 12, 'left', 600);
  [['rgba(118,227,209,.16)', 1e-10, 1e-8], ['rgba(255,202,122,.13)', 1e-8, 1e8], ['rgba(255,140,145,.14)', 1e8, 1e15]].forEach(([c, a, b]) => { ctx.fillStyle = c; ctx.fillRect(RX(a), R.y, RX(b) - RX(a), R.h); });
  [-8, 0, 8, 15].forEach((e) => { line(ctx, { x: RX(10 ** e), y: R.y + R.h }, { x: RX(10 ** e), y: R.y + R.h + 5 }, 'rgba(151,184,205,.5)', 1); txt(ctx, pow10(e), RX(10 ** e), R.y + R.h + 22, DIM, 12, 'center'); });
  txt(ctx, '导体', RX(1e-9), R.y + 30, CYAN, 12, 'center', 600); txt(ctx, '半导体', RX(1), R.y + 30, AMBER, 12, 'center', 600); txt(ctx, '绝缘体', RX(3.16e11), R.y + 30, RED, 12, 'center', 600);
  RESISTIVITY.forEach((m) => { const x = RX(m.rho); line(ctx, { x, y: m.name === '金刚石' ? R.y - 20 : R.y - 6 }, { x, y: R.y }, 'rgba(196,211,223,.8)', 1.6); txt(ctx, m.name.replace('（本征）', '').replace('普通', ''), x, m.name === '金刚石' ? R.y - 26 : R.y - 10, DIM, 12, 'center'); });
  const xr = RX(rho), rhoTxt = rhoStr(rho);
  ctx.fillStyle = AMBER; ctx.beginPath(); ctx.moveTo(xr - 7, R.y - 4); ctx.lineTo(xr + 7, R.y - 4); ctx.lineTo(xr, R.y + 6); ctx.closePath(); ctx.fill();
  txt(ctx, `${rhoTxt} Ω·m`, clamp(xr, R.x + 70, R.x + R.w - 70), R.y + R.h + 44, AMBER, 13, 'center', 700);
  // 右下：结论
  txt(ctx, kind, 470, 232, kind === '导体' ? CYAN : kind === '绝缘体' ? RED : AMBER, 20, 'left', 700);
  txt(ctx, `T = ${S.T} K`, 630, 232, INK, 12);
  txt(ctx, f.conducts ? '有没填满的带，电子能进到更高的能级' : `热激发的指数因子 e^(−E_g/2k_BT) = ${sci(thermalFactor(Math.max(eg, 0.02), S.T))}`, 470, 262, INK, 12);
  txt(ctx, f.conducts ? '空穴贡献为主 → 空穴导电型；电子为主 → 电子导电型' : `升温到 600 K：ρ ≈ ${rhoStr(intrinsicRho(eg, 600))} Ω·m（越热越导电）`, 470, 286, INK, 12);
  txt(ctx, f.conducts ? '' : rho > 1e15 ? '真实绝缘体的微弱导电来自杂质和缺陷，这里只估本征部分' : `本征热激发约占 ${sci(thermalFactor(Math.max(eg, 0.02), S.T))}（只看指数因子）`, 470, 310, DIM, 12);
  P.lines.forEach((l, i) => txt(ctx, l, B.x, 376 + i * 26, INK, 12));
  txt(ctx, '分界只是数量级的说法：铜 1.7×10⁻⁸ Ω·m，正贴在导体的线上。电阻率按本征热激发估算，用硅的室温值校准', B.x, 474, DIM, 12);
}

// ---------- 本征光吸收 ----------
const AB_SPEC = { x: 60, y: 80, w: 780, h: 44 }, AB_SCENE = { x: 60, y: 198, w: 420, h: 280 };
const GAP_BY = Object.fromEntries(GAPS.map((g) => [g.name, g]));
const ABS_MATS = { si: GAP_BY.Si, ge: GAP_BY.Ge, gaas: GAP_BY.GaAs, insb: GAP_BY.InSb, cds: GAP_BY.CdS, gan: GAP_BY.GaN, diamond: GAP_BY['金刚石'] };
const ABS_NOTE = {
  si: ['硅对可见光不透明，对红外光透明', '红外相机能「看穿」一片硅片'], ge: ['锗的吸收限在红外，红外光学镜头常用它', '波长比 1879 nm 更长的光才透得过'],
  cds: ['CdS 的吸收限在 512 nm：蓝光被吸收', '红、黄光透过，所以看起来是黄色的'], gan: ['GaN 吸收限 365 nm：可见光全被吸收', '蓝光 LED 就是用它做的'],
  insb: ['InSb 带隙只有 0.17 eV：红外也吸收', '红外探测器常用它'], diamond: ['金刚石带隙 5.47 eV：吸收限在紫外', '可见光全透过，所以无色透明'], gaas: ['GaAs 吸收限 873 nm：在红外', '红外 LED 和激光器用它']
};
function absState() {
  const A = st.abs, m = ABS_MATS[A.mat], lam = 10 ** A.lg, e = photonEnergy(lam);
  return { m, lam, e, edge: edgeWavelength(m.eg), ok: absorbed(e, m.eg) };
}
function drawAbsorb(ctx) {
  const { m, lam, e, edge, ok } = absState(), p = (kit.S.t * 0.45) % 1, col = wavelengthColor(lam);
  background(ctx, '本征光吸收 · 光子的能量够不够把价带顶的电子送到导带');
  // 上：光谱。波长比吸收限短的光被吸收，更长的透过去
  const S = AB_SPEC, X = spectrum(ctx, { x: S.x, y: S.y, w: S.w, h: S.h }, 2, 5, 100, 100000);
  ctx.fillStyle = 'rgba(118,227,209,.2)'; ctx.fillRect(S.x, S.y, X(edge) - S.x, S.h);
  line(ctx, { x: X(edge), y: S.y - 8 }, { x: X(edge), y: S.y + S.h + 8 }, AMBER, 2.4);
  txt(ctx, '← 波长短、能量大：被吸收', S.x + 8, S.y - 12, CYAN, 12); txt(ctx, '波长长、能量小：不被吸收 →', S.x + S.w - 8, S.y - 12, DIM, 12, 'right');
  [200, 500, 1000, 2000, 5000].forEach((l) => txt(ctx, `${l}`, X(l), S.y + S.h + 22, DIM, 12, 'center')); txt(ctx, 'λ（nm）', S.x + S.w, S.y + S.h + 22, DIM, 12, 'right');
  txt(ctx, `吸收限 λ₀ = ${trim(edge, 0)} nm`, clamp(X(edge) + 8, S.x, S.x + S.w - 190), S.y + S.h + 44, AMBER, 13, 'left', 600);
  glowDot(ctx, { x: X(lam), y: S.y + S.h / 2 }, 7, WHITE, 'rgba(244,247,250,.45)');
  txt(ctx, '紫外', S.x + 10, S.y + S.h / 2 + 5, DIM, 12); txt(ctx, '红外', S.x + S.w - 10, S.y + S.h / 2 + 5, DIM, 12, 'right');
  txt(ctx, '紫外', S.x + 10, S.y + S.h / 2 + 5, DIM, 12); txt(ctx, '红外', S.x + S.w - 10, S.y + S.h / 2 + 5, DIM, 12, 'right');
  // 左下：光子打向一片半导体。能量够就被吸收，在导带多一个电子、价带多一个空穴
  const C = AB_SCENE, slab = { x: C.x + 190, y: C.y + 34, w: 170, h: 226 }, vy = slab.y + 160, cy = slab.y + 60;
  txt(ctx, `${m.name}　E_g = ${trim(m.eg, 2)} eV`, C.x, C.y - 12, INK, 12, 'left', 600);
  ctx.fillStyle = ok ? 'rgba(10,20,30,.55)' : col ? rgbCss(col, 0.26) : 'rgba(151,184,205,.1)';
  ctx.fillRect(slab.x, slab.y, slab.w, slab.h);
  frame(ctx, slab, 'rgba(196,211,223,.6)');
  line(ctx, { x: slab.x + 14, y: cy }, { x: slab.x + slab.w - 14, y: cy }, 'rgba(255,202,122,.6)', 1.2);
  line(ctx, { x: slab.x + 14, y: vy }, { x: slab.x + slab.w - 14, y: vy }, 'rgba(118,227,209,.6)', 1.2);
  txt(ctx, '导带', slab.x + slab.w + 8, cy + 4, AMBER, 12); txt(ctx, '价带', slab.x + slab.w + 8, vy + 4, CYAN, 12);
  const lifted = ok ? clamp((p - 0.5) / 0.3, 0, 1) : 0;
  for (let i = 0; i < 7; i += 1) {
    const x = slab.x + 22 + i * 21;
    if (i === 3 && lifted > 0) { ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(x, vy, 5, 0, TAU); ctx.stroke(); }
    else { ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(x, vy, 4, 0, TAU); ctx.fill(); }
  }
  if (lifted > 0) glowDot(ctx, { x: slab.x + 85, y: vy - (vy - cy) * lifted }, 5.5, WHITE, 'rgba(244,247,250,.35)');
  const pcol = col ? rgbCss(col) : lam < 380 ? PURPLE : INK, py = vy - 44;
  if (ok) { if (p < 0.5) wave(ctx, C.x + (slab.x - C.x - 56) * (p / 0.5), py, 40, pcol); }
  else { const px = C.x + (C.w - 56) * p; wave(ctx, px, py, 40, pcol, false, px > slab.x && px < slab.x + slab.w ? 0.4 : 1); }
  txt(ctx, `光子：λ = ${lam >= 1000 ? `${trim(lam / 1000, 2)} μm` : `${trim(lam, 0)} nm`}　ħω = ${trim(e, 3)} eV`, C.x, C.y + C.h + 26, INK, 12);
  // 右：结论
  txt(ctx, ok ? 'ħω ≥ E_g：吸收' : 'ħω < E_g：不吸收', 490, 200, ok ? CYAN : DIM, 20, 'left', 700);
  txt(ctx, `${trim(e, 3)} eV ${ok ? '≥' : '<'} ${trim(m.eg, 2)} eV`, 490, 230, INK, 13);
  txt(ctx, ok ? '光照把价带顶的电子激发到导带，形成电子–空穴对' : '光子能量不够，直接穿过晶体', 490, 262, INK, 12);
  txt(ctx, `本征吸收限 λ₀ = 2πħc/E_g = ${trim(edge, 0)} nm`, 490, 292, AMBER, 13, 'left', 600);
  ABS_NOTE[st.abs.mat].forEach((l, i) => txt(ctx, l, 490, 324 + i * 24, INK, 12));
  txt(ctx, '几种材料的吸收限（nm）：', 490, 392, DIM, 12);
  txt(ctx, 'InSb 7291　Ge 1879　Si 1107　InP 925', 490, 416, INK, 12);
  txt(ctx, 'GaAs 873　GaP 548　CdS 512　GaN 365　金刚石 227', 490, 440, INK, 12);
  txt(ctx, '带隙越宽，吸收限的波长越短', 490, 474, DIM, 12);
}

// ---------- 直接与间接带隙 ----------
const IN_BOX = { x: 96, y: 70, w: 400, h: 310 };
function indState() {
  const I = st.ind, m = SEMI.find((x) => x.id === I.mat), direct = m.kind === 'direct';
  return { m, direct, ok: direct ? I.e >= m.eg : I.phonon && I.e >= m.eg - m.phonon };
}
function drawIndirect(ctx) {
  const I = st.ind, { m, direct, ok } = indState(), eg = m.eg, kmin = m.kmin, om = m.phonon;
  const ev = (k) => -0.9 * k * k, ec = (k) => eg + (direct ? 0.9 : 3.2) * (Math.abs(k) - kmin) ** 2;
  // 间接带隙只画出导带底两侧的谷（高出谷底 0.5 eV 以内的部分）：谷和谷之间的态高得多，电子到不了
  const ecDraw = direct || st.ind.full ? ec : (k) => (ec(k) <= eg + 0.5 ? ec(k) : NaN);
  background(ctx, '直接与间接带隙 · 导带底和价带顶在不在同一个 k，决定跃迁要不要声子');
  const box = IN_BOX, B = linBox(box, -1.1, 1.1, -1.2, eg + 1.7);
  frame(ctx, box);
  xTicks(ctx, box, B, [-1, 0, 1], (v) => (v === 0 ? '0' : `${signed(v, 0).replace('+', '')} π/a`));
  txt(ctx, 'k →', box.x + box.w, box.y + box.h + 40, DIM, 12, 'right'); txt(ctx, 'E', box.x - 10, box.y - 12, DIM, 12, 'right');
  [0, eg].forEach((E) => line(ctx, { x: box.x, y: B.Y(E) }, { x: box.x + box.w, y: B.Y(E) }, 'rgba(196,211,223,.16)', 1, [3, 5]));
  plot(ctx, box, B, ev, CYAN, 2.6); plot(ctx, box, B, ecDraw, AMBER, 2.6);
  txt(ctx, '价带顶', B.X(-0.78), B.Y(ev(-0.78)) + 24, CYAN, 12, 'center', 600);
  txt(ctx, '导带底', B.X(direct ? 0.78 : kmin), B.Y(direct ? ec(0.78) : eg) - (direct ? 12 : 14), AMBER, 12, 'center', 600);
  // 光子：竖直的一条（它的波矢小得可以忽略）。图只画到 E_g + 1.5 eV 那么高
  const X0 = B.X(0), Y0 = B.Y(0), Ym = B.Y(Math.min(I.e, eg + 1.5));
  line(ctx, { x: X0, y: Y0 }, { x: X0, y: Ym }, 'rgba(255,202,122,.85)', 2.2, [7, 5]);
  glowDot(ctx, { x: X0, y: Y0 }, 6, CYAN, 'rgba(118,227,209,.35)');
  if (direct) {
    if (ok) { arrow(ctx, { x: X0, y: Y0 }, { x: X0, y: B.Y(eg) }, WHITE, 2.6); glowDot(ctx, { x: X0, y: B.Y(eg) }, 6, WHITE, 'rgba(244,247,250,.4)'); }
    else txt(ctx, '×', X0 + 12, Ym + 8, RED, 22, 'left', 700);
  } else {
    const X1 = B.X(kmin), Y1 = B.Y(eg);
    glowDot(ctx, { x: X0, y: Ym }, 5, 'rgba(244,247,250,.55)', 'rgba(244,247,250,.1)');
    if (ok) { arrow(ctx, { x: X0, y: Ym }, { x: X1, y: Y1 }, PURPLE, 2.2); glowDot(ctx, { x: X1, y: Y1 }, 6, WHITE, 'rgba(244,247,250,.4)'); }
    else { line(ctx, { x: X0, y: Ym }, { x: X1, y: Y1 }, RED, 1.6, [4, 6]); txt(ctx, '×', (X0 + X1) / 2 + 8, (Ym + Y1) / 2 + 8, RED, 22, 'left', 700); }
    txt(ctx, I.phonon ? '声子（出动量）' : '没有声子来接', X1, Y1 + 28, I.phonon ? PURPLE : RED, 12, 'center', 600);
  }
  txt(ctx, direct ? '光子' : '光子（只出能量）', X0 - 10, direct ? Ym - 10 : (Y0 + Ym) / 2 + 4, AMBER, 12, 'right', 600);
  const valley = m.id === 'si' ? 'Γ–X 连线 85% 处' : 'L 点（[111] 方向）';
  txt(ctx, direct ? '竖直跃迁：k 不变，k′ = k' : `非竖直跃迁：导带底在 ${valley}，价带顶在 k = 0`, box.x, box.y + box.h + 66, INK, 12, 'left', 600);
  // 右：结论
  txt(ctx, `${m.name}　E_g = ${trim(eg, 2)} eV${direct ? '' : `　声子 ħΩ = ${trim(om * 1000, 0)} meV`}`, 540, 84, INK, 12);
  txt(ctx, `光子 ħω = ${trim(I.e, 2)} eV`, 540, 112, AMBER, 13, 'left', 600);
  const verdict = direct ? (ok ? '竖直跃迁：可以' : '能量不够：不行') : !I.phonon ? '没有声子：卡在半路' : ok ? '光子 + 声子：可以' : '能量不够：不行';
  txt(ctx, verdict, 540, 148, ok ? CYAN : RED, 20, 'left', 700);
  const lines = direct
    ? ['k 空间里电子吸收光子，从价带顶', '跃迁到导带底部 k 不变的状态', 'ħω = E_g；准动量守恒 k′ = k', '初态和末态在一条竖直线上']
    : [I.phonon ? '电子先被光子竖直推到半路，再靠声子横过去' : '关掉了声子：电子停在半路，动量不够，过不去', '光子的波矢很小，只能竖直推', '声子出动量：ħk′ − ħk = ±ħq', '跃迁的同时吸收或发出一个声子'];
  lines.forEach((l, i) => txt(ctx, l, 540, 182 + i * 24, INK, 12));
  if (!direct) {
    const need = (kmin * TAU) / m.a, have = photonK(I.e), MB = { x: 540, y: 326, w: 300, h: 14 };
    txt(ctx, '动量够不够', 540, 314, DIM, 12);
    ctx.fillStyle = 'rgba(191,156,255,.35)'; ctx.fillRect(MB.x, MB.y, MB.w, MB.h);
    ctx.fillStyle = AMBER; ctx.fillRect(MB.x, MB.y, 3, MB.h);
    txt(ctx, `电子缺的动量 Δk = ${trim(need, 1)} nm⁻¹（紫色那一条）`, MB.x, MB.y + 36, INK, 12);
    txt(ctx, `光子只给 ${sci(have)} nm⁻¹（琥珀色那一点点）`, MB.x, MB.y + 58, AMBER, 12);
  }
  const y0 = direct ? 296 : 414;
  (direct ? [`只要 ħω ≥ E_g = ${trim(eg, 2)} eV`, '吸收边很陡：一到 E_g 就开始强烈吸收']
    : ['只靠光子、没有声子：不行，k 到不了导带底', `吸收声子：ħω ≥ E_g − ħΩ = ${trim(eg - om, 3)} eV`, `发出声子：ħω ≥ E_g + ħΩ = ${trim(eg + om, 3)} eV`, '所以间接带隙的吸收边拖得比较长']).forEach((l, i) => txt(ctx, l, 540, y0 + i * 24, INK, 12));
  if (direct) {
    txt(ctx, '常见材料（按带隙的类型分）', 540, 372, DIM, 12);
    txt(ctx, `直接带隙：${GAPS.filter((g) => g.kind === 'direct').map((g) => g.name).join('、')}`, 540, 396, CYAN, 12);
    txt(ctx, `间接带隙：${GAPS.filter((g) => g.kind !== 'direct').map((g) => g.name).join('、')}`, 540, 420, AMBER, 12);
    txt(ctx, '发光是它的逆过程：直接带隙发光效率高，LED 用它', 540, 474, DIM, 12);
  }
}

// ---------- 复合发光 ----------
const EM_BOX = { x: 300, y: 100, w: 260, h: 224 }, EM_SPEC = { x: 600, y: 168, w: 230, h: 18 }, EM_X = 600;
// 真实的 LED：[带隙 eV, 名称, 是不是直接带隙]。GaP 是间接带隙，掺氮之后才能发绿光
const LEDS = [[1.42, 'GaAs 红外', true], [1.9, '红光', true], [2.26, 'GaP 绿光（掺氮）', false], [2.76, 'InGaN 蓝光', true], [3.4, 'GaN 紫外', true]];
const emName = (lam, col) => (col ? `${colorName(lam)}光` : lam > 780 ? '红外' : '紫外');
function drawEmit(ctx) {
  const E = st.em, lam = edgeWavelength(E.eg), col = wavelengthColor(lam), t = kit.S.t, p = (t * 0.5) % 1;
  background(ctx, '复合发光 · 本征光吸收的逆过程：电子掉回空穴，发出一个光子');
  // 左：LED。直接带隙发亮，间接带隙暗很多
  const L = { x: 150, y: 196, r: 70 }, bright = E.direct ? 1 : 0.3;
  const g = ctx.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r * (1.5 + 0.08 * Math.sin(t * 3)));
  g.addColorStop(0, col ? rgbCss(col, 0.6 * bright) : 'rgba(191,156,255,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, L.r * 1.8, 0, TAU); ctx.fill();
  ctx.fillStyle = col ? rgbCss(col, 0.3 + 0.65 * bright) : '#16222f'; ctx.beginPath(); ctx.arc(L.x, L.y, L.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(196,211,223,.7)'; ctx.lineWidth = 2; ctx.stroke();
  txt(ctx, col ? colorName(lam) : emName(lam, col), L.x, L.y + 6, !col ? INK : lam < 560 ? WHITE : '#0b1520', 16, 'center', 700);
  txt(ctx, 'LED', L.x, L.y + L.r + 38, INK, 12, 'center', 600);
  // 中：能带图上的复合。电子等着（p < 0.35）→ 落下（0.35 ~ 0.55）→ 光子飞出（0.55 ~ 1）
  const B = EM_BOX, cy = B.y + 40, vy = B.y + 186, ex = B.x + 50, hx = E.direct ? ex : B.x + 205;
  line(ctx, { x: B.x, y: cy }, { x: B.x + B.w, y: cy }, AMBER, 2); line(ctx, { x: B.x, y: vy }, { x: B.x + B.w, y: vy }, CYAN, 2);
  txt(ctx, '导带', B.x - 10, cy + 4, AMBER, 12, 'right', 600); txt(ctx, '价带', B.x - 10, vy + 4, CYAN, 12, 'right', 600);
  line(ctx, { x: B.x + B.w + 10, y: cy }, { x: B.x + B.w + 10, y: vy }, AMBER, 1.4);
  txt(ctx, `E_g = ${trim(E.eg, 2)} eV`, B.x + B.w + 18, (cy + vy) / 2 + 4, AMBER, 13, 'left', 600);
  const fall = clamp((p - 0.35) / 0.2, 0, 1), fly = clamp((p - 0.55) / 0.45, 0, 1);
  if (p < 0.55) {
    const x = ex + (hx - ex) * fall, y = cy + (vy - cy) * fall;
    glowDot(ctx, { x, y }, 6, WHITE, 'rgba(244,247,250,.35)');
    ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(hx, vy, 5.5, 0, TAU); ctx.stroke();
    if (!E.direct && fall > 0 && fall < 1) wave(ctx, x - 40, y + 26, 36, PURPLE);
  }
  if (fly > 0) {
    ctx.save(); ctx.translate(hx, vy); ctx.rotate(Math.atan2(L.y - vy, L.x - hx));
    wave(ctx, 12 + 60 * fly, 0, 44, col ? rgbCss(col) : PURPLE);
    ctx.restore();
  }
  txt(ctx, E.direct ? '导带底的电子直接落到价带顶的空穴上' : '电子先和声子交换动量，再落到空穴上', B.x, B.y + B.h + 26, INK, 12);
  // 左下：考试常用的速算
  txt(ctx, '速算：λ（nm）≈ 1240 ÷ E_g（eV）', 60, 404, INK, 13, 'left', 600);
  txt(ctx, `现在：1240 ÷ ${trim(E.eg, 2)} = ${trim(HC / E.eg, 0)} nm，${emName(lam, col)}${col ? '' : '（看不见）'}`, 60, 430, AMBER, 12);
  txt(ctx, '想要某种颜色，先算出要多大的带隙，再去挑材料、配成分', 60, 456, DIM, 12);
  txt(ctx, '例：550 nm 的绿光需要 E_g ≈ 2.25 eV', 60, 480, DIM, 12);
  // 右：颜色和波长
  txt(ctx, `ħω ≈ E_g = ${trim(E.eg, 2)} eV`, EM_X, 110, AMBER, 13, 'left', 600);
  txt(ctx, `λ = hc/E_g = ${trim(lam, 0)} nm　${emName(lam, col)}${col ? '' : '（看不见）'}`, EM_X, 138, INK, 13);
  const SX = spectrum(ctx, EM_SPEC, 0, 0, 380, 780);
  txt(ctx, '380 nm', EM_SPEC.x, EM_SPEC.y + 36, DIM, 12, 'left'); txt(ctx, '780 nm', EM_SPEC.x + EM_SPEC.w, EM_SPEC.y + 36, DIM, 12, 'right');
  if (col) glowDot(ctx, { x: SX(lam), y: EM_SPEC.y + EM_SPEC.h / 2 }, 6.5, WHITE, 'rgba(244,247,250,.45)');
  txt(ctx, E.direct ? '直接带隙：发光效率高' : '间接带隙：发光弱', EM_X, 240, E.direct ? CYAN : RED, 13, 'left', 600);
  (E.direct ? ['导带底的电子跃迁到价带顶的空能级', '发出能量约等于带隙宽度的光子'] : ['导带底和价带顶的 k 不同', '复合也要声子参与，几率小得多']).forEach((l, i) => txt(ctx, l, EM_X, 266 + i * 24, INK, 12));
  txt(ctx, '几种真实的 LED', EM_X, 336, DIM, 12);
  LEDS.forEach(([g0, name], i) => { const l0 = edgeWavelength(g0), c0 = wavelengthColor(l0), y = 362 + i * 30; glowDot(ctx, { x: EM_X + 10, y: y - 4 }, 6, c0 ? rgbCss(c0) : PURPLE, 'rgba(255,255,255,.15)'); txt(ctx, `${name}　${trim(g0, 2)} eV → ${trim(l0, 0)} nm`, EM_X + 26, y, INK, 12); });
}

// ---------- 有效质量 ----------
const MS_BOX = { x: 96, y: 70, w: 380, h: 280 }, MS_RACE = { x: 520, y: 96, w: 330, h: 176 };
const RACERS = [['si', 'Si'], ['ge', 'Ge'], ['gaas', 'GaAs'], ['free', '自由电子']];
const massOf = (id) => (id === 'free' ? 1 : SEMI.find((m) => m.id === id).mc);
// 拐点上 d²E/dk² = 0，有效质量发散
const massStr = (k) => (Math.abs(Math.cos(k * PI)) < 1e-6 ? '∞' : sci(tbMass(k * PI)));
function drawMass(ctx) {
  const M = st.ms, k = M.k * PI, E = -2 * Math.cos(k), d1 = 2 * Math.sin(k), d2 = 2 * Math.cos(k), m = tbMass(k), sel = SEMI.find((x) => x.id === M.mat);
  background(ctx, '有效质量 · m* = ħ²/(d²E/dk²)：能带弯得越厉害，电子越容易被加速');
  const box = MS_BOX, B = linBox(box, -PI, PI, -2.6, 2.6);
  frame(ctx, box);
  xTicks(ctx, box, B, [-PI, 0, PI], (v) => (v === 0 ? '0' : `${signed(v / PI, 0).replace('+', '')} π/a`));
  yTicks(ctx, box, B, [-2, 0, 2], (v) => (v === 0 ? '0' : `${signed(v, 0)}t`.replace('+', '')));
  plot(ctx, box, B, (q) => -2 * Math.cos(q), CYAN, 2.6);
  [-PI / 2, PI / 2].forEach((q) => line(ctx, { x: B.X(q), y: box.y }, { x: B.X(q), y: box.y + box.h }, 'rgba(255,140,145,.35)', 1, [3, 6]));
  txt(ctx, '拐点', B.X(-PI / 2), box.y + box.h - 10, RED, 12, 'center'); txt(ctx, '拐点', B.X(PI / 2), box.y + box.h - 10, RED, 12, 'center');
  plot(ctx, box, B, (q) => E + d1 * (q - k) + 0.5 * d2 * (q - k) ** 2, AMBER, 1.8, [7, 5]);
  plot(ctx, box, B, (q) => E + d1 * (q - k), 'rgba(244,247,250,.7)', 1.2, [3, 4]);
  glowDot(ctx, { x: B.X(k), y: B.Y(E) }, 7, WHITE, 'rgba(244,247,250,.4)');
  txt(ctx, 'E(k) = −2t·cos ka　琥珀虚线：这一点上最贴合的抛物线　白虚线：切线', box.x, box.y - 12, DIM, 12);
  txt(ctx, `k = ${trim(M.k, 2)} π/a　m* = 1/(2t·cos ka) = ${massStr(M.k)}　（以 ħ²/(ta²) 计）`, box.x, box.y + box.h + 56, AMBER, 13, 'left', 600);
  txt(ctx, d2 > 1e-6 ? '曲率向上（像一个碗）：m* > 0，越弯越小' : d2 < -1e-6 ? '曲率向下（像一个拱）：m* < 0，带顶附近是空穴' : '拐点处 d²E/dk² = 0：m* 发散', box.x, box.y + box.h + 82, INK, 12);
  txt(ctx, sel ? `${sel.name} 里的电子：m* = ${trim(sel.mc, 3)} m₀，迁移率 ${sel.un} cm²/(V·s)` : '真空里的自由电子：m* = m₀', box.x, box.y + box.h + 108, INK, 12);
  // 右：同样的力推一下，位移 ∝ 1/m*
  const R = MS_RACE, prog = M.race;
  txt(ctx, '同样的力推一下：位移 ∝ 1/m*', R.x, R.y - 14, INK, 12, 'left', 600);
  RACERS.forEach(([id, name], i) => {
    const y = R.y + 30 + i * 36, mm = massOf(id), dist = Math.min(1, ((prog * prog) / mm) * 0.067), me = id === M.mat;
    line(ctx, { x: R.x + 160, y }, { x: R.x + R.w, y }, 'rgba(151,184,205,.2)', 1);
    txt(ctx, `${name}　${trim(mm, 3)} m₀`, R.x, y + 4, me ? AMBER : INK, 12, 'left', me ? 600 : 400);
    glowDot(ctx, { x: R.x + 160 + dist * (R.w - 160), y }, 7, me ? AMBER : BLUE, me ? 'rgba(255,202,122,.4)' : 'rgba(140,183,255,.25)');
  });
  txt(ctx, prog >= 1 ? '同样的时间：GaAs 的电子跑得最远，自由电子几乎没动' : prog > 0 ? '跑同样的时间，质量小的走得远' : '点「同样的力推一下」', R.x, R.y + R.h + 28, prog >= 1 ? CYAN : DIM, 12);
  txt(ctx, '有效质量是半导体的基本参量之一', R.x, R.y + R.h + 60, DIM, 12);
}

// ---------- 施主与受主 ----------
const DO_LAT = { x: 50, y: 70, w: 300, h: 290 }, DO_BD = { x: 380, y: 84, w: 180, h: 268 };
const DO_TEXT = {
  donor: ['施主杂质', '在带隙中提供', '带有电子的能级', '略低于导带底', '一般温度下就能', '热激发到导带', '形成 N 型半导体'],
  acceptor: ['受主杂质', '提供空的能级', '价带的电子被激发', '到受主能级', '价带留下许多空穴', '主要靠空穴导电', '形成 P 型半导体']
};
// 二维示意里的原子：奇数行错开半格，相邻两行斜着连一根键
const DO_ATOMS = [];
for (let j = 0; j < 6; j += 1) for (let i = 0; i < 7; i += 1) DO_ATOMS.push({ i, j, x: DO_LAT.x + 30 + i * 40 + (j % 2) * 20, y: DO_LAT.y + 26 + j * 40 });
function dopeState() {
  const D = st.dope, m = SEMI.find((x) => x.id === D.mat), [name, ed, kind] = m.dop[Math.min(D.dop, m.dop.length - 1)], donor = kind === 'donor';
  const frac = donorIonization({ nd: 10 ** D.n, ed, T: D.T, nc300: donor ? m.nc300 : m.nv300, g: donor ? 2 : 4 }).frac;
  return { m, name, ed, donor, frac, pred: hydrogenEd(donor ? m.mdos : m.mvdos, m.eps) };
}
function drawDope(ctx) {
  const D = st.dope, { m, name, ed, donor, frac, pred } = dopeState(), t = kit.S.t, bound = 1 - frac, ic = donor ? '#ff9d7a' : BLUE, sym = name.split(' ')[0];
  background(ctx, '施主与受主 · 掺一点杂质：导电的电子或空穴从哪里来');
  // 左：晶体里的一个杂质原子
  const L = DO_LAT, imp = DO_ATOMS.find((a) => a.i === 3 && a.j === 2) || DO_ATOMS[0];
  txt(ctx, `${m.name} 里掺了 ${name}`, L.x, L.y - 12, INK, 12, 'left', 600);
  ctx.save(); ctx.strokeStyle = 'rgba(196,211,223,.35)'; ctx.lineWidth = 1.6; ctx.beginPath();
  DO_ATOMS.forEach((a) => DO_ATOMS.forEach((b) => { if (a !== b && a.x < b.x && Math.hypot(a.x - b.x, a.y - b.y) < 46) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } }));
  ctx.stroke(); ctx.restore();
  DO_ATOMS.forEach((a) => { if (a !== imp) glowDot(ctx, a, 6, WHITE, 'rgba(244,247,250,.12)'); });
  glowDot(ctx, imp, 10, ic, 'rgba(255,255,255,.2)');
  txt(ctx, sym, imp.x, imp.y + 27, ic, 13, 'center', 700);
  // 束缚在杂质上的电子（或空穴）绕着它转；电离的那部分在晶体里跑。透明度 = 各自的比例
  const th = t * 2.6, ox = imp.x + 36 * Math.cos(th), oy = imp.y - 12 + 16 * Math.sin(th);
  const freeX = 70 + ((t * 70) % 260), freeY = 318 + 6 * Math.sin(t * 5);
  const ring = (x, y, color, alpha) => { ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.stroke(); ctx.restore(); };
  ctx.save(); ctx.globalAlpha = clamp(bound, 0.08, 1); ctx.strokeStyle = 'rgba(151,184,205,.4)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.ellipse(imp.x, imp.y - 12, 36, 16, 0, 0, TAU); ctx.stroke(); ctx.restore();
  if (donor) { ctx.save(); ctx.globalAlpha = clamp(bound, 0.08, 1); glowDot(ctx, { x: ox, y: oy }, 5, CYAN, 'rgba(118,227,209,.35)'); ctx.restore(); ctx.save(); ctx.globalAlpha = clamp(frac, 0, 1); glowDot(ctx, { x: freeX, y: freeY }, 5.5, WHITE, 'rgba(244,247,250,.4)'); ctx.restore(); }
  else { ring(ox, oy, AMBER, bound); ring(freeX, freeY, AMBER, frac); }
  txt(ctx, donor ? `青点：${sym} 比基质原子多出的价电子，绕着杂质转` : `琥珀圈：${sym} 缺一个电子，留下一个空穴`, L.x, L.y + L.h + 10, INK, 12);
  txt(ctx, donor ? '白点：电离后跑进导带的电子' : '下面跑动的琥珀圈：电离后在价带里跑的空穴', L.x, L.y + L.h + 32, DIM, 12);
  // 中：能带图里的杂质能级
  const B = DO_BD, eg = m.eg, Y = (E) => B.y + B.h - ((E + 0.14) / (eg + 0.36)) * B.h, level = donor ? eg - ed : ed;
  ctx.fillStyle = 'rgba(255,202,122,.2)'; ctx.fillRect(B.x, Y(eg + 0.2), B.w, Y(eg) - Y(eg + 0.2));
  ctx.fillStyle = 'rgba(118,227,209,.22)'; ctx.fillRect(B.x, Y(0), B.w, Y(-0.12) - Y(0));
  txt(ctx, '导带', B.x - 10, Y(eg + 0.1) + 4, AMBER, 12, 'right', 600); txt(ctx, '价带', B.x - 10, Y(-0.06) + 4, CYAN, 12, 'right', 600);
  line(ctx, { x: B.x + 10, y: Y(level) }, { x: B.x + B.w - 10, y: Y(level) }, ic, 2, [6, 4]);
  txt(ctx, donor ? '施主能级' : '受主能级', B.x + B.w + 10, Y(level) + 4, ic, 12, 'left', 600);
  // 能级上的电子按「没电离」的比例画实心；进了导带（施主）或留在价带的空穴（受主）画空心圈
  const n = 12, moved = Math.round(n * frac), dotAt = (x, y) => { ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill(); }, ringAt = (x, y, color) => { ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.stroke(); };
  for (let i = 0; i < n; i += 1) {
    const x = B.x + 22 + (i * (B.w - 44)) / (n - 1);
    if (donor) { if (i < n - moved) dotAt(x, Y(level) + 9); else ringAt(x, Y(eg + 0.1), CYAN); }           // 没电离的留在能级上，电离的进了导带
    else if (i < moved) { dotAt(x, Y(level) - 9); ringAt(x, Y(-0.06), AMBER); }                            // 受主：上来一个电子，价带留一个空穴
  }
  line(ctx, { x: B.x + 12, y: Y(0) - 10 }, { x: B.x + 12, y: Y(eg) + 10 }, RED, 1.6, [4, 6]);
  txt(ctx, '×', B.x + 20, (Y(0) + Y(eg)) / 2 + 7, RED, 18, 'left', 700);
  txt(ctx, `E_g = ${trim(eg, 2)} eV`, B.x + 40, (Y(0) + Y(eg)) / 2 + 5, RED, 12, 'left', 600);
  txt(ctx, `${donor ? 'E_d' : 'E_a'} = ${trim(ed * 1000, 0)} meV`, B.x + B.w + 10, Y(level) + 28, AMBER, 13, 'left', 600);
  txt(ctx, `k_BT = ${trim(KB * D.T * 1000, 1)} meV`, B.x + B.w + 10, Y(level) + 52, INK, 12);
  // 右：定义
  DO_TEXT[donor ? 'donor' : 'acceptor'].forEach((l, i) => txt(ctx, l, 690, 110 + i * 26, i === 0 ? ic : INK, 12, 'left', i === 0 ? 700 : 400));
  // 下：类氢估计、电离比例、型
  txt(ctx, `类氢估计：${donor ? 'E_d' : 'E_a'} = 13.6 eV × m*/εr² = ${sci(pred, 3)} eV　实测 ${sym}：${trim(ed, 3)} eV`, 50, 426, INK, 12, 'left', 600);
  txt(ctx, '类氢模型只能估到数量级：介电常数把库仑引力削弱 εr² 倍，有效质量把惯性减小', 50, 450, DIM, 12);
  txt(ctx, `T = ${D.T} K，杂质浓度 ${pow10(Math.round(D.n))} cm⁻³：电离比例 ${pct(frac, 1)}`, 50, 484, AMBER, 13, 'left', 600);
  ctx.fillStyle = 'rgba(151,184,205,.18)'; ctx.fillRect(500, 472, 340, 14);
  ctx.fillStyle = AMBER; ctx.fillRect(500, 472, 340 * clamp(frac, 0, 1), 14);
  txt(ctx, donor ? 'N 型：主要靠施主热激发到导带的电子导电' : 'P 型：主要靠受主在价带中留下的空穴导电', 50, 510, donor ? CYAN : AMBER, 13, 'left', 600);
}

// ---------- 推导闯关（有效质量） ----------
// 群速度 v=(1/ħ)dE/dk；外力做功 dE/dt=F·v；对 v 求导并用准动量定理 ħ·dk/dt=F，
// 得到 dv/dt=[(1/ħ²)d²E/dk²]F，于是 1/m*=(1/ħ²)d²E/dk²。
const DERIVE = {
  title: '有效质量：m* = ħ²/(d²E/dk²)',
  qid: 'semi-derive-mass', concept: '有效质量推导',
  lines: [
    '波包的速度：v = (1/ħ)·dE/dk',
    '外力做功：dE = F·v·dt → dE/dt = F·v',
    '对 v 求时间导数：dv/dt = (1/ħ)·(d²E/dk²)·(dk/dt)',
    '准动量定理：ħ·dk/dt = F',
    '合并：dv/dt = [(1/ħ²)·d²E/dk²]·F → 1/m* = (1/ħ²)·d²E/dk²',
    '带底曲率 > 0 → m* > 0；带顶曲率 < 0 → 空穴；拐点 m* → ∞'
  ],
  steps: [
    { prompt: '把电子看成一个波包，它的群速度是：', options: [
      { t: 'v = (1/ħ)·dE/dk', ok: true, why: '对。波包的群速度是色散关系对 k 的导数除以 ħ；能带越陡，电子跑得越快。' },
      { t: 'v = dE/dk', why: '少了 1/ħ。ħk 才是准动量，群速度是 (1/ħ)∂E/∂k。' },
      { t: 'v = ħk/m₀，和自由电子一样', why: '那是自由电子的速度。晶体里的 E(k) 不是抛物线，速度要由能带的斜率给。' }
    ] },
    { prompt: '外力 F 对电子做功，能量随时间的变化率是：', options: [
      { t: 'dE/dt = F·v', ok: true, why: '对。dt 时间里位移 v·dt，做功 F·v·dt，所以 dE/dt = F·v。' },
      { t: 'dE/dt = F', why: '这是量纲不对的写法：功率是力乘速度，不是力本身。' },
      { t: 'dE/dt = F/k', why: '做功看的是位移，和 k 没有这种关系。' }
    ] },
    { prompt: '对 v = (1/ħ)dE/dk 求时间导数，链式法则给出：', options: [
      { t: 'dv/dt = (1/ħ)·(d²E/dk²)·(dk/dt)', ok: true, why: '对。v 通过 k 随时间变化，先对 k 求导（二阶导），再乘 dk/dt。' },
      { t: 'dv/dt = (1/ħ)·(dE/dk)', why: '这是 v 本身，不是它的时间导数；还要再对 k 求一次导并乘 dk/dt。' },
      { t: 'dv/dt = (d²E/dk²)·(dk/dt)', why: '少了 1/ħ。' }
    ] },
    { prompt: '外力作用下，电子的准动量怎样随时间变？', options: [
      { t: 'ħ·dk/dt = F', ok: true, why: '对。这就是准动量定理，形式和牛顿第二定律一样，只是动量换成 ħk。' },
      { t: 'dk/dt = F/ħ²', why: '多除了一个 ħ：ħ·dk/dt = F，所以 dk/dt = F/ħ。' },
      { t: 'k 不变，只有速度变', why: '外力正是通过改变 k 来改变状态的；k 不变就没有加速度。' }
    ] },
    { prompt: '把 dk/dt = F/ħ 代入 dv/dt 的表达式，得到：', options: [
      { t: 'dv/dt = F·(1/ħ²)·d²E/dk²，所以 1/m* = (1/ħ²)·d²E/dk²', ok: true, why: '对。和牛顿第二定律 dv/dt = F/m 对比，曲率项就扮演了 1/m 的角色。' },
      { t: 'm* = ħ²·d²E/dk²', why: '倒过来了：m* 是曲率的倒数（乘 ħ²），不是曲率本身。' },
      { t: 'm* = F/(dv/dt)，不能再化简', why: '能化简：把 dv/dt 用 d²E/dk² 写出来，F 约掉，m* 只由能带的曲率决定。' }
    ] },
    { prompt: '带顶附近 d²E/dk² < 0，m* < 0。物理上怎么理解？', options: [
      { t: '把少一个电子的满带当成带正电、正质量的空穴', ok: true, why: '对。负质量电子在电场里的行为和正质量正电荷的粒子一样；空穴图像让半导体里的输运计算变得直观。' },
      { t: '电子真的变成了负质量，无法运动', why: 'm* < 0 只是能带曲率的写法；用空穴图像描述，运动完全正常。' },
      { t: '电子的速度方向反了', why: '速度由 dE/dk 给，不因 m* 的符号而反；变的是加速度对外力的响应。' }
    ] }
  ]
};
function drawDerive(ctx) {
  const d = st.dv, spec = DERIVE, last = spec.lines.length - 1;
  const doneLine = d.finished ? last : d.solved ? Math.min(d.step, last) : d.step - 1;
  background(ctx, `推导闯关 · ${spec.title}`);
  for (let i = 0; i <= doneLine && i <= last; i += 1) {
    const newest = i === doneLine;
    txt(ctx, `${i + 1}.  ${spec.lines[i]}`, 44, 62 + i * 27, newest ? CYAN : INK, 14, 'left', newest ? 600 : 400);
  }
  if (doneLine < 0) txt(ctx, '第一步：在右边的三个选项里选一个，推对了就记在这里', 44, 62, DIM, 12);
  // 下方：紧束缚带的曲率与有效质量的符号
  const box = { x: 70, y: 250, w: 740, h: 160 }, B = linBox(box, -PI, PI, -2.5, 2.5);
  txt(ctx, 'E(k) = −2t·cos ka：带底曲率为正，带顶曲率为负', box.x, box.y - 10, INK, 12, 'left', 600);
  frame(ctx, box);
  xTicks(ctx, box, B, [-PI, 0, PI], (v) => (v === 0 ? '0' : `${signed(v / PI, 0).replace('+', '')} π/a`));
  plot(ctx, box, B, (q) => -2 * Math.cos(q), CYAN, 2.4);
  // 带底与带顶各画一条贴合的抛物线
  const par = (q, q0) => -2 * Math.cos(q0) + Math.cos(q0) * (q - q0) ** 2;
  plot(ctx, box, B, (q) => par(q, 0), AMBER, 1.6, [6, 4]);
  plot(ctx, box, B, (q) => par(q, PI), RED, 1.6, [6, 4]);
  glowDot(ctx, { x: B.X(0), y: B.Y(-2) }, 6, WHITE, 'rgba(244,247,250,.3)');
  glowDot(ctx, { x: B.X(PI), y: B.Y(2) }, 6, WHITE, 'rgba(244,247,250,.3)');
  txt(ctx, '带底：m* > 0', B.X(0.35), B.Y(-2.1) + 18, AMBER, 12, 'left', 600);
  txt(ctx, '带顶：m* < 0（空穴）', B.X(0.62), B.Y(2.3), RED, 12, 'left', 600);
  txt(ctx, '琥珀/红色虚线：带底和带顶最贴合的抛物线', box.x, box.y + box.h + 44, DIM, 12);
  if (d.finished) txt(ctx, `推完了${d.dirty ? '（中间选错过，记为待复习）' : '，一次都没选错'}。`, 44, 486, d.dirty ? AMBER : CYAN, 13, 'left', 600);
}
function updateDerivePanel() {
  const d = st.dv, spec = DERIVE, step = spec.steps[d.step];
  $('#smDeriveProgress').textContent = d.finished ? `${spec.lines.length} 步全部推完` : `第 ${d.step + 1} / ${spec.steps.length} 步`;
  $('#smDerivePrompt').textContent = step.prompt;
  // 正确选项的位置随步数轮换，避免「总选第一个」也能过
  const rot = d.step % 3, order = [rot, (rot + 1) % 3, (rot + 2) % 3];
  $('#smDeriveChoices').innerHTML = order.map((i) => {
    const o = step.options[i], cls = d.bad === i ? 'bad' : d.solved && o.ok ? 'ok' : '', off = d.finished || d.solved || d.bad === i ? ' disabled' : '';
    return `<button type="button" class="${cls}" data-sm-choice="${i}"${off}>${o.t}</button>`;
  }).join('');
  const next = $('#smDeriveNext');
  next.classList.toggle('hidden', !d.solved || d.finished);
  next.textContent = d.step >= spec.steps.length - 1 ? '收尾' : '下一步';
  const ex = $('#smDeriveExplain');
  ex.textContent = d.explain || (d.finished ? '' : '选一个答案。选错了会告诉你为什么，可以接着试。');
  ex.classList.toggle('is-ok', d.solved); ex.classList.toggle('is-bad', !d.solved && !!d.explain);
  const fin = $('#smDeriveDone');
  fin.classList.toggle('hidden', !d.finished);
  fin.classList.toggle('ok', d.finished && !d.dirty); fin.classList.toggle('bad', d.finished && d.dirty);
  $('#smDeriveDoneText').textContent = d.finished ? `你把这条推导走了一遍${d.dirty ? '，中途有选错的地方，记为待复习' : '，一次都没有选错'}。` : '';
}
function deriveChoose(i) {
  const d = st.dv, opt = DERIVE.steps[d.step]?.options[i];
  if (!opt || d.solved || d.finished || d.bad === i) return;
  if (opt.ok) { d.solved = true; d.explain = opt.why; } else { d.dirty = true; d.bad = i; d.explain = opt.why; }
  kit.apply(true);
}
function deriveNext() {
  const d = st.dv;
  if (!d.solved || d.finished) return;
  if (d.step >= DERIVE.steps.length - 1) { d.finished = true; addQuizRecord(DERIVE.qid, DERIVE.concept, !d.dirty); }
  else d.step += 1;
  d.solved = false; d.bad = null; d.explain = '';
  kit.apply(true);
}
function deriveRestart() {
  Object.assign(st.dv, { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false });
  kit.apply(true);
}

// ---------- 总调度 ----------
const MODES = { solid: drawSolid, absorb: drawAbsorb, indirect: drawIndirect, emit: drawEmit, mass: drawMass, dope: drawDope, derive: drawDerive };
const TITLES = {
  solid: ['能带结构与导电性 · 导体、绝缘体、半导体', '点一种材料，看两条带里各有多少电子；再拖动上面那条带改禁带、拖动温度看热激发。'],
  absorb: ['本征光吸收 · ħω ≥ E_g 才被吸收', '在光谱条上左右拖动光子的波长：比吸收限短的光被吸收，在导带里留下一个电子、价带里留下一个空穴。'],
  indirect: ['直接与间接带隙 · 光子出能量，声子出动量', '换材料、调光子能量。把「声子来帮忙」关掉，看间接带隙的电子卡在哪里。'],
  emit: ['复合发光 · 带隙决定 LED 的颜色', '拖动带隙，LED 换颜色；再关掉「直接带隙」，看发光为什么变弱。'],
  mass: ['有效质量 · 曲率决定质量', '在带底和带顶之间拖动 k，读出 m*；再选一种材料，点「同样的力推一下」。'],
  dope: ['施主与受主 · N 型和 P 型', '换施主、受主杂质，再把温度从室温拉到很低：看杂质上的电子什么时候被冻住。'],
  derive: ['推导闯关 · 有效质量自己推', '六步从群速度和准动量定理推出 1/m* = (1/ħ²)d²E/dk²，再看带底、带顶和拐点分别意味着什么。每一步三个选项。']
};
const NOTES_OF = { solid: ['c5-01', 'c5-02', 'c5-05'], absorb: ['c5-03'], indirect: ['c5-04'], emit: ['c5-06'], mass: ['c5-07'], dope: ['c5-08'], derive: ['c5-07'] };
const DEFAULTS = {
  solid: { preset: 'si', eg: 1.12, T: 300 }, abs: { mat: 'si', lg: 3 }, ind: { mat: 'gaas', e: 1.6, phonon: true, full: false }, em: { eg: 1.9, direct: true },
  ms: { mat: 'si', k: 0.3, race: 0 }, dope: { mat: 'si', dop: 0, T: 300, n: 16 },
  dv: { step: 0, solved: false, dirty: false, bad: null, explain: '', finished: false }
};
const ACT_MODE = { solid: 'solid', absorb: 'absorb', indirect: 'indirect', emit: 'emit', mass: 'mass', dope: 'dope', derive: 'derive' };
function overlayText(m) {
  if (m === 'solid') { const d = solidState(); return `${d.kind}　E_g = ${trim(d.eg, 2)} eV`; }
  if (m === 'absorb') { const a = absState(); return a.ok ? `吸收　ħω = ${trim(a.e, 2)} eV` : `不吸收　ħω = ${trim(a.e, 2)} eV`; }
  if (m === 'indirect') { const d = indState(); return d.ok ? '可以跃迁' : d.direct ? '能量不够' : '需要声子'; }
  if (m === 'emit') return `λ = ${trim(edgeWavelength(st.em.eg), 0)} nm`;
  if (m === 'mass') return `m* = ${massStr(st.ms.k)}`;
  if (m === 'derive') return st.dv.finished ? '推完了' : `${Math.min(st.dv.step + 1, DERIVE.steps.length)} / ${DERIVE.steps.length} 步`;
  return `电离 ${pct(dopeState().frac, 1)}`;
}
function syncInputs() {
  const v = (id, x) => { const el = $(id); if (el && el.value !== String(x)) el.value = String(x); };
  const c = (id, x) => { const el = $(id); if (el) el.checked = Boolean(x); };
  v('#smSolidEg', st.solid.eg.toFixed(2)); v('#smSolidT', st.solid.T);
  v('#smAbsMat', st.abs.mat); v('#smAbsLam', st.abs.lg.toFixed(3));
  v('#smIndMat', st.ind.mat); v('#smIndE', st.ind.e.toFixed(2)); c('#smIndPhonon', st.ind.phonon); c('#smIndFull', st.ind.full);
  v('#smEmEg', st.em.eg.toFixed(2)); c('#smEmDirect', st.em.direct);
  v('#smMsMat', st.ms.mat); v('#smMsK', st.ms.k.toFixed(2));
  const sel = SEMI.find((x) => x.id === st.dope.mat), host = $('#smDoDop');
  if (host && host.options.length !== sel.dop.length) { host.innerHTML = sel.dop.map((d, i) => `<option value="${i}">${d[0]}（${trim(d[1] * 1000, 0)} meV）</option>`).join(''); }
  v('#smDoMat', st.dope.mat); v('#smDoDop', Math.min(st.dope.dop, sel.dop.length - 1)); v('#smDoT', st.dope.T); v('#smDoN', st.dope.n.toFixed(2));
  $$('#semiView [data-sm-solid]').forEach((b) => b.classList.toggle('active', b.dataset.smSolid === st.solid.preset));
  $$('#semiView [data-sm-led]').forEach((b) => b.classList.toggle('active', Math.abs(Number(b.dataset.smLed) - st.em.eg) < 0.005));
}
function updatePanels(mode) {
  syncInputs();
  if (mode === 'solid') {
    const d = solidState(), P = d.P, on = ['li', 'mg', 'na'].includes(st.solid.preset);
    $('#smSolidFacts').innerHTML = factRow('材料', P.name) + factRow('每个原胞的价电子', String(P.n)) + factRow('禁带宽度 E_g', d.eg < -0.05 ? `两条带交叠 ${trim(-d.eg, 2)} eV` : `${trim(d.eg, 2)} eV`)
      + factRow('分类', d.kind) + factRow('电阻率（估算）', `${rhoStr(d.rho)} Ω·m`) + factRow(on ? '导电的带' : 'T = 600 K 时', on ? `带 1 ${pct(d.f.occ[0], 0)}，带 2 ${pct(d.f.occ[1], 0)}：都没填满` : `${rhoStr(intrinsicRho(d.eg, 600))} Ω·m`);
    $('#smSolidEgOut').textContent = `${trim(st.solid.eg, 2)} eV`; $('#smSolidTOut').textContent = `${st.solid.T} K`;
  } else if (mode === 'absorb') {
    const a = absState();
    $('#smAbsFacts').innerHTML = factRow('材料', a.m.name) + factRow('带隙 E_g', `${trim(a.m.eg, 2)} eV`) + factRow('本征吸收限 λ₀ = hc/E_g', `${trim(a.edge, 0)} nm`)
      + factRow('光子', `λ = ${a.lam >= 1000 ? `${trim(a.lam / 1000, 2)} μm` : `${trim(a.lam, 0)} nm`}，ħω = ${trim(a.e, 3)} eV`) + factRow('结论', a.ok ? 'ħω ≥ E_g：吸收' : 'ħω < E_g：不吸收');
    $('#smAbsLamOut').textContent = `${a.lam >= 1000 ? `${trim(a.lam / 1000, 2)} μm` : `${trim(a.lam, 0)} nm`}（${trim(a.e, 2)} eV）`;
  } else if (mode === 'indirect') {
    const d = indState(), I = st.ind;
    $('#smIndFacts').innerHTML = factRow('材料', d.m.name) + factRow('类型', d.direct ? '直接带隙（竖直跃迁）' : '间接带隙（非竖直跃迁）') + factRow('带隙 E_g', `${trim(d.m.eg, 2)} eV`)
      + (d.direct ? '' : factRow('声子能量 ħΩ', `${trim(d.m.phonon * 1000, 0)} meV`)) + factRow('光子 ħω', `${trim(I.e, 2)} eV`) + factRow('结论', d.ok ? '可以跃迁' : d.direct ? '能量不够' : I.phonon ? '能量不够' : '没有声子，到不了导带底');
    $('#smIndEOut').textContent = `${trim(I.e, 2)} eV`;
  } else if (mode === 'emit') {
    const lam = edgeWavelength(st.em.eg), col = wavelengthColor(lam);
    $('#smEmFacts').innerHTML = factRow('带隙 E_g', `${trim(st.em.eg, 2)} eV`) + factRow('光子能量 ħω ≈ E_g', `${trim(st.em.eg, 2)} eV`) + factRow('波长 λ = hc/E_g', `${trim(lam, 0)} nm`)
      + factRow('颜色', col ? `${colorName(lam)}光` : lam > 780 ? '红外（看不见）' : '紫外（看不见）') + factRow('发光效率', st.em.direct ? '直接带隙：高' : '间接带隙：低，要声子参与');
    $('#smEmEgOut').textContent = `${trim(st.em.eg, 2)} eV`;
  } else if (mode === 'mass') {
    const m = tbMass(st.ms.k * PI), sel = SEMI.find((x) => x.id === st.ms.mat);
    $('#smMsFacts').innerHTML = factRow('k', `${trim(st.ms.k, 2)} π/a`) + factRow('m*（以 ħ²/(ta²) 计）', massStr(st.ms.k)) + factRow('曲率 d²E/dk²', Math.abs(Math.cos(st.ms.k * PI)) < 1e-6 ? '0（拐点）' : sci(1 / m))
      + (sel ? factRow(`${sel.name} 里的电子`, `m* = ${trim(sel.mc, 3)} m₀，迁移率 ${sel.un} cm²/(V·s)`) : factRow('真空里的自由电子', 'm* = m₀'));
    $('#smMsKOut').textContent = `${trim(st.ms.k, 2)} π/a　m* = ${massStr(st.ms.k)}`;
  } else if (mode === 'derive') {
    updateDerivePanel();
  } else if (mode === 'dope') {
    const d = dopeState();
    $('#smDopeFacts').innerHTML = factRow('晶体', d.m.name) + factRow('杂质', d.name) + factRow('型', d.donor ? '施主 → N 型（电子导电）' : '受主 → P 型（空穴导电）')
      + factRow('电离能（实测）', `${trim(d.ed * 1000, 0)} meV`) + factRow('类氢估计 13.6·m*/εr²', `${sci(d.pred, 3)} eV`) + factRow('k_BT', `${trim(KB * st.dope.T * 1000, 1)} meV`) + factRow('电离比例', pct(d.frac, 1));
    $('#smDoTOut').textContent = `${st.dope.T} K　k_BT = ${trim(KB * st.dope.T * 1000, 1)} meV`; $('#smDoNOut').textContent = `${pow10(Math.round(st.dope.n))} cm⁻³`;
  }
}
let kit = null;
export function setSemiMode(mode) { if (kit) kit.setMode(mode); }
export function refreshSemiLayout() { if (kit) kit.refresh(); }
export function setSemiActive(on) { if (kit) kit.setActive(on); }

export function initSemiLab() {
  kit = createLab({
    section: $('#semiView'), attr: 'data-sm', canvasId: 'semiCanvas', modes: MODES, titles: TITLES, notesOf: (m) => NOTES_OF[m] || [], overlayText, updatePanels,
    animate: (m, dt) => {
      if (m === 'mass' && st.ms.race > 0) st.ms.race = Math.min(1, st.ms.race + dt / 1.8);
      return m === 'absorb' || m === 'emit' || m === 'dope' || (m === 'mass' && st.ms.race > 0 && st.ms.race < 1);
    },
    onReset: () => { Object.keys(st).forEach((k) => Object.assign(st[k], JSON.parse(JSON.stringify(DEFAULTS[k])))); }
  });
  kit.init();
  const only = (mode, hit) => (pt) => (kit.S.mode === mode ? hit(pt) : null);
  kit.draggers.push(
    // 上下拖动带 2，改禁带宽度
    only('solid', (pt) => {
      const S = st.solid, Yb = (E) => SO_BANDS.y + SO_BANDS.h - ((E + 0.25) / (2.65 + Math.max(S.eg, 0))) * SO_BANDS.h, y = Yb(1 + S.eg + 0.5);
      if (pt.x < SO_BANDS.x + 60 || pt.x > SO_BANDS.x + SO_BANDS.w + 20 || Math.abs(pt.y - y) > 34) return null;
      return (() => { let prev = null; return (p) => { if (prev) S.eg = +clamp(S.eg + ((prev.y - p.y) * (2.65 + Math.max(S.eg, 0))) / SO_BANDS.h, -0.3, 10).toFixed(2); prev = p; }; })();
    }),
    // 在光谱条上左右拖动，改光子波长
    only('absorb', (pt) => (pt.y > AB_SPEC.y - 30 && pt.y < AB_SPEC.y + AB_SPEC.h + 30 ? (p) => { st.abs.lg = +clamp(2 + ((p.x - AB_SPEC.x) / AB_SPEC.w) * 3, 2.3, 4.3).toFixed(3); } : null)),
    // 在能带曲线上拖动 k
    only('mass', (pt) => (inside(pt, MS_BOX, 14) ? (p) => { st.ms.k = +clamp(linBox(MS_BOX, -PI, PI, 0, 1).inv(p.x) / PI, -0.95, 0.95).toFixed(2); } : null))
  );
  kit.bindBtn('#semiView [data-sm-solid]', (b) => { st.solid.preset = b.dataset.smSolid; st.solid.eg = SOLIDS[b.dataset.smSolid].eg; });
  kit.bind('#smSolidEg', (el) => { st.solid.eg = Number(el.value); });
  kit.bind('#smSolidT', (el) => { st.solid.T = Number(el.value); });
  kit.bind('#smAbsMat', (el) => { st.abs.mat = el.value; }, 'change');
  kit.bind('#smAbsLam', (el) => { st.abs.lg = Number(el.value); });
  kit.bind('#smIndMat', (el) => { st.ind.mat = el.value; }, 'change');
  kit.bind('#smIndE', (el) => { st.ind.e = Number(el.value); });
  kit.bind('#smIndPhonon', (el) => { st.ind.phonon = el.checked; }, 'change');
  kit.bind('#smIndFull', (el) => { st.ind.full = el.checked; }, 'change');
  kit.bind('#smEmEg', (el) => { st.em.eg = Number(el.value); });
  kit.bind('#smEmDirect', (el) => { st.em.direct = el.checked; }, 'change');
  kit.bindBtn('#semiView [data-sm-led]', (b) => { const g0 = Number(b.dataset.smLed); Object.assign(st.em, { eg: g0, direct: (LEDS.find((l) => Math.abs(l[0] - g0) < 0.005) || [0, '', true])[2] }); });
  kit.bind('#smMsMat', (el) => { st.ms.mat = el.value; }, 'change');
  kit.bind('#smMsK', (el) => { st.ms.k = Number(el.value); });
  kit.bind('#smMsPush', () => { st.ms.race = 0.001; }, 'click');
  kit.bind('#smDoMat', (el) => { st.dope.mat = el.value; st.dope.dop = 0; }, 'change');
  kit.bind('#smDoDop', (el) => { st.dope.dop = Number(el.value); }, 'change');
  kit.bind('#smDoT', (el) => { st.dope.T = Number(el.value); });
  kit.bind('#smDoN', (el) => { st.dope.n = Number(el.value); });
  // 推导闯关
  kit.q('#smDeriveChoices').addEventListener('click', (e) => { const b = e.target.closest('[data-sm-choice]'); if (b) deriveChoose(Number(b.dataset.smChoice)); });
  kit.q('#smDeriveNext').addEventListener('click', deriveNext);
  kit.q('#smDeriveRestart').addEventListener('click', deriveRestart);
}

// 「→ 去验证」动线：把页面调到题目对应的状态，返回要滚到的画布 id
export function goSemi(act) {
  const preset = (p, T = 300) => Object.assign(st.solid, { preset: p, eg: SOLIDS[p].eg, T });
  const ind = (mat, e, phonon = true) => Object.assign(st.ind, { mat, e, phonon });
  const emit = (eg, direct = true) => Object.assign(st.em, { eg, direct });
  const mass = (mat, k) => Object.assign(st.ms, { mat, k, race: mat === 'gaas' ? 0.001 : 0 });
  const dope = (mat, dop, T = 300) => Object.assign(st.dope, { mat, dop, T, n: 16 });
  if (act === 'semi-solid') preset('si');
  else if (act === 'semi-solid-li') preset('li'); else if (act === 'semi-solid-mg') preset('mg'); else if (act === 'semi-solid-na') preset('na');
  else if (act === 'semi-solid-nacl') preset('nacl'); else if (act === 'semi-solid-sn') preset('sn'); else if (act === 'semi-solid-hot') preset('si', 600);
  else if (act === 'semi-absorb') Object.assign(st.abs, { mat: 'si', lg: 3 });
  else if (act === 'semi-absorb-edge') Object.assign(st.abs, { mat: 'si', lg: +lg(1107).toFixed(3) });
  else if (act === 'semi-absorb-ir') Object.assign(st.abs, { mat: 'si', lg: 3.5 });
  else if (act === 'semi-absorb-gaas') Object.assign(st.abs, { mat: 'gaas', lg: 2.929 });
  else if (act === 'semi-indirect') ind('gaas', 1.6);
  else if (act === 'semi-indirect-si') ind('si', 1.6);
  else if (act === 'semi-indirect-si-nophonon') ind('si', 1.2, false);
  else if (act === 'semi-indirect-edge') ind('si', 1.13);
  else if (act === 'semi-indirect-ge') ind('ge', 0.8);
  else if (act === 'semi-emit') emit(1.9);
  else if (act === 'semi-emit-ir') emit(1.42); else if (act === 'semi-emit-indirect') emit(2.26, false);
  else if (act === 'semi-emit-blue') emit(2.76); else if (act === 'semi-emit-uv') emit(3.4);
  else if (act === 'semi-derive') deriveRestart();
  else if (act === 'semi-mass') mass('si', 0.3);
  else if (act === 'semi-mass-inflection') mass('si', 0.5); else if (act === 'semi-mass-top') mass('si', 0.9);
  else if (act === 'semi-mass-gaas') mass('gaas', 0.2); else if (act === 'semi-mass-free') mass('free', 0.3);
  else if (act === 'semi-dope') dope('si', 0);
  else if (act === 'semi-dope-cold') dope('si', 0, 60); else if (act === 'semi-dope-boron') dope('si', 2);
  else if (act === 'semi-dope-ge') dope('ge', 0); else if (act === 'semi-dope-gaas') dope('gaas', 1);
  const seg = act.slice(5).split('-')[0];   // 动作名可能带后缀：semi-absorb-edge、semi-mass-inflection……
  kit.setMode(ACT_MODE[seg] || 'solid');
  return 'semiCanvas';
}
