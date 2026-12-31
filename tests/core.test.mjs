import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { parseTcx, parseGpx, mergeActivity, TrackError } from '../js/parse.js';
import { analyze, fmtPace, fmtTime, fmtKm, videoSeconds, haversine } from '../js/stats.js';
import { buildRoute } from '../js/route.js';

const M = 1 / 111194.93; // 每公尺的緯度
const iso = (s) => new Date(1.79e12 + s * 1000).toISOString();
// segs: [[秒, 公尺], ...] 每秒一點
function make(segs) {
  const pts = [[0, 0]]; let t = 0, d = 0;
  for (const [sec, m] of segs) for (let i = 0; i < sec; i++) { t++; d += m / sec; pts.push([t, d]); }
  return pts;
}
const gpx = (pts, { time = true } = {}) => `<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>晨跑</name><type>running</type><trkseg>${pts.map(([t, d]) => `<trkpt lat="${24 + d * M}" lon="121"><ele>10</ele>${time ? `<time>${iso(t)}</time>` : ''}</trkpt>`).join('')}</trkseg></trk></gpx>`;
const tcx = (pts, { pos = true, shift = 0 } = {}) => `<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Lap><Track>${pts.map(([t, d]) => `<Trackpoint><Time>${iso(t + shift)}</Time>${pos ? `<Position><LatitudeDegrees>${24 + d * M}</LatitudeDegrees><LongitudeDegrees>121</LongitudeDegrees></Position>` : ''}<DistanceMeters>${d}</DistanceMeters></Trackpoint>`).join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
const T = (x) => parseTcx(x, DOMParser), G = (x) => parseGpx(x, DOMParser);
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test('每公里分段、最快配速與長條比例', () => {
  const run = make([[300, 1000], [360, 1000], [330, 1000], [60, 200]]);
  const s = analyze(mergeActivity(T(tcx(run)), null).points);
  assert.equal(s.splits.length, 4);
  [300, 360, 330].forEach((v, i) => near(s.splits[i].pace, v, 0.6));
  near(s.splits[3].pace, 300, 1);
  near(s.splits[3].meters, 200, 0.5);
  assert.deepEqual(s.splits.map((x) => x.best), [true, false, false, false]);
  assert.equal(s.splits[0].ratio, 1);
  near(s.splits[1].ratio, 300 / 360, 0.003);
  near(videoSeconds(s.total), 5.2, 1e-6);
});

test('尾段再快也不算最快公里，且長條不超過滿格', () => {
  const s = analyze(mergeActivity(T(tcx(make([[300, 1000], [310, 1000], [40, 200]]))), null).points);
  assert.equal(s.splits[0].best, true);
  assert.equal(s.splits[2].best, false);
  assert.equal(s.splits[2].ratio, 1);
});

test('停下的時間只從移動時間扣除', () => {
  const run = make([[300, 1000], [120, 0], [300, 1000]]);
  for (const src of [[T(tcx(run)), null], [null, G(gpx(run))]]) {
    const p = mergeActivity(...src).points;
    near(analyze(p, 'moving').time, 600, 10);
    near(analyze(p, 'elapsed').time, 720, 0.01);
  }
});

test('GPX 與 TCX 結果一致', () => {
  const run = make([[300, 1000], [360, 1000]]);
  const a = analyze(mergeActivity(T(tcx(run)), null).points), b = analyze(mergeActivity(null, G(gpx(run))).points);
  near(a.total, b.total, 6);
  near(a.avgPace, b.avgPace, 2);
});

test('TCX 缺座標時用 GPX 補上', () => {
  const run = make([[300, 1000]]);
  const m = mergeActivity(T(tcx(run, { pos: false })), G(gpx(run)));
  near(haversine(m.points[0], m.points[m.points.length - 1]), 1000, 1);
  assert.equal(m.name, '晨跑');
});

test('錯誤情境給出明確訊息', () => {
  const run = make([[300, 1000]]);
  assert.throws(() => mergeActivity(null, G(gpx(run, { time: false }))), /沒有時間資料/);
  assert.throws(() => mergeActivity(T(tcx(run, { shift: 86400 })), G(gpx(run))), /不是同一次活動/);
  assert.throws(() => mergeActivity(T(tcx(run, { pos: false })), null), /沒有 GPS 座標/);
  assert.throws(() => mergeActivity(null, null), TrackError);
});

test('隱私開關：起終點 200 公尺內的真實座標不會出現在輸出路徑', () => {
  const p = mergeActivity(T(tcx(make([[1500, 5000]]))), null).points;
  const st = analyze(p);
  const r = buildRoute(p, st, { privacy: true });
  const lat = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
  for (let i = 0; i < r.n; i++) {
    const q = { lat: lat(r.my[i]), lon: (r.mx[i] - 0.5) * 360 };
    assert.ok(haversine(q, p[0]) >= 200 && haversine(q, p[p.length - 1]) >= 200, `第 ${i} 點太近`);
  }
  near(r.total, 5000, 1);
  assert.equal(buildRoute(p, st, { privacy: false }).hidden.some(Boolean), false);
});

test('範例檔可正常解析', () => {
  const s = analyze(mergeActivity(T(readFileSync(new URL('../samples/sun-moon-lake.tcx', import.meta.url), 'utf8')), null).points);
  assert.ok(s.total > 15000 && s.elapsed - s.moving > 80);
});

test('格式', () => {
  assert.equal(fmtPace(299.6), '5:00');
  assert.equal(fmtTime(3725), '1:02:05');
  assert.equal(fmtTime(59.7), '1:00');
  assert.equal(fmtKm(12349), '12.34');
});
