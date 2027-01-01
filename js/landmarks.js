// 著名地點 → 立體模型。從 OSM 的景點名稱與類別判斷類型，再用程式組出該類型的通用造型。
// 造型是「這一類建築」的示意，不是逐棟還原；要加類型時，在 RULES 加判斷、在 BUILD 加造型。
import { eachFeature } from './terrain.js';

const TAU = Math.PI * 2;
// 依序比對，先符合者為準。[類型, 名稱, 限定的圖資類別（可省略）]
const RULES = [
  ['wheel', /摩天輪|摩天轮|観覧車|ferris wheel|london eye/i],
  ['shrine', /神社|神宮|大社|天満宮|八幡宮|鳥居|\bshrine\b/i],
  ['tower', /鐵塔|电视塔|電視塔|觀景塔|展望塔|タワー|スカイツリー|tour eiffel|(tv|radio|observation|eiffel|tokyo|sky|namsan|seoul) ?(tower|tree)/i],
  ['memorial', /紀念堂|纪念堂|紀念館|纪念馆|memorial hall/i],
  ['gate', /城門|城门|[^車校大側後]門$|門樓|\bcity gate\b|brandenburger tor|arc de triomphe|崇禮門|숭례문|흥인지문/i, /attraction|castle|monument|historic/],
  ['mosque', /清真寺|モスク|mosque|masjid|cami\b/i],
  ['church', /教堂|教会|教會|大聖堂|church|cathedral|basilica|dom\b|église|iglesia|kirche/i],
  ['pagoda', /[^鐵电電]塔$|寶塔|五重塔|三重塔|pagoda/i],
  ['dome', /巨蛋|ドーム|\bdome\b|arena|體育館$/i],
  ['stadium', /體育場|体育场|球場|棒球場|競技場|スタジアム|stadium|stadion/i],
  ['castle', /城$|城跡|天守|\bcastle\b|château|schloss/i, /castle|attraction|historic|museum/],
  ['palace', /故宮|總統府|王宮|皇宮|博物院|美術館|博物館|palace|palais|museum/i],
  ['temple', /寺$|廟$|庙$|宮$|宫$|殿$|祠$|岩$|院$|temple|\bwat\b/i, /place_of_worship|attraction|monument|historic/],
];
export const TYPES = { castle: '城堡', pagoda: '寶塔', temple: '寺廟', shrine: '神社', church: '教堂', mosque: '清真寺', gate: '城門', tower: '觀景塔', memorial: '紀念堂', palace: '宮殿、博物館', stadium: '體育場', dome: '巨蛋', wheel: '摩天輪' };
const BONUS = { castle: 5, pagoda: 4, tower: 5, gate: 4, wheel: 5, stadium: 3, dome: 4, memorial: 4, shrine: 1, palace: 1 };

export function classify(p) {
  const names = [p.name, p['name:zh-Hant'], p['name:ja'], p.name_en, p['name:en']].filter(Boolean), cls = `${p.class || ''} ${p.subclass || ''}`;
  for (const [type, re, only] of RULES) if ((!only || only.test(cls)) && names.some((n) => re.test(n))) return type;
  return p.class === 'castle' ? 'castle' : p.class === 'stadium' ? 'stadium' : null;
}

/** 挑出路線附近最有名的幾個。OSM 名稱翻譯越多，代表越多人認識 */
export function findLandmarks({ vec, toU, half, rp, hidden, max = 8 }) {
  const seen = new Map();
  eachFeature(vec, 'poi', (f, t, ext) => {
    if (f.type !== 1) return; const p = f.properties, type = classify(p); if (!type) return;
    const n = 2 ** t.z, q = f.loadGeometry()[0][0], [x, z] = toU((t.x + q.x / ext) / n, (t.y + q.y / ext) / n);
    if (Math.max(Math.abs(x), Math.abs(z)) > half - 1.5) return;
    const langs = Object.keys(p).filter((k) => k.startsWith('name:')).length, name = p['name:zh-Hant'] || p['name:zh'] || p.name;
    const fame = langs + (BONUS[type] || 0) + (p.class === 'attraction' || p.class === 'castle' ? 2 : 0);
    if (fame < 5) return;
    const old = seen.get(name); if (!old || old.fame < fame) seen.set(name, { type, name, x, z, fame });
  });
  const out = [], path = rp.filter((_, i) => !hidden[i]);
  for (const l of [...seen.values()].sort((a, b) => b.fame - a.fame)) {
    if (out.length >= max) break;
    l.r = RADIUS[l.type] * SCALE / 1.12;
    // 壓到跑步路線時往外推，軌跡才不會從屋頂穿過
    for (let k = 0; k < 6; k++) { let d = 1e9, c = null; for (const p of path) { const e = Math.hypot(p[0] - l.x, p[1] - l.z); if (e < d) { d = e; c = p; } } const need = l.r + .3; if (!c || d >= need) break; const ux = d > .01 ? (l.x - c[0]) / d : 1, uz = d > .01 ? (l.z - c[1]) / d : 0; l.x = c[0] + ux * (need + .02); l.z = c[1] + uz * (need + .02); }
    if (Math.max(Math.abs(l.x), Math.abs(l.z)) > half - l.r - .1 || out.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.r + l.r + .25)) continue;
    out.push(l);
  }
  return out;
}

const SCALE = 1.5;
const RADIUS = { castle: 1.25, pagoda: .8, temple: 1.2, shrine: 1.15, church: 1.05, mosque: 1.15, gate: 1.1, tower: .95, memorial: 1.15, palace: 1.3, stadium: 1.35, dome: 1.25, wheel: 1.1 };

/** 從鏡頭看過去，(x,z) 處高 h、半寬 w 的樓會不會擋到地標。angles 為影片中鏡頭會經過的方位 */
export function blocks(marks, angles, pitch, x, z, h, w) {
  return marks.some((l) => {
    const dx = x - l.x, dz = z - l.z, r = l.r + w;
    if (dx * dx + dz * dz < r * r) return true; // 直接疊到基地
    return angles.some((a) => { const near = -Math.sin(a) * dx + Math.cos(a) * dz, side = Math.cos(a) * dx + Math.sin(a) * dz; return near > 0 && Math.abs(side) < l.r * .8 + w && h - (near - l.r * .5) * Math.tan(pitch) > .3; });
  });
}

/** 把造型寫進建築幾何。c = 配色，face = 正面朝向（弧度） */
export function buildLandmark(m, l, c, ground, face) {
  const cs = Math.cos(face), sn = Math.sin(face), y0 = ground, rgb = c.rgb, S = SCALE;
  const W = ([x, z]) => [l.x + (x * cs - z * sn) * S, l.z + (x * sn + z * cs) * S], W3 = ([x, y, z]) => { const q = W([x, z]); return [q[0], y0 + y * S, q[1]]; };
  const ngon = (n, rx, rz, x = 0, z = 0, a = 0) => Array.from({ length: n }, (_, i) => { const t = a - (i / n) * TAU; return [x + Math.cos(t) * rx, z + Math.sin(t) * rz]; });
  const rect = (x, z, w, d) => [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]];
  const solid = (P, Q, a, b, col, top = col) => m.prism(P.map(W), Q.map(W), y0 + a * S, y0 + b * S, 0, rgb(col), rgb(top), y0);
  const box = (x, z, w, d, a, b, col, top) => { const r = rect(x, z, w, d); solid(r, r, a, b, col, top); };
  const taper = (x, z, w, d, w2, d2, a, b, col) => solid(rect(x, z, w, d), rect(x, z, w2, d2), a, b, col);
  const cyl = (n, r, r2, a, b, col, x = 0, z = 0, k = 1, top) => solid(ngon(n, r, r * k, x, z, Math.PI / n), ngon(n, r2, r2 * k, x, z, Math.PI / n), a, b, col, top);
  const dome = (r, a, h, col, x = 0, z = 0, k = 1, n = 20) => { for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI / 2, u = (i + 1) / 6 * Math.PI / 2; cyl(n, r * Math.cos(t), Math.max(.01, r * Math.cos(u)), a + h * Math.sin(t), a + h * Math.sin(u), col, x, z, k); } };
  const beam = (a, b, w, col) => { // 任意方向的方柱：鐵塔、摩天輪
    const A = W3(a), B = W3(b), d = B.map((v, i) => v - A[i]), L = Math.hypot(...d) || 1, f = d.map((v) => v / L), up = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], nr = (v) => { const k = Math.hypot(...v); return v.map((e) => e / k); }, s = nr(cr(f, up)), t = cr(s, f), h = w * S / 2, at = (o, i, j) => o.map((v, k) => v + s[k] * i * h + t[k] * j * h), K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    K.forEach((p, i) => { const q = K[(i + 1) % 4], n = s.map((v, k) => v * (p[0] + q[0]) / 2 + t[k] * (p[1] + q[1]) / 2); m.quad(at(A, ...p), at(A, ...q), at(B, ...q), at(B, ...p), n, [[.5, 9], [.5, 9], [.5, 9], [.5, 9]], [0, 1, 18], rgb(col), y0); });
  };
  /** 東亞屋頂：外簷平緩、上段陡、加正脊 */
  const roof = (w, d, a, h, x = 0, z = 0, col = c.roof) => { taper(x, z, w, d, w * .78, d * .72, a, a + h * .32, col); taper(x, z, w * .78, d * .72, w * .56, d * .1, a + h * .32, a + h, col); box(x, z, w * .6, d * .09, a + h * .94, a + h * 1.1, c.trim); };
  const door = (x, z, w, h, a = 0) => box(x, z, w, .04, a, a + h, c.dark);

  ({
    castle() { taper(0, 0, 2, 1.8, 1.55, 1.35, 0, .6, c.stone); let w = 1.4, d = 1.2, y = .6; for (let i = 0; i < 4; i++) { box(0, 0, w, d, y, y + .42, c.wall); box(0, d / 2, w * .6, .03, y + .16, y + .28, c.dark); y += .42; if (i < 3) { taper(0, 0, w + .34, d + .34, w * .8, d * .8, y, y + .2, c.roof); y += .2; w *= .77; d *= .77; } } roof(w + .42, d + .42, y, .42); },
    pagoda() { cyl(8, .78, .74, 0, .16, c.stone); let r = .5, y = .16; for (let i = 0; i < 7; i++) { cyl(8, r, r, y, y + .3, c.wall); box(0, r * .93, r * .34, .05, y + .03, y + .22, c.dark); y += .3; cyl(8, r + .22, r * .86, y, y + .13, c.roof); y += .13; r *= .91; } cyl(8, r * .9, .02, y, y + .28, c.roof); cyl(6, .05, .02, y + .2, y + .75, c.gold); },
    temple() { box(0, 0, 2.1, 1.5, 0, .16, c.stone); box(0, .78, .6, .2, 0, .09, c.stone); box(0, -.05, 1.45, .9, .16, .72, c.wall2); for (let i = 0; i < 6; i++) cyl(8, .05, .05, .16, .72, c.accent, -.85 + i * .34, .56); for (const x of [-.45, 0, .45]) door(x, .41, .24, .4, .16); roof(2.15, 1.5, .72, .46); box(0, -.05, 1.1, .62, 1.0, 1.3, c.wall2); roof(1.6, 1.05, 1.3, .52, 0, -.05); for (const s of [-1, 1]) beam([s * .42, 1.84, -.05], [s * .62, 2.02, -.05], .07, c.gold); },
    shrine() { const y = 1.15, z = .85; for (const s of [-1, 1]) { cyl(10, .085, .07, 0, y, c.accent, s * .6, z); cyl(10, .11, .11, 0, .1, c.dark, s * .6, z); } box(0, z, 1.45, .1, .82, .92, c.accent); box(0, z, .1, .1, .92, 1.1, c.accent); box(0, z, 1.62, .15, y, y + .11, c.accent); box(0, z, 1.78, .2, y + .11, y + .2, c.dark); box(0, -.35, 1.5, 1.05, 0, .18, c.stone); box(0, -.4, 1.05, .62, .18, .66, c.wall); for (const x of [-.5, -.17, .17, .5]) cyl(8, .045, .045, .18, .66, c.accent, x, .05); door(0, -.07, .36, .34, .18); roof(1.65, 1.2, .66, .62, 0, -.35); for (const s of [-1, 1]) { beam([s * .46, 1.2, -.22], [s * .46, 1.6, -.48], .05, c.gold); beam([s * .46, 1.2, -.48], [s * .46, 1.6, -.22], .05, c.gold); } },
    church() { box(0, -.2, .8, 1.5, 0, .85, c.wall); solid(rect(0, -.2, .9, 1.58), rect(0, -.2, .02, 1.58), .85, 1.42, c.roof); box(0, -.45, 1.5, .5, 0, .8, c.wall); solid(rect(0, -.45, 1.56, .58), rect(0, -.45, 1.56, .02), .8, 1.26, c.roof); box(0, .68, .56, .56, 0, 1.75, c.wall); box(0, .68, .64, .64, 1.75, 1.83, c.stone); cyl(4, .42, .015, 1.83, 3.05, c.roof, 0, .68); beam([0, 3, .68], [0, 3.36, .68], .05, c.gold); beam([-.12, 3.22, .68], [.12, 3.22, .68], .05, c.gold); door(0, .97, .24, .46); cyl(16, .13, .13, 1.18, 1.2, c.dark, 0, .9); box(0, .965, .2, .03, 1.2, 1.5, c.dark); },
    mosque() { box(0, 0, 1.5, 1.4, 0, .75, c.wall); box(0, .74, .62, .12, 0, .9, c.wall2); door(0, .81, .3, .56); cyl(20, .6, .6, .75, .95, c.wall); dome(.64, .95, .72, c.roof); beam([0, 1.66, 0], [0, 1.95, 0], .05, c.gold); for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { cyl(10, .12, .085, 0, 1.85, c.wall, x * .88, z * .84); cyl(10, .15, .15, 1.45, 1.53, c.stone, x * .88, z * .84); cyl(10, .12, .01, 1.85, 2.25, c.roof, x * .88, z * .84); dome(.24, .75, .24, c.roof, x * .52, z * .48, 1, 12); } },
    gate() { taper(0, 0, 2.1, .95, 1.92, .8, 0, 1.0, c.stone); box(0, .47, .46, .06, 0, .5, c.dark); cyl(16, .23, .23, .38, .4, c.dark, 0, .47); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) box(-.84 + i * .24, s * .37, .13, .08, 1.0, 1.12, c.stone); box(0, 0, 1.3, .5, 1.0, 1.42, c.wall2); for (let i = 0; i < 5; i++) cyl(8, .04, .04, 1.0, 1.42, c.accent, -.6 + i * .3, .32); roof(1.85, .98, 1.42, .3); box(0, 0, .95, .34, 1.66, 1.92, c.wall2); roof(1.4, .74, 1.92, .42); },
    tower() { const P = (y) => .78 * (1 - y / 4.3) ** 2.1 + .07, H = [0, .55, 1.1, 1.6, 2.15, 2.7, 3.2, 3.6], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < H.length - 1; i++) { const a = H[i], b = H[i + 1], p = P(a), q = P(b), w = .085 - i * .006; K.forEach(([x, z], k) => { const [u, v] = K[(k + 1) % 4]; beam([x * p, a, z * p], [x * q, b, z * q], w, c.accent); beam([x * p, a, z * p], [u * q, b, v * q], w * .55, c.accent); beam([u * p, a, v * p], [x * q, b, z * q], w * .55, c.accent); beam([x * q, b, z * q], [u * q, b, v * q], w * .6, c.accent); }); } box(0, 0, .74, .74, 1.56, 1.82, c.wall, c.stone); box(0, 0, .34, .34, 2.84, 3.02, c.wall, c.stone); beam([0, 3.5, 0], [0, 4.5, 0], .07, c.gold); },
    memorial() { box(0, 0, 2.05, 2.05, 0, .2, c.stone); box(0, 0, 1.7, 1.7, .2, .4, c.stone); box(0, 1.02, .5, .24, 0, .2, c.wall); box(0, 0, 1.2, 1.2, .4, 1.3, c.wall); door(0, .61, .34, .62, .4); cyl(8, 1.0, .68, 1.3, 1.52, c.blue); cyl(8, .66, .66, 1.52, 1.72, c.wall); cyl(8, .86, .42, 1.72, 1.98, c.blue); cyl(8, .42, .03, 1.98, 2.42, c.blue); cyl(8, .06, .02, 2.4, 2.66, c.gold); },
    palace() { box(0, 0, 2.3, 1.3, 0, .14, c.stone); box(0, -.1, 2.05, .9, .14, .84, c.wall); box(0, .1, .8, 1.0, .14, 1.0, c.wall); for (let i = 0; i < 6; i++) cyl(10, .05, .045, .14, .92, c.stone, -.35 + i * .14, .68); solid(rect(0, .34, .96, .84), rect(0, .34, .02, .84), .96, 1.28, c.roof); for (const s of [-1, 1]) { box(s * .74, -.1, .7, 1.0, .84, .92, c.stone); for (let i = 0; i < 3; i++) door(s * (.5 + i * .2), .36, .09, .34, .3); } cyl(20, .34, .34, 1.0, 1.3, c.wall, 0, -.15); dome(.36, 1.3, .36, c.blue, 0, -.15); beam([0, 1.64, -.15], [0, 1.92, -.15], .045, c.gold); },
    stadium() { const N = 28, k = .78, ring = (r) => ngon(N, r, r * k); const A = ring(1.22), B = ring(1.3), C = ring(.72); cyl(N, .74, .74, 0, .05, c.green, 0, 0, k); for (let i = 0; i < N; i++) { const j = (i + 1) % N, hi = .62 + .16 * Math.abs(Math.cos(i / N * TAU)); const q = [A[i], A[j], C[j], C[i]]; const a = W3([A[i][0], 0, A[i][1]]), b = W3([A[j][0], 0, A[j][1]]), e = W3([B[j][0], hi, B[j][1]]), f = W3([B[i][0], hi, B[i][1]]), g = W3([C[j][0], .08, C[j][1]]), h = W3([C[i][0], .08, C[i][1]]); const o = W(q[0]), nx = (o[0] - l.x), nz = (o[1] - l.z), L = Math.hypot(nx, nz); m.quad(a, b, e, f, [nx / L, 0, nz / L], [[0, 9], [1, 9], [1, 9], [0, 9]], [0, 2, 18], rgb(i % 2 ? c.wall : c.stone), y0); m.quad(b, a, f, e, [-nx / L, 0, -nz / L], [[0, 9], [1, 9], [1, 9], [0, 9]], [0, 2, 18], rgb(i % 2 ? c.wall : c.stone), y0); m.quad(f, h, g, e, [-nx / L * .6, .8, -nz / L * .6], [[0, 9], [1, 9], [1, 9], [0, 9]], [0, 2, 18], rgb(i % 4 < 2 ? c.accent : c.roof), y0); } for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { beam([x * 1.0, 0, z * .82], [x * 1.0, 1.35, z * .82], .05, c.dark); box(x * 1.0, z * .82, .26, .08, 1.3, 1.46, c.wall); } },
    dome() { cyl(28, 1.2, 1.24, 0, .36, c.wall, 0, 0, .84); cyl(28, 1.28, 1.28, .36, .43, c.stone, 0, 0, .84); dome(1.22, .43, .72, c.stone, 0, 0, .84, 28); for (let i = 0; i < 7; i++) { const t = Math.PI * i / 7, pt = (u) => [Math.cos(t) * Math.cos(u) * 1.235, .43 + .735 * Math.sin(u), Math.sin(t) * Math.cos(u) * 1.235 * .84]; for (let k = 0; k < 10; k++) beam(pt(k / 10 * Math.PI), pt((k + 1) / 10 * Math.PI), .035, c.accent); } door(0, 1.03, .5, .24); },
    wheel() { const R = 1.3, cy = 1.62, N = 20, at = (i, r, z) => [Math.cos(i / N * TAU) * r, cy + Math.sin(i / N * TAU) * r, z]; box(0, 0, 1.3, .8, 0, .14, c.stone); for (const z of [-.16, .16]) { for (let i = 0; i < N; i++) { beam(at(i, R, z), at(i + 1, R, z), .05, c.accent); if (i % 2 === 0) beam([0, cy, z], at(i, R, z), .022, c.stone); } for (const s of [-1, 1]) beam([s * .55, .1, z * 2], [0, cy, z * 1.3], .07, c.wall); } for (let i = 0; i < N; i += 2) { const p = at(i, R + .02, 0); beam([p[0], p[1] - .2, 0], [p[0], p[1] - .02, 0], .17, [c.roof, c.gold, c.blue][i / 2 % 3]); } beam([0, cy, -.28], [0, cy, .28], .16, c.gold); },
  })[l.type]();
}
