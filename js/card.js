// 配速資訊：影片疊圖與靜態圖片共用
import { fmtPace, fmtTime, fmtKm } from './stats.js';
import { makeCanvas } from './terrain.js';
import { CHARS } from '../vendor/fonts/chars.js';
import { CREDITS } from './tiles.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const num = (t, px) => `${t.numWeight} ${px}px ${t.num}, ${t.zh}`;
const zh = (t, px) => `${t.zhWeight} ${px}px ${t.zh}`;

function text(ctx, s, x, y, { font, color, align = 'left', halo, base = 'alphabetic', max }) {
  ctx.font = font; ctx.textAlign = align; ctx.textBaseline = base;
  if (max) while (ctx.measureText(s).width > max && s.length > 2) s = s.replace(/…$/, '').slice(0, -1) + '…';
  if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = Math.max(3, parseFloat(font.split(' ')[1]) * 0.16); ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
  return ctx.measureText(s).width;
}

/** 標題含有內建字型沒有的字時，整行改用系統字型，避免一行混兩種字 */
const titleFont = (t, px, s) => ([...s].every((c) => c.charCodeAt(0) < 256 || CHARS.includes(c)) ? zh(t, px) : `700 ${px}px "PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif`);

/** 決定欄數與列高 */
export function gridOf(n, w, h, { ideal, max, hard, minCol }) {
  let g;
  for (let cols = 1; cols <= 3 && (cols === 1 || w / cols >= minCol); cols++) {
    const rows = Math.ceil(n / cols), rowH = Math.min(max, h / rows);
    g = { cols, rows, rowH };
    if (rowH >= ideal) break;
  }
  if (g.rowH < hard) { g.rowH = hard; g.rows = Math.floor(h / hard); }
  return g;
}

function bar(ctx, t, x, y, w, h, color, seed, partial) {
  if (w < 1) return;
  const r = rng(seed * 7919 + 13);
  ctx.save(); ctx.fillStyle = color;
  if (t.id === 'hand') {
    const j = () => (r() - 0.5) * h * 0.14;
    const p = new Path2D(); p.moveTo(x + j(), y + j());
    for (let i = 1; i <= 6; i++) p.lineTo(x + w * i / 6 + (i === 6 ? j() : 0), y + j());
    p.lineTo(x + w + j(), y + h + j());
    for (let i = 5; i >= 0; i--) p.lineTo(x + w * i / 6, y + h + j());
    p.closePath(); ctx.globalAlpha *= partial ? 0.45 : 0.82; ctx.fill(p); ctx.globalAlpha = 1;
    ctx.save(); ctx.clip(p); ctx.strokeStyle = 'rgba(58,44,37,.28)'; ctx.lineWidth = Math.max(1, h * 0.05);
    for (let k = -h; k < w; k += h * 0.34) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); ctx.stroke(); }
    ctx.restore(); ctx.strokeStyle = t.text; ctx.lineWidth = Math.max(1.4, h * 0.07); ctx.stroke(p);
  } else if (t.id === 'cyber') {
    const s = Math.min(h * 0.5, w * 0.5);
    ctx.shadowColor = color; ctx.shadowBlur = h * 0.55; ctx.globalAlpha *= partial ? 0.5 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - s, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(8,3,24,.35)'; for (let k = h * 0.9; k < w - s; k += h * 0.9) ctx.fillRect(x + k, y, Math.max(1, h * 0.09), h);
  } else if (t.id === 'waste') {
    ctx.globalAlpha *= partial ? 0.55 : 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w - r() * h * 0.3, y);
    for (let i = 1; i < 5; i++) ctx.lineTo(x + Math.max(0, w - r() * h * 0.45), y + h * i / 5);
    ctx.lineTo(x + w - r() * h * 0.2, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill(); ctx.clip();
    ctx.fillStyle = 'rgba(20,10,5,.30)'; for (let i = 0; i < w / 9; i++) ctx.fillRect(x + r() * w, y + r() * h, 1 + r() * 7, 1 + r() * 3);
  } else {
    ctx.globalAlpha *= partial ? 0.5 : 1; ctx.beginPath(); ctx.roundRect(x, y, w, h, [0, Math.min(h / 2, w), Math.min(h / 2, w), 0]); ctx.fill();
  }
  ctx.restore();
}

/** upto：目前跑到第幾公里（含小數）；靜態圖用 Infinity */
export function drawSplits(ctx, t, splits, box, g, { upto = Infinity, halo } = {}) {
  const cap = g.cols * g.rows;
  const cur = Math.min(splits.length, Math.floor(upto) + 1);
  const from = splits.length > cap ? clamp(cur - cap, 0, splits.length - cap) : 0;
  const gap = g.cols > 1 ? Math.max(24, box.w * 0.035) : 0, cw = (box.w - gap * (g.cols - 1)) / g.cols;
  const fs = Math.min(g.rowH * 0.66, 50, cw * 0.112), bh = g.rowH * 0.56;
  ctx.font = num(t, fs);
  const lw = ctx.measureText('00').width + fs * 0.38, pw = ctx.measureText('00:00').width + fs * 0.15;
  splits.slice(from, from + cap).forEach((s, i) => {
    const x = box.x + Math.floor(i / g.rows) * (cw + gap), cy = box.y + (i % g.rows + 0.5) * g.rowH;
    const k = s.km - 1, len = s.meters / 1000, p = clamp((upto - k) / len, 0, 1), done = upto >= k + len - 1e-6;
    const live = p > 0, small = !s.full;
    ctx.globalAlpha = live ? 1 : 0.38;
    text(ctx, small ? (s.meters / 1000).toFixed(2).replace(/^0/, '') : String(s.km), x + lw - fs * 0.38, cy + fs * 0.35, { font: num(t, small ? fs * 0.74 : fs), color: s.best && done ? t.best : halo ? t.text : t.sub, align: 'right', halo });
    ctx.globalAlpha = 1;
    const bx = x + lw, bw = cw - lw - pw;
    ctx.fillStyle = t.trough; ctx.fillRect(bx, cy - bh / 2, bw, bh);
    bar(ctx, t, bx, cy - bh / 2, bw * s.ratio * (1 - (1 - p) ** 2), bh, s.best && done ? t.best : t.bar, s.km, small);
    if (done) text(ctx, fmtPace(s.pace), x + cw, cy + fs * 0.35, { font: num(t, fs), color: s.best ? t.best : t.text, align: 'right', halo });
  });
}

function drawStats(ctx, t, items, x, y, w, px, halo) {
  // 依內容寬度分配三欄，長時間（1:52:03）才不會擠到隔壁
  const measure = (p) => items.map((s) => { ctx.font = num(t, p); const a = ctx.measureText(s.value).width; ctx.font = num(t, p * 0.42); return a + (s.unit ? ctx.measureText(s.unit).width + p * 0.1 : 0); });
  let ws = measure(px); const gap = px * 0.42;
  while (ws.reduce((a, b) => a + b, 0) + gap * 2 > w && px > 20) { px *= 0.95; ws = measure(px); }
  const spare = (w - ws.reduce((a, b) => a + b, 0)) / 2;
  let cx = x;
  items.forEach((s, i) => {
    text(ctx, s.label, cx, y + px * 0.34, { font: zh(t, px * 0.34), color: halo ? t.text : t.sub, halo });
    const vw = text(ctx, s.value, cx, y + px * 1.24, { font: num(t, px), color: t.text, halo });
    if (s.unit) text(ctx, s.unit, cx + vw + px * 0.1, y + px * 1.24, { font: num(t, px * 0.42), color: halo ? t.text : t.sub, halo });
    cx += ws[i] + spare;
  });
  return px * 1.4;
}

const statItems = (st, basis, m = st.total, sec = st.time) => [
  { label: '總里程', value: fmtKm(m), unit: 'KM' },
  { label: basis === 'elapsed' ? '總時間' : '移動時間', value: fmtTime(sec) },
  { label: '平均配速', value: m > 20 ? fmtPace(sec / (m / 1000)) : '--', unit: '/KM' },
];
function secAt(st, m) {
  let s = 0, d = 0;
  for (const k of st.splits) { const p = clamp((m - d) / k.meters, 0, 1); s += k.sec * p; d += k.meters; if (p < 1) return s; }
  return m >= st.total - 1 ? st.time : s;
}

function panel(ctx, t, x, y, w, h) {
  ctx.save(); ctx.fillStyle = t.panel; ctx.beginPath();
  if (t.id === 'cyber') {
    const c = 26; ctx.moveTo(x, y); ctx.lineTo(x + w - c, y); ctx.lineTo(x + w, y + c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + c, y + h); ctx.lineTo(x, y + h - c); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = t.edge; ctx.lineWidth = 2; ctx.stroke();
  } else if (t.id === 'hand') {
    const r = rng(5), j = () => (r() - 0.5) * 7;
    const P = []; for (let i = 0; i <= 12; i++) P.push([x + w * i / 12, y + j()]); for (let i = 1; i <= 8; i++) P.push([x + w + j(), y + h * i / 8]); for (let i = 11; i >= 0; i--) P.push([x + w * i / 12, y + h + j()]); for (let i = 7; i > 0; i--) P.push([x + j(), y + h * i / 8]);
    P.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fill(); ctx.strokeStyle = t.text; ctx.lineWidth = 3; ctx.stroke();
  } else if (t.id === 'waste') {
    ctx.rect(x, y, w, h); ctx.fill(); hazard(ctx, t, x, y, w, 12);
  } else { ctx.roundRect(x, y, w, h, 18); ctx.fill(); }
  ctx.restore();
}
function hazard(ctx, t, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = t.track; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#1b120c';
  for (let k = -h; k < w; k += h * 3) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); ctx.lineTo(x + k + h * 2.4, y); ctx.lineTo(x + k + h * 1.4, y + h); ctx.fill(); }
  ctx.restore();
}

export function credits(theme) {
  return theme.sat ? [CREDITS.sat, CREDITS.dem] : [CREDITS.osm, CREDITS.dem];
}
export function drawCredits(ctx, t, W, H) {
  const u = Math.min(W, H) / 1080, px = 15.5 * u, lines = W > H ? [credits(t).join('  ·  ')] : credits(t);
  lines.forEach((s, i) => text(ctx, s, 24 * u, H - (18 + (lines.length - 1 - i) * 21) * u, { font: `500 ${px}px Arial, sans-serif`, color: t.text, halo: t.halo }));
}

/** 影片版面：地圖可用區與配速面板（以 1080 短邊為基準） */
export function videoLayout(W, H, withPace, n) {
  const u = Math.min(W, H) / 1080, tall = H > W;
  const S = (r) => ({ x: r[0] * u, y: r[1] * u, w: r[2] * u, h: r[3] * u });
  if (!withPace) return { rect: S(tall ? [50, 250, 980, 1320] : [80, 60, 1760, 940]) };
  if (tall) { // 下緣保留約 330px 給 IG / Shorts 的介面
    const h = n > 21 ? 590 : n > 6 ? 500 : 420, y = 1590 - h;
    return { rect: S([50, 210, 980, y - 250]), panel: [40, y, 1000, h], u };
  }
  return { rect: S([50, 60, 1180, 940]), panel: [1270, 60, 600, Math.min(940, 230 + n * 72)], u };
}

export function drawOverlay(ctx, t, st, { layout, title, basis, km }) {
  const [x, y, w, h] = layout.panel, tall = w > h, pad = 34;
  ctx.save(); ctx.scale(layout.u, layout.u);
  panel(ctx, t, x, y, w, h);
  let cy = y + (t.id === 'waste' ? 34 : 24);
  if (title) { text(ctx, title, x + pad, cy + 28, { font: titleFont(t, 28, title), color: t.text, max: w - pad * 2 }); cy += 46; }
  const m = Math.min(st.total, km * 1000), done = m >= st.total - 1;
  cy += drawStats(ctx, t, statItems(st, basis, m, done ? st.time : secAt(st, m)), x + pad, cy, w - pad * 2, tall ? 74 : 66) + (tall ? 12 : 26);
  const box = { x: x + pad, y: cy, w: w - pad * 2, h: y + h - cy - 22 };
  const g = tall ? gridOf(st.splits.length, box.w, box.h, { ideal: 42, max: 66, hard: 27, minCol: 290 })
    : gridOf(st.splits.length, box.w, box.h, { ideal: 34, max: 72, hard: 27, minCol: 250 });
  drawSplits(ctx, t, st.splits, box, g, { upto: km });
  ctx.restore();
}

function drawShape(ctx, t, route, box, halo) {
  const { x0, x1, y0, y1 } = route.bbox, s = Math.min(box.w / Math.max(1e-9, x1 - x0), box.h / Math.max(1e-9, y1 - y0));
  const ox = box.x + (box.w - (x1 - x0) * s) / 2, oy = box.y + (box.h - (y1 - y0) * s) / 2;
  const P = (i) => [ox + (route.mx[i] - x0) * s, oy + (route.my[i] - y0) * s];
  const line = (col, lw) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); let on = false;
    for (let i = 0; i < route.n; i++) { if (route.hidden[i]) { on = false; continue; } const p = P(i); if (on) ctx.lineTo(...p); else ctx.moveTo(...p); on = true; }
    ctx.stroke();
  };
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  if (halo) line(halo, 18);
  if (t.glow) { ctx.shadowColor = t.glowColor; ctx.shadowBlur = 26; }
  line(t.track, 8); ctx.shadowBlur = 0;
  const vis = [...route.hidden.keys()].filter((i) => !route.hidden[i]);
  for (const [i, fill] of [[vis[0], t.text], [vis[vis.length - 1], t.track]]) { const p = P(i); ctx.beginPath(); ctx.arc(...p, 12, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = t.id === 'hand' ? t.text : '#12100e'; ctx.stroke(); }
  ctx.restore();
}

function backdrop(ctx, t, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  const c = t.id === 'waste' ? ['#4a3020', '#1f140d'] : t.bg; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(3);
  if (t.id === 'hand') for (let i = 0; i < 6000; i++) { ctx.strokeStyle = r() > 0.5 ? 'rgba(96,72,50,.07)' : 'rgba(255,253,245,.25)'; const x = r() * W, y = r() * H, a = r() * 6.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); ctx.stroke(); }
  if (t.id === 'cyber') { ctx.strokeStyle = 'rgba(176,75,255,.14)'; ctx.lineWidth = 1.5; for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  if (t.id === 'waste') { for (let i = 0; i < 9000; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,.20)' : 'rgba(255,205,140,.05)'; ctx.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 4); } hazard(ctx, t, 0, 0, W, 30); hazard(ctx, t, 0, H - 30, W, 30); }
}

/** 靜態配速圖。transparent 時去背，並裁到內容高度 */
export function renderCard({ theme: t, stats: st, route, title, date, basis, tall, transparent }) {
  const n = st.splits.length, W = tall ? 1080 : 1920, M = transparent ? 44 : 84;
  const opts = tall ? { ideal: 58, max: 84, hard: 36, minCol: 290 } : { ideal: 50, max: 88, hard: 36, minCol: 270 };
  let H = tall ? 1920 : 1080;
  const halo = transparent ? t.halo : null;
  const colX = tall ? M : 960, colW = tall ? W - M * 2 : W - 960 - M;
  const maxH = tall ? (transparent ? 1100 : 1130) : H - M * 2;
  const g = gridOf(n, colW, maxH, opts), splitsH = g.rows * g.rowH;
  const headH = 118, statH = tall ? 175 : 150, shapeT = 400;
  if (transparent && tall) H = M * 2 + headH + shapeT + 40 + statH + splitsH;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  if (!transparent) backdrop(ctx, t, W, H);
  const leftW = tall ? W - M * 2 : 960 - M - 90;
  const top = tall && !transparent ? 120 : M;
  text(ctx, title || date, M, top + 58, { font: titleFont(t, 58, title || date), color: t.text, halo, max: leftW });
  if (title) text(ctx, date, M, top + 104, { font: num(t, 34), color: halo ? t.text : t.sub, halo });
  const bottom = tall && !transparent ? H - 120 : H - M;
  const splitY = tall ? bottom - splitsH : (H - splitsH) / 2, statY = tall ? splitY - statH : bottom - statH + 14;
  drawShape(ctx, t, route, { x: M + 20, y: top + headH + 24, w: leftW - 40, h: statY - top - headH - 72 }, halo);
  drawStats(ctx, t, statItems(st, basis), M, statY, leftW, tall ? 104 : 92, halo);
  drawSplits(ctx, t, st.splits, { x: colX, y: splitY, w: colW, h: splitsH }, g, { halo });
  return c;
}
