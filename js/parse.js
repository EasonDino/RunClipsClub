// 活動檔解析（FIT 見 fit.js）。輸出統一格式的軌跡點：{t:秒(epoch), lat, lon, ele, dist}
// dist 為裝置記錄的累積公尺；沒有就是 null，由 stats.js 以座標計算。

import { isFit, isZip, parseFit, unzip } from './fit.js';

const els = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const child = (node, name) => {
  for (const c of node.children || Array.from(node.childNodes)) if (c.localName === name) return c;
  return null;
};
const num = (node) => {
  if (!node) return null;
  const v = parseFloat(node.textContent);
  return Number.isFinite(v) ? v : null;
};
const time = (node) => {
  if (!node) return null;
  const v = Date.parse(node.textContent.trim());
  return Number.isFinite(v) ? v / 1000 : null;
};

export class TrackError extends Error {}

function toDoc(text, Parser) {
  const doc = new Parser().parseFromString(text.replace(/^\uFEFF/, '').trimStart(), 'text/xml');
  if (!doc || !doc.documentElement || els(doc, 'parsererror').length) {
    throw new TrackError('檔案內容不是完整的 XML，請從 Garmin Connect 重新匯出一次。');
  }
  return doc;
}

export function parseTcx(text, Parser = globalThis.DOMParser) {
  const doc = toDoc(text, Parser);
  const acts = els(doc, 'Activity');
  if (!acts.length) throw new TrackError('這個 TCX 檔裡找不到活動紀錄。');
  // 多個活動時取軌跡點最多的那個
  const act = acts.map((a) => [a, els(a, 'Trackpoint').length]).sort((a, b) => b[1] - a[1])[0][0];
  const points = [];
  for (const tp of els(act, 'Trackpoint')) {
    const pos = child(tp, 'Position');
    points.push({
      t: time(child(tp, 'Time')),
      lat: pos ? num(child(pos, 'LatitudeDegrees')) : null,
      lon: pos ? num(child(pos, 'LongitudeDegrees')) : null,
      ele: num(child(tp, 'AltitudeMeters')),
      dist: num(child(tp, 'DistanceMeters')),
    });
  }
  return { kind: 'tcx', name: '', sport: act.getAttribute('Sport') || '', points };
}

export function parseGpx(text, Parser = globalThis.DOMParser) {
  const doc = toDoc(text, Parser);
  const trks = els(doc, 'trk');
  if (!trks.length) throw new TrackError('這個 GPX 檔裡找不到軌跡（trk）。');
  const trk = trks.map((a) => [a, els(a, 'trkpt').length]).sort((a, b) => b[1] - a[1])[0][0];
  const points = els(trk, 'trkpt').map((p) => ({
    t: time(child(p, 'time')),
    lat: parseFloat(p.getAttribute('lat')),
    lon: parseFloat(p.getAttribute('lon')),
    ele: num(child(p, 'ele')),
    dist: null,
  }));
  const name = child(trk, 'name');
  const type = child(trk, 'type');
  return { kind: 'gpx', name: name ? name.textContent.trim() : '', sport: type ? type.textContent.trim() : '', points };
}

const hasPos = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && !(p.lat === 0 && p.lon === 0);

/** 去除沒有時間、時間倒退或重複的點。 */
function clean(points) {
  const out = [];
  let lastT = -Infinity;
  let lastD = 0;
  for (const p of points) {
    if (p.t === null || p.t <= lastT) continue;
    const q = { ...p };
    if (q.dist !== null) {
      if (q.dist < lastD) q.dist = lastD;
      lastD = q.dist;
    }
    lastT = p.t;
    out.push(q);
  }
  return out;
}

/** 缺座標或高度的點，以前後點依時間內插。 */
function fillPositions(points) {
  const idx = [];
  points.forEach((p, i) => hasPos(p) && idx.push(i));
  if (idx.length < 2) return [];
  const out = points.slice(idx[0], idx[idx.length - 1] + 1);
  const base = idx[0];
  for (let k = 0; k + 1 < idx.length; k++) {
    const a = points[idx[k]], b = points[idx[k + 1]];
    for (let i = idx[k] + 1; i < idx[k + 1]; i++) {
      const u = (points[i].t - a.t) / (b.t - a.t);
      out[i - base] = { ...points[i], lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u };
    }
  }
  return out;
}

/** 由檔案內容判斷格式並解析；ZIP 會展開。回傳 [{kind, points, ...}] */
export async function readActivityFile(bytes, Parser = globalThis.DOMParser) {
  if (isZip(bytes)) {
    const inner = await unzip(bytes);
    if (!inner.length) throw new TrackError('這個 ZIP 裡沒有 FIT、TCX 或 GPX 檔。');
    return (await Promise.all(inner.map((f) => readActivityFile(f.bytes, Parser)))).flat();
  }
  if (isFit(bytes)) {
    const f = parseFit(bytes);
    if (!f.points.length) throw new TrackError('這個 FIT 檔裡沒有軌跡紀錄，可能是設定檔或訓練計畫，不是活動檔。');
    return [f];
  }
  const text = new TextDecoder().decode(bytes);
  if (/<TrainingCenterDatabase/i.test(text)) return [parseTcx(text, Parser)];
  if (/<gpx[\s>]/i.test(text)) return [parseGpx(text, Parser)];
  throw new TrackError('看不出這是 FIT、TCX 或 GPX 檔。請到 Garmin Connect 的活動頁，從右上角選單匯出。');
}

const RANK = { fit: 0, tcx: 1, gpx: 2 };
const span = (p) => [p[0].t, p[p.length - 1].t];
export const sameActivity = (a, b) => {
  const [a0, a1] = span(a), [b0, b1] = span(b);
  return Math.min(a1, b1) - Math.max(a0, b0) >= 0.5 * Math.min(a1 - a0, b1 - b0);
};

/** 合併同一次活動的檔案（1 個以上）。優先順序 FIT > TCX > GPX，主檔缺座標時由其他檔補上。 */
export function mergeActivity(files) {
  const list = files.filter(Boolean).map((f) => ({ ...f, points: clean(f.points) })).sort((a, b) => RANK[a.kind] - RANK[b.kind]);
  if (!list.length) throw new TrackError('請先選擇 FIT、TCX 或 GPX 檔。');
  const warnings = [], timed = list.filter((f) => f.points.length > 1);
  if (!timed.length) throw new TrackError('檔案裡沒有時間資料，無法計算配速。請改用活動紀錄匯出的檔案，不要用路線檔。');
  if (timed.length < list.length) warnings.push('其中一個檔案沒有時間資料，已略過。');
  const main = timed[0]; let points = main.points;
  for (const o of timed.slice(1)) if (!sameActivity(points, o.points)) throw new TrackError('這些檔案的時間對不上，看起來不是同一次活動。請移除不要的檔案。');
  if (points.filter(hasPos).length < points.length * 0.5) {
    const g = timed.slice(1).find((o) => o.points.filter(hasPos).length > o.points.length * 0.5)?.points.filter(hasPos);
    if (g) {
      let j = 0;
      points = points.map((p) => {
        while (j + 1 < g.length && g[j + 1].t <= p.t) j++;
        const a = g[j], b = g[Math.min(j + 1, g.length - 1)];
        const u = b.t > a.t ? Math.min(1, Math.max(0, (p.t - a.t) / (b.t - a.t))) : 0;
        return { ...p, lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u, ele: p.ele ?? a.ele };
      });
    }
  }
  points = fillPositions(points);
  if (points.length < 2) throw new TrackError('檔案裡沒有 GPS 座標（可能是室內跑步），無法產生軌跡影片。');
  if (main.truncated) warnings.push('這個 FIT 檔不完整，只讀到可用的部分。');
  const sport = (list.find((f) => f.sport)?.sport || '').toLowerCase();
  if (sport && !/run|other$|generic|walk|hik|trail/.test(sport)) warnings.push('這份紀錄的類型不是跑步，仍會以每公里配速呈現。');
  return { name: list.find((f) => f.name)?.name || '', points, warnings };
}
