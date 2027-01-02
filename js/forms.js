// 城市模型的「造型」與「材質」。造型決定一般樓房、高樓、樹怎麼蓋；材質是疊在表面的紋理（GLSL）。
// 鏡頭下 1 單位約 33 px，細節小於 .18 單位會糊掉，所以差異主要靠輪廓。
import { S } from './citydata.js';

const TAU = Math.PI * 2, r1 = (s, k) => (s * k) % 1; // 由種子取得穩定亂數
const hash = (x, z) => Math.abs(Math.sin(x * 127.1 + z * 311.7) * 43758.5) % 1;
const mul = (c, k) => c.map((v) => Math.min(1, v * k)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rect = (x, z, w, d) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
const ngon = (n, x, z, r, a = 0) => Array.from({ length: n }, (_, i) => { const t = a - i / n * TAU; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
const grown = (P, x, z, k, turn = 0) => P.map(([a, b]) => { const c = Math.cos(turn), s = Math.sin(turn), p = (a - x) * k, q = (b - z) * k; return [x + p * c - q * s, z + p * s + q * c]; });

/** 圓柱面，法線平滑 */
function tube(m, x, z, a, b, y0, y1, s, col, base, n = 16, ny = 0) {
  for (let i = 0; i < n; i++) { const t = -i / n * TAU, u = -(i + 1) / n * TAU, p = [Math.cos(t), Math.sin(t)], q = [Math.cos(u), Math.sin(u)], N = ([c, d]) => [c * Math.sqrt(1 - ny * ny), ny, d * Math.sqrt(1 - ny * ny)], V = ([c, d], r, y) => [x + c * r, y, z + d * r];
    const W = TAU * Math.max(a, b) / n, A = [V(p, a, y0), N(p), [0, y0 - base]], B = [V(q, a, y0), N(q), [W, y0 - base]], C = [V(q, b, y1), N(q), [W, y1 - base]], D = [V(p, b, y1), N(p), [0, y1 - base]];
    for (const [v, nn, uv] of [A, B, C, A, C, D]) m.vert(v, nn, uv, [s, W, y1 - base], col, base); }
}
const cap = (m, x, z, r, y, s, col, base, n = 16) => { for (let i = 0; i < n; i++) { const t = -i / n * TAU, u = -(i + 1) / n * TAU; for (const v of [[x, y, z], [x + Math.cos(t) * r, y, z + Math.sin(t) * r], [x + Math.cos(u) * r, y, z + Math.sin(u) * r]]) m.vert(v, [0, 1, 0], [5, 5], [s, 10, -10], col, base); } };
const dome = (m, x, z, r, h, y, s, col, base, n = 16) => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU / 4, b = (i + 1) / 4 * TAU / 4; tube(m, x, z, r * Math.cos(a), r * Math.cos(b) + .001, y + h * Math.sin(a), y + h * Math.sin(b), s, col, base, n, Math.sin((a + b) / 2)); } };
const tri = (m, a, b, c, s, col, base) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n) || 1; for (const v of [a, b, c]) m.vert(v, n.map((e) => e / L), [5, v[1] - base], [s, 10, 10], col, base); };
/** 斜屋頂：沿長邊起脊；hip > 0 時兩端內縮成四坡 */
function gable(m, x, z, w, d, y, h, s, col, wall, base, { over = .05, hip = 0 } = {}) {
  const X = w >= d, a = (X ? w : d) / 2 + over, b = (X ? d : w) / 2 + over, P = (u, v, yy) => (X ? [x + u, yy, z + v] : [x + v, yy, z - u]), r = a * (1 - hip), lo = y - .03, hi = y + h;
  const E = [P(-a, b, lo), P(a, b, lo), P(a, -b, lo), P(-a, -b, lo)], R = [P(-r, 0, hi), P(r, 0, hi)], end = hip ? col : wall;
  tri(m, E[0], E[1], R[1], s, col, base); tri(m, E[0], R[1], R[0], s, col, base); tri(m, E[2], E[3], R[0], s, mul(col, .94), base); tri(m, E[2], R[0], R[1], s, mul(col, .94), base);
  tri(m, E[1], E[2], R[1], s, end, base); tri(m, E[3], E[0], R[0], s, end, base);
  m.edge(R[0], R[1], base); m.edge(E[0], E[1], base); m.edge(E[2], E[3], base); m.edge(E[0], R[0], base); m.edge(E[1], R[1], base); m.edge(E[2], R[1], base); m.edge(E[3], R[0], base);
}
const pyramid = (m, P, [px, pz], y, top, s, col, base) => P.forEach((a, i) => { const b = P[(i + 1) % P.length]; tri(m, [a[0], y, a[1]], [b[0], y, b[1]], [px, top, pz], s, mul(col, [1, .92, 1.06, .97][i % 4]), base); m.edge([a[0], y, a[1]], [px, top, pz], base); });
const floors = (m, P, x, z, y0, y1, s, col, base) => { for (let y = y0, i = 0; y < y1 - .05; y += .34, i++) { const e = Math.min(y + .15, y1); m.prism(P, P, y, e, s, col, mul(col, 1.04), base); if (e + .19 < y1) { const Q = grown(P, x, z, .84); m.prism(Q, Q, e, e + .19, s, mul(col, .58), col, base); } } };

/* ---------- 一般樓房。o = { x, z, w, d, y, h, s, col, roof, tile } ---------- */
const HOUSE = {
  wood(m, o) { // 積木塊：倒角方塊、疊塊、三角塊、尖塔塊
    const { x, z, w, d, y, h, s, col, tile } = o, k = r1(s, 17.3), block = (W, D, a, b, c) => { m.box(x, z, W, D, a, b - .05, s, c, c, y); m.prism(rect(x, z, W, D), rect(x, z, W - .1, D - .1), b - .05, b, s, mul(c, 1.08), mul(c, 1.04), y, [W, D]); };
    if (k < .34) block(w, d, y, y + h, col);
    else if (k < .62) { block(w, d, y, y + h * .58, col); block(w * .74, d * .74, y + h * .58, y + h, tile); }
    else if (k < .84) { block(w, d, y, y + h * .8, col); gable(m, x, z, w, d, y + h * .8, .32, s, tile, tile, y, { over: 0 }); }
    else { block(w, d, y, y + h * .8, col); pyramid(m, rect(x, z, w * .96, d * .96), [x, z], y + h * .8, y + h * .8 + .5, s, tile, y); }
  },
  layer(m, o) { // 一片片疊起來的層板，每片略有出入
    const n = Math.max(2, Math.round(o.h / .2)), t = o.h / n; let k = 1;
    for (let i = 0; i < n; i++) { if (i > n * .45 && r1(o.s, 31 + i * 7) < .25) k *= .86; const j = (r1(o.s, 53 + i * 11) - .5) * .05, c = mul(o.col, i % 2 ? .76 : 1); m.box(o.x + j, o.z - j, o.w * k, o.d * k, o.y + i * t, o.y + (i + 1) * t, o.s, c, mul(o.col, 1.03), o.y); }
  },
  fold(m, o) { // 摺紙：牆面折出凹凸，屋頂收成偏心尖角
    const { x, z, w, d, y, h, s, col } = o, sx = (r1(s, 13) - .5) * .16, sz = (r1(s, 29) - .5) * .16, P = rect(x, z, w, d), Q = grown(P, x, z, .8 + r1(s, 41) * .24, (r1(s, 67) - .5) * .5).map(([a, b]) => [a + sx, b + sz]);
    P.forEach((a, i) => { const b = P[(i + 1) % 4], e = Q[i], f = Q[(i + 1) % 4], A = [a[0], y, a[1]], B = [b[0], y, b[1]], E = [e[0], y + h, e[1]], F = [f[0], y + h, f[1]], alt = (i + Math.floor(s * 9)) % 2; if (alt) { tri(m, A, B, F, s, mul(col, .93), y); tri(m, A, F, E, s, mul(col, 1.05), y); m.edge(A, F, y); } else { tri(m, A, B, E, s, mul(col, 1.05), y); tri(m, B, F, E, s, mul(col, .93), y); m.edge(B, E, y); } });
    pyramid(m, Q, [x + sx + (r1(s, 83) - .5) * w * .5, z + sz + (r1(s, 97) - .5) * d * .5], y + h, y + h + .12 + r1(s, 19) * .34, s, mul(o.roof, 1.03), y);
  },
  round(m, o) { // 圓柱：圓頂、平頂、雙層
    const { x, z, y, h, s, col, tile } = o, r = Math.min(o.w, o.d) / 2 * 1.06, k = r1(s, 23.7), rim = (q, a) => { tube(m, x, z, q, q * .88, a, a + .05, s, mul(col, 1.05), y, 16, .6); cap(m, x, z, q * .88, a + .05, s, mul(col, 1.04), y); };
    if (k < .4) { tube(m, x, z, r, r, y, y + h, s, col, y); rim(r, y + h); }
    else if (k < .72) { tube(m, x, z, r, r, y, y + h * .86, s, col, y); dome(m, x, z, r, r * .8, y + h * .86, s, tile, y); }
    else { tube(m, x, z, r, r, y, y + h * .6, s, col, y); rim(r, y + h * .6); tube(m, x, z, r * .66, r * .66, y + h * .6, y + h, s, tile, y); cap(m, x, z, r * .66, y + h, s, mul(tile, 1.06), y); }
  },
  hex(m, o) { const P = ngon(6, o.x, o.z, o.w, TAU / 12), e = .05; m.prism(P, P, o.y, o.y + o.h - e, o.s, o.col, o.col, o.y); m.prism(P, grown(P, o.x, o.z, .84), o.y + o.h - e, o.y + o.h, o.s, mul(o.col, 1.1), mul(o.col, 1.05), o.y); },
  town(m, o) { // 斜頂小鎮
    const { x, z, w, d, y, s, col, tile } = o, k = r1(s, 37.1), h = o.h * .72, rh = .2 + Math.min(w, d) * .5;
    m.box(x, z, w, d, y, y + h, s, col, col, y);
    if (k > .88) { m.box(x, z, w * .55, w * .55, y + h, y + h + .45, s, col, col, y); pyramid(m, rect(x, z, w * .68, w * .68), [x, z], y + h + .43, y + h + 1.15, s, tile, y); }
    else gable(m, x, z, w, d, y + h, rh, s, tile, col, y, { hip: k > .6 ? .45 : 0 });
    if (k < .5) m.box(x + w * .24, z + d * .16, .1, .1, y + h, y + h + rh * .95, s, mul(col, .8), mul(col, .7), y);
  },
  glass(m, o) { m.box(o.x, o.z, o.w * .94, o.d * .94, o.y, o.y + o.h, o.s, o.col, mul(o.col, 1.06), o.y); },
  voxel(m, o) { m.box(o.x, o.z, o.w, o.d, o.y, o.y + o.h, o.s, mul(o.col, .95 + r1(o.x * 7.3 + o.z * 3.1 + 99, 5.7) * .1), mul(o.col, 1.04), o.y); },
  slab(m, o) { // 清水模：深樓板陰影、懸挑、退縮量體
    const { x, z, w, d, y, h, s, col } = o, k = r1(s, 43.9), P = rect(x, z, w, d);
    if (k < .42) floors(m, P, x, z, y, y + h, s, col, y);
    else if (k < .74) { m.box(x, z, w * .68, d * .68, y, y + h * .26, s, mul(col, .6), col, y); m.box(x, z, w, d, y + h * .26, y + h, s, col, mul(col, 1.04), y); m.box(x + w * .18, z - d * .14, w * .36, d * .4, y + h, y + h + .2, s, mul(col, .9), col, y); }
    else { const L = w * .58; m.box(x - w * .2, z, L, d, y, y + h * .66, s, mul(col, .94), col, y); m.box(x + w * .2, z, L, d * .86, y, y + h, s, col, mul(col, 1.04), y); }
  },
  etch(m, o) { (r1(o.s, 37.1) < .6 ? HOUSE.town : HOUSE.glass)(m, o); },
};

/* ---------- 高樓。ring 為真實輪廓 ---------- */
const TOWER = {
  wood(m, o) { const { x, z, ring: P, lo, hi, s, col, tile, y } = o, H = hi - lo; [[1, 0, .4, col], [.84, .4, .72, tile], [.66, .72, 1, col]].forEach(([k, a, b, c]) => { const Q = grown(P, x, z, k); m.prism(Q, Q, lo + H * a, lo + H * b - .04, s, c, c, y); m.prism(Q, grown(Q, x, z, .9), lo + H * b - .04, lo + H * b, s, mul(c, 1.08), c, y); }); },
  layer(m, o) { const n = Math.max(3, Math.round((o.hi - o.lo) / .22)), t = (o.hi - o.lo) / n; for (let i = 0; i < n; i++) { const Q = grown(o.ring, o.x, o.z, (1 - .28 * (i / n) ** 2) * (i % 2 ? .95 : 1)); m.prism(Q, Q, o.lo + i * t, o.lo + (i + 1) * t, o.s, mul(o.col, i % 2 ? .76 : 1), o.col, o.y); } },
  fold(m, o) { const n = Math.max(2, Math.round((o.hi - o.lo) / 1.1)), t = (o.hi - o.lo) / n, B = rect(o.x, o.z, o.r * 1.7, o.r * 1.7), at = (i) => grown(B, o.x, o.z, 1 - .34 * i / n, (i % 2) * .42); for (let i = 0; i < n; i++) { const P = at(i), Q = at(i + 1), y0 = o.lo + i * t, y1 = y0 + t; P.forEach((a, k) => { const b = P[(k + 1) % 4], e = Q[k], f = Q[(k + 1) % 4]; tri(m, [a[0], y0, a[1]], [b[0], y0, b[1]], [f[0], y1, f[1]], o.s, mul(o.col, .92), o.y); tri(m, [a[0], y0, a[1]], [f[0], y1, f[1]], [e[0], y1, e[1]], o.s, mul(o.col, 1.06), o.y); }); } pyramid(m, at(n), [o.x, o.z], o.hi, o.hi + .5, o.s, o.roof, o.y); },
  round(m, o) { const H = o.hi - o.lo, r = o.r; [[1, 0, .62], [.8, .62, .9]].forEach(([k, a, b]) => { tube(m, o.x, o.z, r * k, r * k, o.lo + H * a, o.lo + H * b, o.s, o.col, o.y, 20); cap(m, o.x, o.z, r * k, o.lo + H * b, o.s, mul(o.col, 1.05), o.y, 20); }); dome(m, o.x, o.z, r * .8, H * .1, o.lo + H * .9, o.s, o.tile, o.y, 20); },
  hex(m, o) { const H = o.hi - o.lo; [[1.05, 0, .55], [.82, .55, .85], [.56, .85, 1]].forEach(([k, a, b]) => { const P = ngon(6, o.x, o.z, o.r * k * 1.1, TAU / 12); m.prism(P, P, o.lo + H * a, o.lo + H * b - .05, o.s, o.col, o.col, o.y); m.prism(P, grown(P, o.x, o.z, .88), o.lo + H * b - .05, o.lo + H * b, o.s, mul(o.col, 1.1), mul(o.col, 1.04), o.y); }); },
  town(m, o) { const H = o.hi - o.lo, w = o.r * 1.6; m.box(o.x, o.z, w, w, o.lo, o.lo + H * .5, o.s, o.col, o.tile, o.y); m.box(o.x, o.z, w * .78, w * .78, o.lo + H * .5, o.lo + H * .8, o.s, o.col, o.tile, o.y); pyramid(m, rect(o.x, o.z, w * .9, w * .9), [o.x, o.z], o.lo + H * .79, o.hi + .2, o.s, o.tile, o.y); },
  glass(m, o) { m.prism(o.ring, o.ring, o.lo, o.hi, o.s, o.col, mul(o.col, 1.06), o.y); },
  voxel(m, o) { const c = VOX, n = Math.max(1, Math.round(o.r * .85 / c)); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const q = Math.max(Math.abs(i), Math.abs(j)) / (n + .01), h = Math.max(c, Math.round((o.hi - o.lo) * (1 - .55 * q * q - .12 * r1(o.s * 9 + i * 3.7 + j * 1.9 + 50, 7.1)) / c) * c); m.box(o.x + i * c, o.z + j * c, c, c, o.lo, o.lo + h, o.s, o.col, mul(o.col, 1.05), o.y); } },
  slab(m, o) { if (o.s < .5) floors(m, o.ring, o.x, o.z, o.lo, o.hi, o.s, o.col, o.y); else { const a = grown(o.ring, o.x, o.z, .7), e = o.lo + Math.min(.5, (o.hi - o.lo) * .2); m.prism(a, a, o.lo, e, o.s, mul(o.col, .6), o.col, o.y); m.prism(o.ring, o.ring, e, o.hi, o.s, o.col, mul(o.col, 1.04), o.y); } },
  etch(m, o) { TOWER.glass(m, o); },
};
export const buildHouse = (m, form, o) => HOUSE[form](m, o);
export const buildTower = (m, form, o) => TOWER[form](m, o);

/* ---------- 六角柱、體素：把街屋重排到格網上 ---------- */
const VOX = .3, HEX = .27;
export function regrid(houses, form, d) {
  if (form !== 'hex' && form !== 'voxel') return houses;
  const N = 300, map = new Int32Array(N * N).fill(-1), idx = (v) => Math.floor((v / S + .5) * N), pad = form === 'hex' ? .1 : .04, out = [];
  houses.forEach((b, k) => { for (let j = Math.max(0, idx(b.z - b.d / 2 - pad)); j <= Math.min(N - 1, idx(b.z + b.d / 2 + pad)); j++) for (let i = Math.max(0, idx(b.x - b.w / 2 - pad)); i <= Math.min(N - 1, idx(b.x + b.w / 2 + pad)); i++) map[j * N + i] = k; });
  const put = (x, z, w, fn) => { const m = Math.abs(x) < S / 2 - .3 && Math.abs(z) < S / 2 - .3 ? map[idx(z) * N + idx(x)] : -1; if (m < 0 || [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]].some(([p, q]) => d.at(d.mask.clear, x + p * w, z + q * w))) return; fn(houses[m]); };
  if (form === 'voxel') for (let z = -S / 2 + .3; z < S / 2; z += VOX) for (let x = -S / 2 + .3; x < S / 2; x += VOX) put(x, z, VOX / 2, (b) => { const j = hash(x, z); out.push({ x, z, w: VOX, d: VOX, s: b.s, h: Math.max(1, Math.round(b.h / VOX) + (j < .18 ? -1 : j > .9 ? 1 : 0)) * VOX }); });
  else { const sx = HEX * Math.sqrt(3) + .02, sz = HEX * 1.5 + .02; for (let j = 0, z = -S / 2; z < S / 2; z += sz, j++) for (let x = -S / 2 + (j % 2 ? sx / 2 : 0); x < S / 2; x += sx) put(x, z, HEX, (b) => { const k = hash(x, z); out.push({ x, z, w: HEX, d: HEX, s: (b.s * .6 + k * .4) % 1, h: b.h * (.72 + k * .55) }); }); }
  return out;
}

/* ---------- 材質：在頂點色之後再加工。p = 場景座標、wall、top、diffuseColor 可用 ---------- */
export const NOISE = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
export const SKIN = {
  wood: 'vec2 g=wall>.5?vec2((vP.x+vP.z)*9.+vI.x*40.,vP.y*.9):vec2(vP.x*9.+vI.x*40.,vP.z*.9);float v=ns(g+ns(g*.4)*2.);diffuseColor.rgb*=.87+.22*v;diffuseColor.rgb*=1.-.12*smoothstep(.72,.8,ns(g*vec2(.6,1.)+9.));',
  paper: 'diffuseColor.rgb*=.97+.05*ns(vP.xz*16.+vP.y*16.);',
  concrete: 'vec2 c=wall>.5?vec2(vP.x+vP.z,vP.y):vP.xz;diffuseColor.rgb*=.86+.2*ns(c*2.3)+.07*ns(c*13.);if(wall>.5)diffuseColor.rgb*=1.-.14*smoothstep(.55,.8,ns(vec2(c.x*7.,c.y*.5)))*smoothstep(0.,1.,vU.y);vec2 q=fract(vec2(vU.x,vU.y)/vec2(.3,.4)),w=fwidth(vec2(vU.x,vU.y)/vec2(.3,.4));if(vI.y>.01&&wall>.5)diffuseColor.rgb*=1.-.26*max(1.-smoothstep(w.x*.6,w.x*1.4,min(q.x,1.-q.x)),1.-smoothstep(w.y*.6,w.y*1.4,min(q.y,1.-q.y)));',
  voxel: 'vec2 q=fract(vU/.3+.0005),w=fwidth(vU/.3);if(vI.y>.01&&vU.x<4.)diffuseColor.rgb*=1.-.2*max(1.-smoothstep(w.x*.5,w.x*1.5,min(q.x,1.-q.x)),1.-smoothstep(w.y*.5,w.y*1.5,min(q.y,1.-q.y)));',
  glass: 'if(vI.y>.01){float k=clamp(vU.y/max(vI.z,.01),0.,1.);if(vRoof>.5)k=1.;diffuseColor.rgb=mix(diffuseColor.rgb*.95,mix(diffuseColor.rgb,vec3(1.),.7),k);diffuseColor.a=vRoof>.5?.7:mix(.7,.3,k);}',
};
/** 點陣像素：低解析度渲染後，把顏色壓成少數階調並以 4×4 網點過渡 */
export const DITHER = 'float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}';
export const DITHER_END = '{vec2 a=gl_FragCoord.xy;float b=b2(a*.5)*.25+b2(a);gl_FragColor.rgb=floor(clamp(gl_FragColor.rgb,0.,1.)*7.+b*.6+.2)/7.;}';
/** 版畫：把明暗換成線條粗細。地面與建築共用 */
export const HATCH = (ink, wallExpr) => `{ float l=dot(gl_FragColor.rgb,vec3(.3,.59,.11)),b=dot(diffuseColor.rgb,vec3(.3,.59,.11)),s=clamp(1.18-l/max(b,.05),0.,1.);float wl=${wallExpr};
  float c=wl>.5?vP.y/.17:(vP.x+vP.z*.5)/.2,f=abs(fract(c)-.5)*2.,w=fwidth(c)*2.;float a=smoothstep(f-w,f+w,s*.95)*step(.12,s);
  gl_FragColor.rgb=mix(diffuseColor.rgb,${ink},a*.82); }`;
