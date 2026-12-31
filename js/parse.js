// TCX / GPX 解析。輸出統一格式的軌跡點：{t:秒(epoch), lat, lon, ele, dist}
// dist 為裝置記錄的累積公尺；沒有就是 null，由 stats.js 以座標計算。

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

/** 合併 TCX 與 GPX（至少一個）。TCX 為主，缺座標時以 GPX 補上。 */
export function mergeActivity(tcx, gpx) {
  if (!tcx && !gpx) throw new TrackError('請先選擇 TCX 或 GPX 檔。');
  const warnings = [];
  const t = tcx && clean(tcx.points);
  const g = gpx && clean(gpx.points);
  if (gpx && !g.length) {
    if (!t || !t.length) throw new TrackError('這個 GPX 沒有時間資料，無法計算配速。請改用活動紀錄匯出的檔案，不要用路線檔。');
    warnings.push('GPX 沒有時間資料，已略過，只使用 TCX。');
  }
  if (tcx && !t.length && !(g && g.length)) throw new TrackError('這個 TCX 沒有時間資料，無法計算配速。');

  let points = t && t.length ? t : g;
  if (t && t.length && g && g.length) {
    const overlap = Math.min(t[t.length - 1].t, g[g.length - 1].t) - Math.max(t[0].t, g[0].t);
    if (overlap < 0.5 * Math.min(t[t.length - 1].t - t[0].t, g[g.length - 1].t - g[0].t)) {
      throw new TrackError('兩個檔案的時間對不上，看起來不是同一次活動。請確認後重新選擇。');
    }
    if (t.filter(hasPos).length < t.length * 0.5) {
      let j = 0;
      points = t.map((p) => {
        while (j + 1 < g.length && g[j + 1].t <= p.t) j++;
        const a = g[j], b = g[Math.min(j + 1, g.length - 1)];
        const u = b.t > a.t ? Math.min(1, Math.max(0, (p.t - a.t) / (b.t - a.t))) : 0;
        return { ...p, lat: a.lat + (b.lat - a.lat) * u, lon: a.lon + (b.lon - a.lon) * u, ele: p.ele ?? a.ele };
      });
    }
  }
  points = fillPositions(points);
  if (points.length < 2) throw new TrackError('檔案裡沒有 GPS 座標（可能是室內跑步），無法產生軌跡影片。');
  const sport = (tcx?.sport || gpx?.sport || '').toLowerCase();
  if (sport && !/run|other|walk|hik|trail/.test(sport)) warnings.push('這份紀錄的類型不是跑步，仍會以每公里配速呈現。');
  return { name: gpx?.name || '', points, warnings };
}
