// 投影、隱私遮蔽、重新取樣與鏡頭用的平滑路徑
import { haversine } from './stats.js';

export const mercX = (lon) => lon / 360 + 0.5;
export const mercY = (lat) => {
  const s = Math.sin(lat * Math.PI / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
export const EARTH_KM = 40075.016686;

const PRIVACY_M = 200;

function seeded(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}

/** 起終點 200 公尺內全部隱藏（含中途再次經過）。圓心略偏移，避免由缺口反推出住家。 */
function hiddenMask(points) {
  const zones = [points[0], points[points.length - 1]].map((p) => {
    // 起終點很近時四捨五入會得到同一個亂數種子，兩個圓會幾乎重疊
    const rnd = seeded(`${p.lat.toFixed(3)},${p.lon.toFixed(3)}`);
    const ang = rnd() * 2 * Math.PI, off = 30 + rnd() * 50;
    return {
      lat: p.lat + (off * Math.sin(ang)) / 111320,
      lon: p.lon + (off * Math.cos(ang)) / (111320 * Math.cos(p.lat * Math.PI / 180)),
    };
  });
  return points.map((p) => zones.some((z) => haversine(z, p) < PRIVACY_M + 80));
}

export function buildRoute(points, stats, { privacy = false } = {}) {
  const total = stats.total;
  const hidden = privacy ? hiddenMask(points) : points.map(() => false);
  if (hidden.filter(Boolean).length > points.length * 0.8) {
    return { error: '這條路線幾乎都在起終點 200 公尺內，開啟隱私後沒有軌跡可以顯示。請關閉隱私開關再試一次。' };
  }
  // 依距離等間隔重新取樣
  const step = Math.max(12, total / 4000);
  const n = Math.max(2, Math.ceil(total / step) + 1);
  const s = { n, d: new Float64Array(n), mx: new Float64Array(n), my: new Float64Array(n), hidden: new Uint8Array(n) };
  let j = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / (n - 1);
    while (j < points.length - 2 && stats.dist[j + 1] < target) j++;
    const w = stats.dist[j + 1] - stats.dist[j];
    const u = w > 0 ? Math.min(1, Math.max(0, (target - stats.dist[j]) / w)) : 0;
    const a = points[j], b = points[j + 1];
    s.d[i] = target;
    s.mx[i] = mercX(a.lon + (b.lon - a.lon) * u);
    s.my[i] = mercY(a.lat + (b.lat - a.lat) * u);
    s.hidden[i] = hidden[j] || hidden[j + 1] ? 1 : 0;
  }
  // 隱藏區段以前後可見點直線替代，任何畫面計算都碰不到真實座標
  for (let i = 0; i < n; i++) {
    if (!s.hidden[i]) continue;
    let e = i; while (e < n && s.hidden[e]) e++;
    const a = i - 1, b = e;
    for (let k = i; k < e; k++) {
      const ia = a >= 0 ? a : b, ib = b < n ? b : a;
      const u = ib > ia ? (k - ia) / (ib - ia) : 0;
      s.mx[k] = s.mx[ia] + (s.mx[ib] - s.mx[ia]) * u;
      s.my[k] = s.my[ia] + (s.my[ib] - s.my[ia]) * u;
    }
    i = e;
  }
  const lat0 = Math.atan(Math.sinh(Math.PI * (1 - 2 * s.my[0]))) * 180 / Math.PI;
  s.kmPerUnit = EARTH_KM * Math.cos(lat0 * Math.PI / 180);
  s.total = total;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, s.mx[i]); x1 = Math.max(x1, s.mx[i]);
    y0 = Math.min(y0, s.my[i]); y1 = Math.max(y1, s.my[i]);
  }
  s.bbox = { x0, x1, y0, y1 };
  return s;
}

/** 高斯平滑，sigmaKm 為沿路徑的距離。 */
export function smooth(arr, route, sigmaKm) {
  const n = arr.length, step = route.total / 1000 / (n - 1);
  const r = Math.min(n - 1, Math.ceil((2.5 * sigmaKm) / step));
  const w = Array.from({ length: r + 1 }, (_, k) => Math.exp(-0.5 * ((k * step) / sigmaKm) ** 2));
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0;
    for (let k = -r; k <= r; k++) {
      const q = Math.min(n - 1, Math.max(0, i + k)), ww = w[Math.abs(k)];
      a += arr[q] * ww; b += ww;
    }
    out[i] = a / b;
  }
  return out;
}
