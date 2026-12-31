// 圖資下載：高程（AWS Terrain Tiles）、衛星影像（EOX 2016）、向量圖（OpenFreeMap）
import { PbfReader, VectorTile } from '../vendor/libs.js';

export const SOURCES = {
  dem: (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
  // s2cloudless_3857 = 2016 版，CC BY 4.0。其他年份多為非商用授權，請勿任意更換。
  sat: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`,
  vectorIndex: 'https://tiles.openfreemap.org/planet',
};
export const CREDITS = {
  sat: 'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) CC BY 4.0',
  osm: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap',
  dem: 'Terrain Tiles: Mapzen / AWS Open Data',
};

const cache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function load(url, decode, signal) {
  if (cache.has(url)) return cache.get(url);
  let err;
  for (let i = 0; i < 3; i++) {
    signal?.throwIfAborted();
    try {
      const timeout = AbortSignal.timeout(20000);
      const res = await fetch(url, { mode: 'cors', signal: signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : timeout });
      if (res.status === 404 || res.status === 204) { cache.set(url, null); return null; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const v = await decode(res);
      cache.set(url, v);
      return v;
    } catch (e) {
      signal?.throwIfAborted();
      err = e;
      if (i < 2) await sleep(400 * (i + 1));
    }
  }
  throw err;
}

export const clearTileCache = () => { for (const v of cache.values()) v?.close?.(); cache.clear(); };

const bitmap = async (res) => createImageBitmap(await res.blob());
const rawBitmap = async (res) => createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
const vector = async (res) => new VectorTile(new PbfReader(new Uint8Array(await res.arrayBuffer())));

export function pickZoom(area, maxTiles, maxZ, minZ = 5) {
  for (let z = maxZ; z > minZ; z--) if (tileList(area, z).length <= maxTiles) return z;
  return minZ;
}
export function tileList({ x0, x1, y0, y1 }, z) {
  const n = 2 ** z, out = [];
  for (let y = Math.max(0, Math.floor(y0 * n)); y <= Math.min(n - 1, Math.floor(y1 * n)); y++) {
    for (let x = Math.floor(x0 * n); x <= Math.floor(x1 * n); x++) out.push({ z, x, y, wx: ((x % n) + n) % n });
  }
  return out;
}

/** 同時最多 6 個連線。回傳 [{...tile, data}]，失敗的 data 為 undefined。 */
async function loadAll(tiles, urlOf, decode, { signal, tick }) {
  const out = tiles.map((t) => ({ ...t }));
  let next = 0, failed = 0;
  await Promise.all(Array.from({ length: Math.min(6, tiles.length) }, async () => {
    while (next < out.length) {
      const t = out[next++];
      try { t.data = await load(urlOf(t), decode, signal); } catch (e) { signal?.throwIfAborted(); failed++; }
      tick?.();
    }
  }));
  return { tiles: out, failed };
}

export async function loadDem(area, gridW, opt) {
  const spanPx = (z) => (area.x1 - area.x0) * 2 ** z * 256;
  let z = 14; while (z > 6 && spanPx(z - 1) >= gridW * 0.9) z--;
  z = Math.min(z, pickZoom(area, 42, 14));
  const list = tileList(area, z);
  opt.plan?.(list.length);
  return { z, ...(await loadAll(list, (t) => SOURCES.dem(t.z, t.wx, t.y), rawBitmap, opt)) };
}
export async function loadSat(area, opt) {
  const z = pickZoom(area, 90, 14);
  const list = tileList(area, z);
  opt.plan?.(list.length);
  return { z, ...(await loadAll(list, (t) => SOURCES.sat(t.z, t.wx, t.y), bitmap, opt)) };
}
export async function loadVector(area, opt) {
  const index = await load(SOURCES.vectorIndex, (r) => r.json(), opt.signal);
  const tpl = index.tiles[0];
  const z = pickZoom(area, 64, 14);
  const list = tileList(area, z);
  opt.plan?.(list.length);
  return { z, ...(await loadAll(list, (t) => tpl.replace('{z}', t.z).replace('{x}', t.wx).replace('{y}', t.y), vector, opt)) };
}
