// 高程格網：解碼、平滑、抹平水面
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  return c;
}

function blur(src, w, h, sigma) {
  if (sigma < 0.3) return src;
  const r = Math.ceil(sigma * 2.5), k = Array.from({ length: r + 1 }, (_, i) => Math.exp(-0.5 * (i / sigma) ** 2));
  const pass = (a, dx, dy) => {
    const o = new Float32Array(a.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, t = 0;
      for (let i = -r; i <= r; i++) {
        const q = clamp(y + dy * i, 0, h - 1) * w + clamp(x + dx * i, 0, w - 1), ww = k[Math.abs(i)];
        s += a[q] * ww; t += ww;
      }
      o[y * w + x] = s / t;
    }
    return o;
  };
  return pass(pass(src, 1, 0), 0, 1);
}

/** 解碼 terrarium 圖磚 → 指定大小的高度格網（公尺） */
export function buildHeights(dem, area, w, h, routeCells, vec) {
  const n = 2 ** dem.z * 256;
  const px = new Map();
  const c = makeCanvas(256, 256), ctx = c.getContext('2d', { willReadFrequently: true });
  for (const t of dem.tiles) {
    if (!t.data) continue;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(t.data, 0, 0, 256, 256);
    const d = ctx.getImageData(0, 0, 256, 256).data, f = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) f[i] = Math.max(0, d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768);
    px.set(`${t.x},${t.y}`, f);
  }
  if (!px.size) return { grid: new Float32Array(w * h), w, h, mid: 0, relief: 0, empty: true };
  let last = 0;
  const read = (x, y) => {
    const f = px.get(`${x >> 8},${y >> 8}`);
    if (f) last = f[(y & 255) * 256 + (x & 255)];
    return last;
  };
  let grid = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = (area.x0 + (area.x1 - area.x0) * i / (w - 1)) * n - 0.5, Y = (area.y0 + (area.y1 - area.y0) * j / (h - 1)) * n - 0.5;
    const x = Math.floor(X), y = Math.floor(Y), u = X - x, v = Y - y;
    grid[j * w + i] = (read(x, y) * (1 - u) + read(x + 1, y) * u) * (1 - v) + (read(x, y + 1) * (1 - u) + read(x + 1, y + 1) * u) * v;
  }
  // 平路的高程起伏多半是雜訊，誇張放大前先抹平；山區則保留稜線
  const hs = routeCells.map((c2) => grid[c2]).sort((a, b) => a - b);
  const relief = hs[Math.floor(hs.length * 0.95)] - hs[Math.floor(hs.length * 0.05)];
  const flat = 1 - clamp((relief - 15) / 80, 0, 1);
  grid = blur(grid, w, h, 0.9 + flat * 2.6);
  // 湖面、平原上的小幅起伏也是雜訊：與大範圍平均差距很小的地方改用平均值
  const wide = blur(grid, w, h, 6);
  for (let i = 0; i < grid.length; i++) {
    const u = clamp((Math.abs(grid[i] - wide[i]) - 3) / 6, 0, 1), k = u * u * (3 - 2 * u);
    grid[i] = wide[i] * (1 - k) + grid[i] * k;
  }
  if (vec) levelWater(grid, w, h, area, vec);
  return { grid, w, h, mid: hs[hs.length >> 1], relief };
}

/** 有水域圖資時，把湖面與河面抹平 */
function levelWater(grid, w, h, area, vec) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true });
  const sx = w / (area.x1 - area.x0), sy = h / (area.y1 - area.y0);
  eachFeature(vec, 'water', (f, t, ext) => {
    if (f.type !== 3) return;
    const k = 1 / 2 ** t.z;
    ctx.beginPath();
    for (const ring of f.loadGeometry()) {
      ring.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](((t.x + p.x / ext) * k - area.x0) * sx, ((t.y + p.y / ext) * k - area.y0) * sy));
      ctx.closePath();
    }
    ctx.fill('evenodd');
  });
  const a = ctx.getImageData(0, 0, w, h).data, mask = new Float32Array(w * h), val = new Float32Array(w * h);
  for (let i = 0; i < mask.length; i++) { mask[i] = a[i * 4 + 3] > 200 ? 1 : 0; val[i] = grid[i] * mask[i]; }
  const m = blur(mask, w, h, 8), v = blur(val, w, h, 8);
  for (let i = 0; i < mask.length; i++) if (mask[i]) grid[i] = v[i] / m[i];
}

export function eachFeature(vec, layer, fn) {
  for (const t of vec.tiles) {
    const l = t.data?.layers?.[layer];
    if (!l) continue;
    for (let i = 0; i < l.length; i++) { const f = l.feature(i); fn(f, t, l.extent); }
  }
}
