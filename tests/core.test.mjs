import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMParser } from '@xmldom/xmldom';
import { parseTcx, parseGpx, mergeActivity, TrackError } from '../js/parse.js';
import { analyze, fmtPace, fmtTime, fmtKm, haversine } from '../js/stats.js';
import { videoSeconds, shotAt } from '../js/camera.js';
import { isFit, parseFit } from '../js/fit.js';
import { readActivityFile } from '../js/parse.js';
import { deflateRawSync } from 'node:zlib';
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
const merge2 = (...files) => mergeActivity(files);
const T = (x) => parseTcx(x, DOMParser), G = (x) => parseGpx(x, DOMParser);
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test('每公里分段、最快配速與長條比例', () => {
  const run = make([[300, 1000], [360, 1000], [330, 1000], [60, 200]]);
  const s = analyze(merge2(T(tcx(run)), null).points);
  assert.equal(s.splits.length, 4);
  [300, 360, 330].forEach((v, i) => near(s.splits[i].pace, v, 0.6));
  near(s.splits[3].pace, 300, 1);
  near(s.splits[3].meters, 200, 0.5);
  assert.deepEqual(s.splits.map((x) => x.best), [true, false, false, false]);
  assert.equal(s.splits[0].ratio, 1);
  near(s.splits[1].ratio, 300 / 360, 0.003);
  near(videoSeconds(s.total), 9.2, 1e-6);
});

test('尾段再快也不算最快公里，且長條不超過滿格', () => {
  const s = analyze(merge2(T(tcx(make([[300, 1000], [310, 1000], [40, 200]]))), null).points);
  assert.equal(s.splits[0].best, true);
  assert.equal(s.splits[2].best, false);
  assert.equal(s.splits[2].ratio, 1);
});

test('停下的時間只從移動時間扣除', () => {
  const run = make([[300, 1000], [120, 0], [300, 1000]]);
  for (const src of [[T(tcx(run)), null], [null, G(gpx(run))]]) {
    const p = merge2(...src).points;
    near(analyze(p, 'moving').time, 600, 10);
    near(analyze(p, 'elapsed').time, 720, 0.01);
  }
});

test('GPX 與 TCX 結果一致', () => {
  const run = make([[300, 1000], [360, 1000]]);
  const a = analyze(merge2(T(tcx(run)), null).points), b = analyze(merge2(null, G(gpx(run))).points);
  near(a.total, b.total, 6);
  near(a.avgPace, b.avgPace, 2);
});

test('TCX 缺座標時用 GPX 補上', () => {
  const run = make([[300, 1000]]);
  const m = merge2(T(tcx(run, { pos: false })), G(gpx(run)));
  near(haversine(m.points[0], m.points[m.points.length - 1]), 1000, 1);
  assert.equal(m.name, '晨跑');
});

test('錯誤情境給出明確訊息', () => {
  const run = make([[300, 1000]]);
  assert.throws(() => merge2(null, G(gpx(run, { time: false }))), /沒有時間資料/);
  assert.throws(() => merge2(T(tcx(run, { shift: 86400 })), G(gpx(run))), /不是同一次活動/);
  assert.throws(() => merge2(T(tcx(run, { pos: false })), null), /沒有 GPS 座標/);
  assert.throws(() => merge2(null, null), TrackError);
});

test('隱私開關：起終點 200 公尺內的真實座標不會出現在輸出路徑', () => {
  const p = merge2(T(tcx(make([[1500, 5000]]))), null).points;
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
  const s = analyze(merge2(T(readFileSync(new URL('../samples/sun-moon-lake.tcx', import.meta.url), 'utf8')), null).points);
  assert.ok(s.total > 15000 && s.elapsed - s.moving > 80);
});

test('格式', () => {
  assert.equal(fmtPace(299.6), '5:00');
  assert.equal(fmtTime(3725), '1:02:05');
  assert.equal(fmtTime(59.7), '1:00');
  assert.equal(fmtKm(12349), '12.35');
});

// 依 FIT 協定組出測試檔：含大小端、開發者欄位、壓縮時間戳
function fit(pts, { be = false, dev = false, compressed = false, sport = 1 } = {}) {
  const b = [], u8 = (x) => b.push(x & 255), u16 = (x) => (be ? [x >> 8, x] : [x, x >> 8]).forEach(u8), u32 = (x) => { x >>>= 0; const a = [x & 255, (x >>> 8) & 255, (x >>> 16) & 255, x >>> 24]; (be ? a.reverse() : a).forEach(u8); };
  const semi = (d) => Math.round(d * 2 ** 31 / 180), t0 = Math.floor(1.79e9) - 631065600;
  const def = (local, mesg, fields, d) => { u8(0x40 | local | (d ? 0x20 : 0)); u8(0); u8(be ? 1 : 0); u16(mesg); u8(fields.length); fields.flat().forEach(u8); if (d) { u8(1); u8(0); u8(3); u8(0); } };
  def(0, 20, [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [5, 4, 0x86], [78, 4, 0x86], [3, 1, 0x02]], dev);
  def(1, 20, [[0, 4, 0x85], [1, 4, 0x85], [5, 4, 0x86]]);
  def(2, 18, [[253, 4, 0x86], [5, 1, 0]]);
  pts.forEach(([t, d], i) => {
    const pos = i !== 3, la = pos ? semi(24 + d * M) : 0x7fffffff, lo = pos ? semi(121) : 0x7fffffff;
    if (compressed && i % 10) { u8(0x80 | (1 << 5) | ((t0 + t) & 31)); u32(la); u32(lo); u32(Math.round(d * 100)); } else { u8(0); u32(t0 + t); u32(la); u32(lo); u32(Math.round(d * 100)); u32((10 + 500) * 5); u8(150); if (dev) [1, 2, 3].forEach(u8); }
  });
  u8(2); u32(t0 + pts[pts.length - 1][0]); u8(sport);
  const n = b.length; return Uint8Array.from([14, 32, 0, 0, n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24, 0x2e, 0x46, 0x49, 0x54, 0, 0, ...b, 0, 0]);
}
const run3 = () => make([[300, 1000], [330, 1000], [360, 1000]]);

test('FIT 與 TCX 結果一致（大小端、開發者欄位、壓縮時間戳）', async () => {
  const ref = analyze(merge2(T(tcx(run3()))).points);
  for (const o of [{}, { be: true }, { dev: true }, { compressed: true }, { be: true, dev: true, compressed: true }]) {
    const [f] = await readActivityFile(fit(run3(), o), DOMParser);
    assert.equal(f.sport, 'running'); near(f.points[0].ele, 10, 0.01);
    const s = analyze(merge2(f).points);
    near(s.total, ref.total, 0.1); near(s.time, ref.time, 0.01); s.splits.forEach((x, i) => near(x.pace, ref.splits[i].pace, 0.3));
  }
});

test('FIT 截斷時保留可讀部分；非活動檔有明確訊息', async () => {
  const whole = fit(run3()), f = parseFit(whole.slice(0, whole.length >> 1));
  assert.ok(f.truncated && f.points.length > 300);
  assert.ok(merge2(f).warnings.some((w) => /不完整/.test(w)));
  await assert.rejects(readActivityFile(fit([[0, 0]]).slice(0, 14), DOMParser), /沒有軌跡紀錄/);
  await assert.rejects(readActivityFile(new TextEncoder().encode('hello'), DOMParser), /看不出/);
  assert.equal(isFit(new Uint8Array(20)), false);
});

test('Garmin 匯出原始檔的 ZIP 可直接讀取', async () => {
  const data = fit(run3()), name = Buffer.from('123_ACTIVITY.fit');
  for (const method of [0, 8]) {
    const body = method ? deflateRawSync(data) : Buffer.from(data), L = Buffer.alloc(30), C = Buffer.alloc(46), E = Buffer.alloc(22);
    L.writeUInt32LE(0x04034b50, 0); L.writeUInt16LE(method, 8); L.writeUInt16LE(name.length, 26);
    C.writeUInt32LE(0x02014b50, 0); C.writeUInt16LE(method, 10); C.writeUInt32LE(body.length, 20); C.writeUInt32LE(data.length, 24); C.writeUInt16LE(name.length, 28);
    E.writeUInt32LE(0x06054b50, 0); E.writeUInt16LE(1, 10); E.writeUInt32LE(46 + name.length, 12); E.writeUInt32LE(30 + name.length + body.length, 16);
    const [f] = await readActivityFile(new Uint8Array(Buffer.concat([L, name, body, C, name, E])), DOMParser);
    assert.equal(f.kind, 'fit'); assert.equal(f.points.length, 991);
  }
});

test('影片最長 15 秒，長里程加速播放', () => {
  near(videoSeconds(5000), 11, 1e-9); near(videoSeconds(1000), 9, 1e-9); near(videoSeconds(9000), 15, 1e-9); assert.equal(videoSeconds(42195), 15);
  for (const m of [800, 3400, 13000, 42195]) {
    const D = videoSeconds(m), at = (t) => shotAt(t, m);
    assert.equal(at(0).zoom, 0); assert.ok(Math.abs(at(0).az) > 1, '開場偏離正北'); near(at(2.3).az, 0, 1e-9); assert.equal(at(2.3).zoom, 0); // 先轉到北朝上才放大
    near(at(3.5).zoom, 1, 1e-9); assert.equal(at(3.5).km, 0); near(at(D - 2.5).km, m / 1000, 1e-9); near(at(D - 2.5).zoom, 1, 1e-9); // 起點到終點全程跟拍
    near(at(D - 1).zoom, 0, 1e-9); near(at(D).az, 0, 1e-9); near(at(D).km, m / 1000, 1e-9); // 結尾停在全景
    for (let t = 0, p = at(0); t <= D; t += 1 / 30) { const q = at(t); assert.ok(Math.abs(q.zoom - p.zoom) < .07 && Math.abs(q.az - p.az) < .04 && q.km >= p.km - 1e-9, `第 ${t.toFixed(2)} 秒跳動`); p = q; }
  }
});

test('著名地點分類', async () => {
  const src = readFileSync(new URL('../js/landmarks.js', import.meta.url), 'utf8').replace(/^import .*$/m, ''); // 不載入瀏覽器相依
  const { classify } = await import('data:text/javascript,' + encodeURIComponent(src));
  const c = (name, cls = 'attraction') => classify({ name, class: cls });
  for (const [want, ...names] of [['castle', '大阪城', '姫路城', 'Himeji Castle'], ['pagoda', '慈恩塔', '八卦山寶塔', '五重塔'], ['tower', '東京タワー', 'Tokyo Tower', '北港觀光鐵塔'], ['temple', '龍山寺', '行天宮', '孔廟', '清水寺'], ['shrine', '明治神宮', '伏見稲荷大社'], ['gate', '承恩門', '北門', '景福門'], ['memorial', '國父紀念館', '中正紀念堂'], ['church', '聖家堂教堂', 'Cologne Cathedral'], ['dome', '臺北大巨蛋'], ['wheel', '美麗華摩天輪'], ['palace', '國立故宮博物院', '總統府']]) for (const n of names) assert.equal(c(n), want, n);
  for (const n of ['高壓電塔', '便利商店', '大安森林公園', '京城銀行', '土城']) assert.equal(c(n, 'shop'), null, n);
  assert.equal(c('長庚醫院', 'hospital'), null);
  assert.equal(classify({ name: 'Foo', class: 'castle' }), 'castle');
  const { blocks } = await import('data:text/javascript,' + encodeURIComponent(src)), m = [{ x: 0, z: 0, r: 1.5 }], b = (x, z, h) => blocks(m, [0], .52, x, z, h, .25);
  assert.equal(b(1, 0, .5), true, '疊到基地'); assert.equal(b(0, 2.5, 2), true, '擋在前方'); assert.equal(b(0, -2.5, 3), false, '在後方'); assert.equal(b(4, 2.5, 3), false, '在旁邊'); assert.equal(b(0, 8, 1.5), false, '夠遠就不擋');
});

test('版本號：年.月.當月序號，台北時間', async () => {
  const { nextVersion, stamp } = await import('../tools/release.mjs');
  assert.equal(nextVersion('0.27.1.9', new Date('2027-01-31T15:59:00Z')).version, '0.27.1.10');
  const feb = nextVersion('0.27.1.10', new Date('2027-01-31T16:05:00Z')); // 台北已是 2/1 00:05
  assert.equal(feb.version, '0.27.2.1'); assert.equal(feb.text, '2027/02/01 00:05');
  assert.equal(nextVersion('0.27.12.4', new Date('2028-01-05T00:00:00Z')).version, '0.28.1.1');
  assert.equal(nextVersion('0.27.1.3', new Date('2027-11-05T00:00:00Z')).version, '0.27.11.1');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(stamp(html, new Date()).html, /<p id="version">版本 0\.\d+\.\d+\.\d+<span>更新 <time/);
});

test('每種模型都能套用每種色系', async () => {
  globalThis.document ??= { fonts: { load: async () => {} } };
  const { MODELS, PALETTES, theme } = await import('../js/themes.js'), hex = /^#[0-9a-f]{6}$/;
  assert.equal(Object.keys(MODELS).length, 18); assert.equal(Object.keys(PALETTES).length, 10);
  for (const m in MODELS) for (const p of ['', ...Object.keys(PALETTES)]) { const t = theme(m, p), at = `${m}/${p}`;
    assert.equal(t.id, m);
    for (const k of ['num', 'ink', 'sub', 'ground', 'road', 'lane', 'park', 'field', 'water', 'plaza', 'slab', 'rim', 'soil', 'track']) assert.match(t[k], hex, `${at} ${k}`);
    for (const c of [...t.bg, ...t.b, ...t.tree, ...Object.values(t.mark), t.sun[0], t.amb[0], t.amb[1]]) assert.match(c, hex, at);
    assert.equal(t.sun[2].length, 3, at);
    if (t.lit) { assert.match(t.windows, hex, at); for (const c of [...t.lit, ...t.neon]) assert.match(c, hex, at); }
  }
  assert.equal(theme('paper').track, '#ff3b1f'); // 原本三種模型的原色不變
  // 文字與底色對比：主要文字 4.5 以上、次要 3 以上
  const L = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const cr = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const id of ['retro', 'magic', 'cyber', 'japan', 'gothic']) { const t = theme(id); for (const bg of t.bg) { assert.ok(cr(t.ink, bg) > 4.5, `${id} ink ${cr(t.ink, bg).toFixed(2)}`); assert.ok(cr(t.sub, bg) > 2.9, `${id} sub ${cr(t.sub, bg).toFixed(2)}`); } assert.ok(cr(t.band, '#ffffff') > 3, `${id} band`); }
  for (const p in PALETTES) for (const bg of PALETTES[p].bg) { const t = theme('wood', p); assert.ok(cr(t.ink, bg) > 4.5, `${p} ink`); assert.ok(cr(t.sub, bg) > 3, `${p} sub ${cr(t.sub, bg).toFixed(2)}`); assert.ok(cr(t.band, '#ffffff') > 3, `${p} band ${cr(t.band, '#ffffff').toFixed(2)}`); }
});

test('Blender 建築組：資料完整，地標類型齊全', async () => {
  const { gunzipSync } = await import('node:zlib');
  for (const k of ['japan', 'gothic', 'magic', 'cyber', 'retro', 'marks']) {
    const { models, data } = (await import(`../js/kits/${k}.js`)).default, raw = gunzipSync(Buffer.from(data, 'base64')), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
    if (k !== 'marks') { assert.ok(models.filter((m) => m.kind === 'house').length >= 6, k); assert.ok(models.filter((m) => m.kind === 'tower').length >= 3, k); }
    for (const m of models) { const n = m.v[1], idx = new Uint16Array(buf, m.i[0], m.i[1]), role = new Uint8Array(buf, m.v[0] + n * 9, n); assert.equal(m.i[1] % 3, 0); assert.ok(idx.every((i) => i < n), m.name); assert.ok(role.every((r) => r < 16), m.name); assert.ok(m.h > .5 && m.r > .3 && m.r < .9, `${k}/${m.name} ${m.h} ${m.r}`); }
    if (k === 'marks') { const src = readFileSync(new URL('../js/landmarks.js', import.meta.url), 'utf8'), types = [...src.match(/const RADIUS = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map((q) => q[1]); assert.deepEqual(models.map((m) => m.name).sort(), types.sort()); }
  }
});
