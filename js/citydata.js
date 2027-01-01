// 把真實圖資「濃縮」成方塊城市：
//   街廓、水域、綠地、道路走向 → 依 OpenStreetMap
//   一般樓房 → 依當地建築密度與樓高，重新排成放大版的街屋（真實輪廓在這個比例下只剩碎點）
//   高樓 → 用真實輪廓與高度，位置不變
import { eachFeature, makeCanvas } from './terrain.js';
import { findLandmarks } from './landmarks.js';

export const S = 30;                 // 方塊邊長（場景單位）
const M = 720;                       // 遮罩解析度
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const TALL = 65;                     // 公尺，超過視為地標高樓

/** 方塊涵蓋範圍：以可見路線為中心的正方形 */
export function blockArea(route) {
  const { x0, x1, y0, y1 } = route.bbox, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const km = Math.max(1.5, Math.max(x1 - x0, y1 - y0) * route.kmPerUnit * 1.3), h = km / route.kmPerUnit / 2;
  return { x0: cx - h, x1: cx + h, y0: cy - h, y1: cy + h, km };
}

// 範圍越大，只保留越主要的道路；寬度是視覺寬度，不隨比例縮小
const ROADS = [
  ['motorway', .42, 99], ['trunk', .42, 99], ['primary', .36, 99], ['secondary', .28, 16], ['tertiary', .2, 8], ['minor', .11, 2.6], ['pedestrian', .11, 2.2],
];
const LANDUSE_URBAN = /residential|commercial|industrial|retail|school|hospital|university|college|garages|railway/;

export function cityData({ area, vec, route, landmarks = true }) {
  const span = area.x1 - area.x0, toU = (mx, my) => [((mx - area.x0) / span - .5) * S, ((my - area.y0) / span - .5) * S];
  const geom = (f, t, ext) => { const n = 2 ** t.z; return f.loadGeometry().map((r) => r.map((p) => toU((t.x + p.x / ext) / n, (t.y + p.y / ext) / n))); };
  const layer = () => { const c = makeCanvas(M, M), g = c.getContext('2d', { willReadFrequently: true }); g.scale(M / S, M / S); g.translate(S / 2, S / 2); g.lineJoin = g.lineCap = 'round'; return g; };
  const trace = (g, rings, close) => { g.beginPath(); for (const r of rings) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) g.closePath(); } };
  const read = (g, k = 0) => { const d = g.getImageData(0, 0, M, M).data, o = new Uint8Array(M * M); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3] > 120 ? d[i * 4 + k] || 1 : 0; return o; };
  const at = (m, x, z) => { const i = Math.floor((x / S + .5) * M), j = Math.floor((z / S + .5) * M); return i < 0 || j < 0 || i >= M || j >= M ? 0 : m[j * M + i]; };

  // 面：水、綠地、場地
  const polys = { park: [], field: [], water: [], plaza: [] }, urban = layer(), block = layer(), green = layer(), wet = layer();
  const put = (k, rings, g) => { polys[k].push(rings); for (const q of [g, block]) if (q) { trace(q, rings, true); q.fill('evenodd'); } };
  eachFeature(vec, 'landuse', (f, t, e) => { if (f.type !== 3) return; const c = f.properties.class, r = geom(f, t, e);
    if (/pitch|track|playground|stadium|cemetery|zoo|theme_park/.test(c)) put('field', r); else if (LANDUSE_URBAN.test(c)) { trace(urban, r, true); urban.fill('evenodd'); } });
  eachFeature(vec, 'landcover', (f, t, e) => { if (f.type !== 3) return; const c = f.properties.class, r = geom(f, t, e);
    if (c === 'wood') put('park', r, green); else if (c === 'grass' || c === 'wetland') put('park', r); else if (c === 'farmland' || c === 'sand' || c === 'rock') put('field', r); });
  // 國家公園、風景區等「park」常涵蓋整個市鎮，只把小塊的當成公園
  eachFeature(vec, 'park', (f, t, e) => { if (f.type === 3 && !/national|protected|reserve/.test(f.properties.class || '')) { const r = geom(f, t, e), xs = r[0].map((p) => p[0]); if (Math.max(...xs) - Math.min(...xs) < S * .35) put('park', r, green); } });
  eachFeature(vec, 'water', (f, t, e) => { if (f.type === 3) put('water', geom(f, t, e), wet); });
  const rivers = []; eachFeature(vec, 'waterway', (f, t, e) => { if (f.type === 2 && /river|canal/.test(f.properties.class) && f.properties.brunnel !== 'tunnel') rivers.push(geom(f, t, e)); });
  for (const r of rivers) for (const g of [wet, block]) { trace(g, r); g.lineWidth = .16; g.stroke(); }

  // 路
  const roads = [], clear = layer(), main = layer();
  eachFeature(vec, 'transportation', (f, t, e) => {
    if (f.type !== 2 || f.properties.brunnel === 'tunnel' || f.properties.ramp) return;
    const d = ROADS.find((q) => q[0] === f.properties.class); if (!d || area.km > d[2]) return;
    const via = f.properties.brunnel === 'bridge' && /motorway|trunk/.test(d[0]);
    for (const line of geom(f, t, e)) roads.push({ w: d[1], pts: line, via });
  });
  roads.sort((a, b) => a.w - b.w);
  for (const r of roads) { trace(clear, [r.pts]); clear.lineWidth = r.w + .1; clear.stroke(); if (r.w > .25) { trace(main, [r.pts]); main.lineWidth = r.w + 1.3; main.stroke(); } }
  // 跑步路線兩側淨空，鏡頭才看得到軌跡
  const rp = []; for (let i = 0; i < route.n; i++) rp.push(toU(route.mx[i], route.my[i]));
  clear.lineWidth = .62; clear.beginPath(); rp.forEach((p, i) => { if (route.hidden[i]) return; if (i && !route.hidden[i - 1]) clear.lineTo(...p); else clear.moveTo(...p); }); clear.stroke();

  // 著名地點：先留出基地
  const marks = landmarks ? findLandmarks({ vec, toU, half: S / 2, rp, hidden: route.hidden }) : [];
  for (const l of marks) { clear.beginPath(); clear.arc(l.x, l.z, l.r + .12, 0, 7); clear.fill(); }

  // 建築：密度與樓高柵格、高樓輪廓
  const foot = layer(), tall = []; let count = 0;
  const all = []; eachFeature(vec, 'building', (f, t, e) => { if (f.type === 3) all.push([f, t, e, +f.properties.render_height || 6]); });
  all.sort((a, b) => a[3] - b[3]);
  for (const [f, t, e, h] of all) {
    const r = geom(f, t, e); count++;
    const v = clamp(Math.round(h), 1, 255); foot.fillStyle = `rgb(${v},${v},${v})`; trace(foot, r, true); foot.fill('evenodd');
    if (h >= TALL) { const ring = r[0].slice(0, -1); if (ring.length > 2) { const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length; if (Math.max(Math.abs(cx), Math.abs(cz)) < S / 2 - .4 && !marks.some((l) => Math.hypot(l.x - cx, l.z - cz) < l.r + .2)) tall.push({ ring, cx, cz, h, min: +f.properties.render_min_height || 0 }); } }
  }
  const mask = { block: read(block), clear: read(clear), main: read(main), urban: read(urban), green: read(green), wet: read(wet), foot: read(foot) };
  // 粗格統計：每格的建築覆蓋率與平均高度
  const C = 60, B = M / C, dens = new Float32Array(C * C), hgt = new Float32Array(C * C);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { let n = 0, s = 0; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const v = mask.foot[(j * B + y) * M + i * B + x]; if (v) { n++; s += v; } } dens[j * C + i] = n / (B * B); hgt[j * C + i] = n ? s / n : 0; }
  let uCells = 0, uDens = 0; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) if (mask.urban[(j * B + B / 2) * M + i * B + B / 2]) { uCells++; uDens += dens[j * C + i]; }
  // 有些地區 OSM 幾乎沒畫建築：市區用地就當成有樓
  const sparse = count === 0 || (uCells > 20 && uDens / uCells < .06);
  const cell = (a, x, z) => a[clamp(Math.floor((z / S + .5) * C), 0, C - 1) * C + clamp(Math.floor((x / S + .5) * C), 0, C - 1)];
  return { marks, polys, rivers, roads, rp, tall: tall.sort((a, b) => b.h - a.h).slice(0, 260), at, mask, cell, dens, hgt, sparse, toU };
}

const rng = (s) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const bump = (v, a, b) => clamp((v - a) / (b - a));

/** 街屋：一列一列排，遇到路、水、綠地就讓開 */
export function makeHouses(d, lot = 1) {
  const rnd = rng(20270101), out = [], H = S / 2 - .28, lane = .16;
  const towers = d.tall.map((t) => [t.cx, t.cz, .35 + Math.max(...t.ring.map((p) => Math.hypot(p[0] - t.cx, p[1] - t.cz)))]);
  const low = (x, z) => Math.min(1, ...d.marks.map((l) => .42 + .58 * bump(Math.hypot(x - l.x, z - l.z), l.r + .3, l.r + 2.2))); // 地標周圍的樓壓低，才看得見
  for (let z = -H; z < H;) {
    const dp = (.42 + rnd() * .2) * lot;
    for (let x = -H; x < H;) {
      const hm0 = d.cell(d.hgt, x, z), w = (.36 + rnd() * .34 + bump(hm0, 20, 60) * .3) * lot, s = rnd(), a = rnd(), b = rnd(), c = rnd(), gap = rnd();
      const cx = x + w / 2, cz = z + dp / 2; x += w + (gap < .22 ? lane : .035);
      if (cx + w / 2 > H || cz + dp / 2 > H) continue;
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([p, q]) => [cx + p * w / 2, cz + q * dp / 2]);
      if (P.some(([p, q]) => d.at(d.mask.clear, p, q) || d.at(d.mask.block, p, q))) continue;
      const den = d.cell(d.dens, cx, cz), town = d.at(d.mask.urban, cx, cz);
      const p = d.sparse ? (town ? .85 : .04) : Math.max(den * 4.2, den > .015 && town ? .35 : 0);
      if (a > p) continue;
      if (towers.some((t) => Math.hypot(cx - t[0], cz - t[1]) < t[2])) continue;
      const hm = d.cell(d.hgt, cx, cz) || 9;
      const h = (.42 + b * .5 + bump(hm, 8, 30) * (.25 + .55 * b) + bump(hm, 25, 65) * (.5 + 1.5 * c) + (d.at(d.mask.main, cx, cz) ? .4 + c * .6 : 0) * clamp(p)) * 1.5 * (.6 + .4 * lot) * low(cx, cz);
      out.push({ x: cx, z: cz, w, d: dp, h, s });
    }
    z += dp + (rnd() < .5 ? lane : .05);
  }
  return out;
}
/** 公尺 → 場景高度（高度刻意拉高，101 約為方塊邊長的 45%） */
export const towerH = (m) => m * .0235 + Math.min(1, m / 60) * .9;

export function makeTrees(d, max) {
  const rnd = rng(77), out = [], H = S / 2 - .15, ok = (x, z) => !d.at(d.mask.clear, x, z) && !d.at(d.mask.wet, x, z);
  let g = 0; for (let i = 0; i < d.mask.green.length; i += 7) g += d.mask.green[i] ? 1 : 0;
  const area = g * 7 / (M * M) * S * S, want = Math.min(max * .8, area * 9), tries = area ? want / (area / (S * S)) : 0;
  for (let i = 0; i < tries; i++) { const x = (rnd() - .5) * 2 * H, z = (rnd() - .5) * 2 * H; if (d.at(d.mask.green, x, z) && ok(x, z)) out.push({ x, z, r: .125 + rnd() * .11, s: rnd() }); }
  for (const r of d.roads) { if (r.w < .25 || r.via || out.length > max) continue;
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (let t = rnd() * .4; t < L; t += .4) for (const s of [-1, 1]) { const x = a[0] + (b[0] - a[0]) * t / L + nx * s * (r.w / 2 + .09), z = a[1] + (b[1] - a[1]) * t / L + nz * s * (r.w / 2 + .09); if (rnd() < .5 && Math.max(Math.abs(x), Math.abs(z)) < H && ok(x, z) && (d.at(d.mask.urban, x, z) || d.cell(d.dens, x, z) > .05)) out.push({ x, z, r: .062 + rnd() * .05, s: rnd() }); } } }
  return out;
}

/** 地面貼圖 */
export function groundCanvas(t, d, houses, size) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), k = size / S; g.scale(k, k); g.translate(S / 2, S / 2); g.lineJoin = 'round'; g.lineCap = 'round';
  const trace = (rings, close) => { g.beginPath(); for (const r of rings) { r.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) g.closePath(); } };
  const fill = (k2, col) => { g.fillStyle = col; for (const r of d.polys[k2]) { trace(r, true); g.fill('evenodd'); } };
  const edge = t.edge?.[0];
  g.fillStyle = t.ground; g.fillRect(-S / 2, -S / 2, S, S);
  fill('field', t.field); fill('park', t.park);
  if (edge) { g.strokeStyle = edge; g.lineWidth = .07; for (const r of d.polys.water) { trace(r, true); g.stroke(); } }
  for (const r of d.rivers) { trace(r); g.lineWidth = .16; g.strokeStyle = t.water; g.stroke(); }
  fill('water', t.water);
  g.fillStyle = `rgba(0,0,0,${t.mode === 3 ? .07 : .13})`; for (const b of houses) g.fillRect(b.x - b.w / 2 - .06, b.z - b.d / 2 - .06, b.w + .12, b.d + .12);
  if (edge) for (const r of d.roads) { trace([r.pts]); g.lineWidth = r.w + .07; g.strokeStyle = edge; g.stroke(); }
  for (const r of d.roads) { trace([r.pts]); g.lineWidth = r.w; g.strokeStyle = t.road; g.stroke(); }
  for (const l of d.marks) { g.beginPath(); g.arc(l.x, l.z, l.r + .1, 0, 7); g.fillStyle = t.park; g.fill(); g.lineWidth = .07; g.strokeStyle = t.mark.stone; g.stroke(); }
  g.lineCap = 'butt'; g.setLineDash([.16, .16]); g.globalAlpha = .75; g.strokeStyle = t.lane; g.lineWidth = .024; for (const r of d.roads) if (r.w > .25) { trace([r.pts]); g.stroke(); }
  return c;
}
