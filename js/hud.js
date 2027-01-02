// 文字、數字與面板的排版；影片、封面圖、配速圖共用
import { fontCss, ZHF, ZH_FALLBACK } from './themes.js';
import { CHARS } from '../vendor/fonts/chars.js';
import { CREDIT } from './tiles.js';
import { fmtPace, fmtTime } from './stats.js';
import { makeCanvas } from './terrain.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - t) ** 3;

/** 一趟跑步要顯示的資料。look = { model, font, panel, wide } */
export class Hud {
  constructor({ look, stats, route, title, basis, cut = false }) {
    Object.assign(this, { look, stats, route, title, basis, cut, t: look.model });
    const sp = stats.splits, full = sp.filter((s) => s.full), worst = Math.max(...(full.length ? full : sp).map((s) => s.pace)), lo = stats.bestPace / worst;
    // 放大差異：最慢的完整公里 = 35%，最快 = 100%
    this.len = sp.map((s) => (look.wide && lo < .999 ? clamp(.35 + .65 * (s.ratio - lo) / (1 - lo), .12, 1) : s.ratio));
    const turn = (x, y) => [x, y]; // 小地圖北朝上，與鏡頭同方向
    const e = Math.max(1, Math.floor(route.n / 700)); this.rp = [];
    for (let i = 0; i < route.n; i += e) this.rp.push({ p: turn(route.mx[i], route.my[i]), hide: route.hidden[i], km: i / (route.n - 1) * stats.total / 1000 });
    const l = route.n - 1; this.rp.push({ p: turn(route.mx[l], route.my[l]), hide: route.hidden[l], km: stats.total / 1000 });
  }
  secAt(km) { let s = 0, d = 0; const m = km * 1000; for (const k of this.stats.splits) { const p = clamp((m - d) / k.meters); s += k.sec * p; d += k.meters; if (p < 1) return s; } return m >= this.stats.total - 1 ? this.stats.time : s; }

  ctx(g, km) {
    const { t, look, stats, cut } = this, halo = cut && (t.dark ? t.bg[1] : t.mode === 2 ? 'rgba(255,255,255,.95)' : 'rgba(255,253,246,.95)');
    const put = (s, x, y, px, al, col, flat) => { g.textAlign = al; g.textBaseline = 'alphabetic'; if (halo && !flat && col !== '#fff') { g.strokeStyle = halo; g.lineJoin = 'round'; g.lineWidth = Math.max(5, px * .2); g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); return g.measureText(s).width; };
    const num = (s, x, y, px, { col = t.ink, al = 'left', flat } = {}) => { g.font = fontCss(look.font, px * (look.font === 6 ? .84 : 1)); return put(s, x, y, px, al, col, flat); };
    // 標題有字型沒收錄的字時，整行改用系統字型，避免一行混兩種字
    const zh = (s, x, y, px, { col = t.ink, al = 'left', w = 700, flat, max } = {}) => { const f = [...s].every((c) => c.charCodeAt(0) < 256 || CHARS.includes(c)) ? ZHF : ZH_FALLBACK; g.font = `${w} ${px}px ${f}`; if (max && g.measureText(s).width > max) { while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); s += '…'; } return put(s, x, y, px, al, col, flat); };
    const tot = stats.total / 1000, done = km >= tot - 1e-6;
    const rows = stats.splits.map((s, i) => { const L = s.meters / 1000, q = clamp((km - i) / L + 1e-9); return { i, label: s.full ? String(s.km) : Math.min(L, .99).toFixed(2).replace(/^0/, ''), pace: fmtPace(s.pace), q: ease(q), len: this.len[i], done: q >= 1 - 1e-6, best: s.best && q >= 1 - 1e-6, tail: !s.full }; });
    const path = ([bx, by, bw, bh]) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const { p, hide } of this.rp) if (!hide) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const k = Math.min(bw / Math.max(x1 - x0, 1e-12), bh / Math.max(y1 - y0, 1e-12)), f = (r) => (r.hide ? null : [bx + bw / 2 + (r.p[0] - (x0 + x1) / 2) * k, by + bh / 2 + (r.p[1] - (y0 + y1) / 2) * k]);
      const all = this.rp.map(f), at = (v) => { const i = clamp(Math.round(v / tot * (all.length - 1)), 0, all.length - 1); return all[i]; }, n = clamp(Math.round(km / tot * (all.length - 1)), 0, all.length - 1);
      const step = tot <= 10 ? 1 : tot <= 21.2 ? 5 : 10, marks = []; for (let v = step; v <= tot; v += step) marks.push({ km: v, at: at(v), done: km >= v });
      return { all, done: all.slice(0, n + 1), at: all[n], marks, segs: stats.splits.map((_, i) => all.slice(Math.round(i / tot * (all.length - 1)), Math.min(n, Math.round((i + 1) / tot * (all.length - 1))) + 1)) };
    };
    const cells = (o, fn) => { // 選讓字最大的欄數
      const n = rows.length, min = o.min || 110; let b = null;
      for (let cols = 1; cols <= 4; cols++) { const per = Math.ceil(n / cols), gap = cols > 1 ? 22 : 0, cw = (o.w - gap * (cols - 1)) / cols, s = Math.min(1, o.h / per / o.pitch, cw / (o.fixed + min)); if (!b || s > b.s * 1.06) b = { cols, per, gap, cw, s }; }
      const ph = Math.min(o.h / b.per, o.pitch * 1.25 * b.s), off = b.cols === 1 ? 0 : Math.max(0, (o.h - ph * b.per) / 2);
      for (let c = 0; c < b.cols && o.top; c++) { if (b.cols > 1) break; g.save(); g.translate(o.x, o.y); g.scale(b.s, b.s); o.top(b.cw / b.s); g.restore(); }
      rows.forEach((r, i) => { const c = Math.floor(i / b.per), j = i % b.per; g.save(); g.translate(o.x + c * (b.cw + b.gap), o.y + off + j * ph + (ph - o.pitch * b.s) / 2); g.scale(b.s, b.s); fn(r, b.cw / b.s, i, j); g.restore(); });
    };
    return { g, t, num, zh, rows, path, cells, cut, km: km.toFixed(2), total: fmtTime(done ? stats.time : this.secAt(km)), totalLabel: this.basis === 'elapsed' ? '總時間' : '移動時間', avg: fmtPace(km > .03 ? (done ? stats.time : this.secAt(km)) / km : stats.splits[0].pace),
      credits: (x, y, col) => { if (!this.noCredit) { g.font = '400 20px Arial,sans-serif'; put(CREDIT, x, y, 20, 'right', col); } } };
  }

  /** 標題、大數字、均速。box = [x, y, w, 最大字高] */
  head(g, km, [x, y, w, maxH]) {
    const c = this.ctx(g, km), t = this.t, tot = (this.stats.total / 1000).toFixed(2), right = x + w;
    c.num('km', right, y + 72, 58, { al: 'right', col: t.num }); const pw = c.zh(`配速 ${c.avg}`, right, y, 42, { al: 'right' }); c.zh(this.title || '跑步里程', x, y, 42, { max: w - pw - 40 });
    g.font = fontCss(this.look.font, 400); const m = g.measureText(tot), fw = m.width, asc = m.actualBoundingBoxAscent, px = Math.min(400 * (w - 105) / fw, 400 * maxH / asc), s = km.toFixed(2);
    g.save(); g.font = fontCss(this.look.font, px); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const by = y + 46 + asc * px / 400; if (this.cut) { g.strokeStyle = t.dark ? t.bg[1] : 'rgba(255,255,255,.95)'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeText(s, x - 6, by); } g.fillStyle = t.num; g.fillText(s, x - 6, by); g.restore();
    return by;
  }
  panel(g, km) { g.save(); this.look.panel.draw(this.ctx(g, km)); g.restore(); }
}

export function backdrop(g, t, w, h) { const b = g.createLinearGradient(0, 0, 0, h); t.bg.forEach((c, i) => b.addColorStop([0, .55, 1][i], c)); g.fillStyle = b; g.fillRect(0, 0, w, h); }

/** 畫面配置。單位：直式寬 1080、橫式高 1080 */
export function layout(w, h, withPanel) {
  const tall = h > w, u = Math.min(w, h) / 1080;
  const o = tall ? (withPanel ? { D: 146, ox: .5, oy: .468, near: .33, nx: .5, ny: .5, compass: [992, 1236] } : { D: 140, ox: .5, oy: .5, near: .34, nx: .5, ny: .5, compass: [984, 110] }) : (withPanel ? { D: 99, ox: .742, oy: .55, near: .385, nx: .745, ny: .52, compass: [1838, 92] } : { D: 74, ox: .5, oy: .54, near: .42, nx: .5, ny: .52, compass: [1838, 92] });
  // 跟拍時城市會鋪滿畫面，文字區用漸層留白。[方向, 透明, 不透明]
  if (withPanel) o.fades = tall ? [['y', 560, 740], ['y', 1318, 1210]] : [['x', 900, 1090]];
  return { w, h, u, tall, withPanel, ...o, head: tall ? [84, 236, 912, 372] : [72, 112, 860, 330], panel: tall ? [540, 1330, .96] : [464, 640, .86] };
}

let grainCache = null;
function grain(g, w, h) {
  if (!grainCache || grainCache.width !== w || grainCache.height !== h) { const c = grainCache = makeCanvas(w, h), q = c.getContext('2d'); let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 6000; i++) { q.strokeStyle = r() > .5 ? 'rgba(110,80,50,.07)' : 'rgba(255,255,250,.2)'; const x = r() * w, y = r() * h, a = r() * 6.3; q.beginPath(); q.moveTo(x, y); q.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); q.stroke(); } }
  g.drawImage(grainCache, 0, 0);
}
function marker(g, t, [x, y], sec) {
  if (t.px) { const q = 5, k = Math.floor(sec * 5) % 3, sq = (r, c) => { g.fillStyle = c; g.fillRect(Math.round((x - r) / q) * q, Math.round((y - r) / q) * q, r * 2, r * 2); }; g.save(); sq(20, t.ink); sq(15, '#ffffff'); sq(10, t.track); g.globalAlpha = .55 - k * .15; g.strokeStyle = t.track; g.lineWidth = 5; const r = 30 + k * 10; g.strokeRect(Math.round((x - r) / q) * q, Math.round((y - r) / q) * q, r * 2, r * 2); g.restore(); return; } // 點陣像素風用方形游標
  const r = 13, k = (sec * 1.3) % 1; g.save(); g.globalAlpha = (1 - k) * .8; g.strokeStyle = t.track; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + k * 44, 0, 7); g.stroke(); g.globalAlpha = 1;
  const a = g.createRadialGradient(x, y, 4, x, y, 60); a.addColorStop(0, t.track + 'cc'); a.addColorStop(1, t.track + '00'); g.fillStyle = a; g.beginPath(); g.arc(x, y, 60, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = 5; g.strokeStyle = t.track; g.stroke(); g.restore();
}

/** 地標名牌：城市長好後淡入，互相重疊時保留較有名的 */
const fadeAt = (L, x, y, zoom) => (L.fades || []).reduce((a, [d, p, q]) => a * (1 - zoom * (1 - clamp(((d === 'x' ? x : y) - p) / (q - p)))), 1);
function tags(g, hud, pts, L, sec, zoom) {
  const u = L.u, W = L.w / u;
  const a = clamp((sec - .9) * 3); if (!a) return; const t = hud.t, used = []; g.save(); g.globalAlpha = a;
  for (const p of pts) { const x = p.at[0] / u, y = p.at[1] / u; if (x < 0 || x > W) continue; const s = p.name.length > 12 ? p.name.slice(0, 11) + '…' : p.name; g.font = `700 24px ${ZH_FALLBACK}`; const w = g.measureText(s).width + 26, bx = clamp(x - w / 2, 12, W - w - 12), b = [bx, y - 46, w, 38]; if (used.some((q) => b[0] < q[0] + q[2] + 6 && b[0] + w + 6 > q[0] && b[1] < q[1] + 44 && b[1] + 44 > q[1])) continue; used.push(b);
    g.globalAlpha = a * fadeAt(L, x, y - 27, zoom); g.fillStyle = t.ink; g.beginPath(); g.roundRect(...b, 19); g.fill(); g.beginPath(); g.moveTo(x - 7, y - 9); g.lineTo(x + 7, y - 9); g.lineTo(x, y + 1); g.fill(); g.fillStyle = t.bg[0]; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(s, bx + w / 2, y - 18); }
  g.restore();
}

/** 指北針 */
function compass(g, t, [x, y], az) {
  g.save(); g.translate(x, y); g.fillStyle = t.ink; g.globalAlpha = .88; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill(); g.globalAlpha = 1; g.rotate(-az);
  g.fillStyle = t.track; g.beginPath(); g.moveTo(0, -29); g.lineTo(9, -7); g.lineTo(-9, -7); g.fill(); g.fillStyle = t.bg[0]; g.font = '700 27px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('N', 0, 18); g.restore();
}
/** 跟拍時把蓋到文字區的城市淡掉 */
let veil = null;
function faded(L, src, zoom) {
  if (!L.fades || zoom < .001) return src;
  if (!veil || veil.width !== L.w || veil.height !== L.h) veil = makeCanvas(L.w, L.h);
  zoom = clamp(zoom * 3); const q = veil.getContext('2d'); q.globalCompositeOperation = 'copy'; q.imageSmoothingEnabled = false; q.drawImage(src, 0, 0, L.w, L.h); q.globalCompositeOperation = 'destination-in';
  for (const [d, a, b] of L.fades) { const s = d === 'x' ? q.createLinearGradient(a * L.u, 0, b * L.u, 0) : q.createLinearGradient(0, a * L.u, 0, b * L.u); s.addColorStop(0, `rgba(0,0,0,${1 - zoom})`); s.addColorStop(1, '#000'); q.fillStyle = s; q.fillRect(0, 0, L.w, L.h); }
  return veil;
}

/** 光暈：縮小後自乘留下亮部，再放大疊回去（不用 ctx.filter，Safari 不支援） */
let halo = null;
function bloom(g, src, L, k) {
  for (const n of [10, 28]) { const w = Math.round(L.w / n), h = Math.round(L.h / n); halo ||= makeCanvas(w, h); halo.width = w; halo.height = h; const q = halo.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, w, h); q.globalCompositeOperation = 'multiply'; q.drawImage(src, 0, 0, w, h);
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = k * .6; g.imageSmoothingQuality = 'high'; g.drawImage(halo, 0, 0, L.w, L.h); g.restore(); }
}

/** 畫一格影片：背景 → 大數字 → 城市 → 跑者 → 面板。shot 見 camera.js */
export function drawFrame(g, L, city, hud, shot) {
  const t = hud.t, { km, sec, zoom } = shot, p = city.render(shot);
  g.setTransform(1, 0, 0, 1, 0, 0); backdrop(g, t, L.w, L.h);
  const scaled = (fn) => { g.save(); g.scale(L.u, L.u); fn(); g.restore(); };
  if (L.withPanel) scaled(() => { const by = hud.head(g, km, L.head); if (L.tall) L = { ...L, fades: [['y', by + 4, by + 130], L.fades[1]] }; }); // 城市淡出的位置跟著大數字下緣
  const pic = faded(L, city.canvas, zoom); g.imageSmoothingEnabled = !t.px; g.drawImage(pic, 0, 0, L.w, L.h); g.imageSmoothingEnabled = true;
  if (t.bloom) bloom(g, pic, L, t.bloom);
  if (L.names !== false && city.d.marks.length) scaled(() => tags(g, hud, city.markPoints(), L, sec, zoom));
  if (p && sec > 2) scaled(() => { g.globalAlpha = clamp((sec - 2) * 4); marker(g, t, [p[0] / L.u, p[1] / L.u], sec); });
  if (t.grain) grain(g, L.w, L.h);
  scaled(() => compass(g, t, L.compass, shot.az));
  scaled(() => { const [cx, y, k] = L.panel; if (L.withPanel) { g.translate(cx, y); g.scale(k, k); g.translate(-540, -1440); hud.panel(g, km); } else { const x = L.w / L.u - 40, y = L.h / L.u - 36; g.font = '400 20px Arial,sans-serif'; const w = g.measureText(CREDIT).width; g.globalAlpha = .8; g.fillStyle = t.bg[1]; g.beginPath(); g.roundRect(x - w - 14, y - 24, w + 28, 34, 17); g.fill(); g.globalAlpha = 1; hud.ctx(g, km).credits(x, y, t.ink); } });
}

/** 靜態配速圖（不含城市），直式 4:5。cut = 去背，裁到內容高度 */
export function renderCard(args, cut) {
  const hud = new Hud({ ...args, cut }), W = 1080, t = hud.t, km = args.stats.total / 1000; hud.noCredit = true; // 這張沒有地圖資料
  const content = makeCanvas(W, 1200), q = content.getContext('2d');
  hud.ctx(q, km).zh(args.date, 84, 50, 30, { col: t.sub }); const by = hud.head(q, km, [84, 118, 912, cut ? 340 : 400]);
  q.save(); q.translate(0, by + 72 - 1440); hud.panel(q, km); q.restore();
  const used = Math.ceil(by + 72 + 415), H = cut ? used + 20 : 1350, c = makeCanvas(W, H), g = c.getContext('2d');
  if (!cut) { backdrop(g, t, W, H); if (t.grain) grain(g, W, H); }
  g.drawImage(content, 0, cut ? 0 : Math.round((H - used) / 2)); return c;
}
/** 面板縮圖 */
export function renderThumb(canvas, args) {
  const hud = new Hud(args), g = canvas.getContext('2d'), k = canvas.width / 980; hud.noCredit = true; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = hud.t.bg[1]; g.fillRect(0, 0, canvas.width, canvas.height); g.scale(k, k); g.translate(-50, -1412); hud.panel(g, args.stats.total / 1000);
}
