// FIT（Garmin 原始檔）解析：只取軌跡需要的 record 與 session 訊息。
// 格式依 FIT Protocol：檔頭 → (定義訊息 | 資料訊息)* → CRC
const EPOCH = 631065600;          // FIT 時間起點 1989-12-31 UTC
const SEMI = 180 / 2 ** 31;       // semicircle → 度
const SPORTS = { 0: 'generic', 1: 'running', 2: 'cycling', 5: 'swimming', 11: 'walking', 17: 'hiking' };
const RECORD = 20, SESSION = 18;

// base type → [位元組, 讀取方法, 無效值]
const TYPES = {
  0x00: [1, 'getUint8', 0xff], 0x01: [1, 'getInt8', 0x7f], 0x02: [1, 'getUint8', 0xff], 0x0a: [1, 'getUint8', 0],
  0x83: [2, 'getInt16', 0x7fff], 0x84: [2, 'getUint16', 0xffff], 0x8b: [2, 'getUint16', 0],
  0x85: [4, 'getInt32', 0x7fffffff], 0x86: [4, 'getUint32', 0xffffffff], 0x8c: [4, 'getUint32', 0],
};

export const isFit = (b) => b.length >= 14 && b[8] === 0x2e && b[9] === 0x46 && b[10] === 0x49 && b[11] === 0x54;
export const isZip = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

export function parseFit(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const points = []; let sport = '', truncated = false;
  let start = 0;
  // 一個檔案可串接多段 FIT
  while (start + 12 <= bytes.length && isFit(bytes.subarray(start))) {
    const head = bytes[start], declared = start + head + v.getUint32(start + 4, true);
    const end = Math.min(declared, bytes.length);
    if (declared > bytes.length) truncated = true;
    const defs = {}; let p = start + head, lastTime = 0;
    try {
      while (p < end) {
        const h = bytes[p++]; let local, time = null;
        if (h & 0x80) { // 壓縮時間戳
          local = (h >> 5) & 3; const off = h & 31; lastTime += (off - (lastTime & 31)) & 31; time = lastTime;
        } else local = h & 15;
        if (!(h & 0x80) && h & 0x40) {
          const le = bytes[p + 1] === 0, mesg = v.getUint16(p + 2, le), n = bytes[p + 4]; p += 5;
          const fields = []; for (let i = 0; i < n; i++, p += 3) fields.push([bytes[p], bytes[p + 1], bytes[p + 2]]);
          let dev = 0; if (h & 0x20) { const m = bytes[p++]; for (let i = 0; i < m; i++, p += 3) dev += bytes[p + 1]; }
          defs[local] = { le, mesg, fields, size: fields.reduce((s, f) => s + f[1], 0) + dev };
          continue;
        }
        const d = defs[local]; if (!d) throw new RangeError('FIT');
        if (p + d.size > end) throw new RangeError('FIT');
        const f = {}; let q = p;
        if (d.mesg === RECORD || d.mesg === SESSION) for (const [num, size, base] of d.fields) {
          const t = TYPES[base]; if (t && size >= t[0]) { const x = v[t[1]](q, d.le); if (x !== t[2]) f[num] = x; } q += size;
        } else for (const [num, size] of d.fields) { if (num === 253 && size === 4) f[253] = v.getUint32(q, d.le); q += size; }
        p += d.size;
        if (f[253] !== undefined) { lastTime = f[253]; time = lastTime; }
        if (d.mesg === SESSION && f[5] !== undefined) sport ||= SPORTS[f[5]] || 'other_sport';
        if (d.mesg === RECORD && time !== null) {
          const alt = f[78] ?? f[2], pos = f[0] !== undefined && f[1] !== undefined;
          points.push({ t: time + EPOCH, lat: pos ? f[0] * SEMI : null, lon: pos ? f[1] * SEMI : null, ele: alt === undefined ? null : alt / 5 - 500, dist: f[5] === undefined ? null : f[5] / 100 });
        }
      }
    } catch (e) { if (!(e instanceof RangeError)) throw e; truncated = true; }
    start = declared + 2;
  }
  return { kind: 'fit', name: '', sport, points, truncated };
}

/** Garmin「匯出原始檔」是 ZIP：取出裡面的軌跡檔，回傳 [{name, bytes}] */
export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
  let e = bytes.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) return out;
  const n = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), skip = v.getUint16(p + 30, true) + v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)); p += 46 + nl + skip;
    if (!/\.(fit|tcx|gpx)$/i.test(name)) continue;
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = bytes.subarray(s, s + size);
    if (method === 0) out.push({ name, bytes: raw });
    else if (method === 8) out.push({ name, bytes: new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) });
  }
  return out;
}
