// 距離、移動時間與每公里分段

const RAD = Math.PI / 180;
export function haversine(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(s)));
}

const STOP_SPEED = 0.6; // m/s，低於此視為停下（約 28 分/公里）
const WINDOW = 5;       // 秒，計算速度的前後視窗
const MIN_TAIL = 50;    // 公尺，尾段短於此不另列一條

function cumulative(points) {
  const n = points.length;
  const d = new Float64Array(n);
  const device = points.filter((p) => p.dist !== null).length > n * 0.8
    && points[n - 1].dist !== null && points[n - 1].dist - (points.find((p) => p.dist !== null)?.dist ?? 0) > 100;
  if (device) {
    const base = points.find((p) => p.dist !== null).dist;
    let last = 0;
    for (let i = 0; i < n; i++) {
      if (points[i].dist !== null) last = points[i].dist - base;
      d[i] = last;
    }
  } else {
    // 沒有裝置距離：移動超過 3 公尺才累計，避免停等時的 GPS 飄移灌水
    let anchor = points[0];
    for (let i = 1; i < n; i++) {
      const s = haversine(anchor, points[i]);
      if (s >= 3) { d[i] = d[i - 1] + s; anchor = points[i]; } else d[i] = d[i - 1];
    }
  }
  return d;
}

function movingTime(points, d) {
  const n = points.length;
  const m = new Float64Array(n);
  let lo = 0, hi = 0;
  for (let i = 1; i < n; i++) {
    const a = points[i - 1].t, b = points[i].t, dt = b - a;
    let speed;
    if (dt >= WINDOW * 2) speed = (d[i] - d[i - 1]) / dt;
    else {
      const mid = (a + b) / 2;
      while (lo < i - 1 && points[lo + 1].t <= mid - WINDOW) lo++;
      if (hi < i) hi = i;
      while (hi < n - 1 && points[hi].t < mid + WINDOW) hi++;
      speed = (d[hi] - d[lo]) / (points[hi].t - points[lo].t);
    }
    m[i] = m[i - 1] + (speed >= STOP_SPEED ? dt : 0);
  }
  return m;
}

function at(xs, ys, x) {
  let lo = 0, hi = xs.length - 1;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[hi]) return ys[hi];
  while (hi - lo > 1) { const k = (lo + hi) >> 1; if (xs[k] < x) lo = k; else hi = k; }
  const w = xs[hi] - xs[lo];
  return w > 0 ? ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / w : ys[lo];
}

/** @param basis 'moving' 移動時間 | 'elapsed' 總經過時間 */
export function analyze(points, basis = 'moving') {
  const d = cumulative(points);
  const total = d[d.length - 1];
  const elapsedArr = Float64Array.from(points, (p) => p.t - points[0].t);
  const movingArr = movingTime(points, d);
  const T = basis === 'elapsed' ? elapsedArr : movingArr;
  const time = T[T.length - 1];

  const splits = [];
  for (let k = 0; k * 1000 < total; k++) {
    const a = k * 1000, b = Math.min(total, a + 1000);
    const full = b - a >= 999.5;
    if (!full && b - a < MIN_TAIL && k > 0) break;
    const sec = at(d, T, b) - at(d, T, a);
    splits.push({ km: k + 1, meters: b - a, sec, pace: sec / ((b - a) / 1000), full });
  }
  // 最快配速只看完整公里；整趟不足 1 公里時才用尾段
  const ranked = splits.some((s) => s.full) ? splits.filter((s) => s.full) : splits;
  const bestPace = Math.min(...ranked.map((s) => s.pace));
  for (const s of splits) {
    s.ratio = Math.min(1, bestPace / s.pace); // 速度比例 = 長條長度
    s.best = ranked.includes(s) && s.pace === bestPace;
  }
  return {
    total, time, moving: movingArr[movingArr.length - 1], elapsed: elapsedArr[elapsedArr.length - 1],
    avgPace: time / (total / 1000), bestPace, splits, dist: d, start: points[0].t,
  };
}

export const fmtPace = (s) => {
  if (!Number.isFinite(s)) return '--';
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
};
export const fmtTime = (s) => {
  const r = Math.round(s), h = Math.floor(r / 3600);
  const mm = String(Math.floor((r % 3600) / 60)), ss = String(r % 60).padStart(2, '0');
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
};
export const fmtKm = (m) => (m / 1000).toFixed(2);
export const MAX_SECONDS = 15;
/** 影片秒數：進場 1 秒 + 每公里 1 秒 + 退場 1 秒，最長 15 秒；更長的里程以加速播放塞進去 */
export const videoSeconds = (m) => Math.min(m / 1000 + 2, MAX_SECONDS);
/** 影片第 sec 秒跑到第幾公里 */
export const kmAt = (sec, m) => Math.min(m / 1000, Math.max(0, (sec - 1) / (videoSeconds(m) - 2)) * m / 1000);
