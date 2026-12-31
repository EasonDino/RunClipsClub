// 高程格網與貼圖：把圖資轉成 3D 場景要用的資料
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
  if (!px.size) return null;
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

/* ---------- 貼圖 ---------- */
const ROAD = { motorway: 5, trunk: 4.4, primary: 3.8, secondary: 3.2, tertiary: 2.6, minor: 1.7, service: 0.9, track: 0.9, path: 0.7, pedestrian: 1.4 };
const PALETTES = {
  1: {
    base: '#efe4c8', wood: '#b9c99b', grass: '#cfd8a8', farmland: '#e3d9a4', sand: '#ecd9ac', wetland: '#b7cdb4', rock: '#d3c8b4',
    urban: '#e8d5bd', park: '#c2d3a0', water: '#9cc3cf', waterEdge: '#3f6472', road: '#fff9ea', roadEdge: '#6b5546', rail: '#6b5546', building: '#d9bfa3',
  },
  2: {
    base: '#0d0622', wood: '#0b0f2b', grass: '#10122f', farmland: '#130f30', sand: '#1a1030', wetland: '#0a1430', rock: '#150b2a',
    urban: '#1a0b38', park: '#0b1a33', water: '#031b3d', waterEdge: '#19d3ff', road: '#ff2e88', roadEdge: null, rail: '#7a4dff', building: '#1f0f4a',
  },
  3: {
    base: '#a9764a', wood: '#7d6238', grass: '#977344', farmland: '#b0804c', sand: '#c89a63', wetland: '#6f6a3b', rock: '#8a6a50',
    urban: '#8d6a50', park: '#83703f', water: '#5d6b3c', waterEdge: '#2f3520', road: '#5a473a', roadEdge: '#c9a273', rail: '#3b2a20', building: '#6d5140',
  },
};

function eachFeature(vec, layer, fn) {
  for (const t of vec.tiles) {
    const l = t.data?.layers?.[layer];
    if (!l) continue;
    for (let i = 0; i < l.length; i++) { const f = l.feature(i); fn(f, t, l.extent); }
  }
}

export function buildTexture({ theme, area, size, sat, vec, kmPerUnit }) {
  const aw = area.x1 - area.x0, ah = area.y1 - area.y0;
  const s = size / Math.max(aw, ah);
  const c = makeCanvas(aw * s, ah * s), ctx = c.getContext('2d');
  const X = (mx) => (mx - area.x0) * s, Y = (my) => (my - area.y0) * s;
  if (theme.sat) {
    ctx.fillStyle = '#26352c'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    for (const t of sat.tiles) {
      if (!t.data) continue;
      const n = 2 ** t.z, x = X(t.x / n), y = Y(t.y / n), w = s / n;
      ctx.drawImage(t.data, x, y, w + 0.6, w + 0.6);
    }
    return c;
  }
  const P = PALETTES[theme.shader];
  const pxKm = s / kmPerUnit; // 每公里像素
  ctx.fillStyle = P.base; ctx.fillRect(0, 0, c.width, c.height);
  if (!vec) return c;

  const path = (f, t, ext) => {
    const n = 2 ** t.z, k = s / n / ext, ox = X(t.x / n), oy = Y(t.y / n);
    ctx.beginPath();
    for (const ring of f.loadGeometry()) {
      ring.forEach((p, i) => (i ? ctx.lineTo(ox + p.x * k, oy + p.y * k) : ctx.moveTo(ox + p.x * k, oy + p.y * k)));
      if (f.type === 3) ctx.closePath();
    }
  };
  const inTile = (t, ext, fn) => { // 圖磚有緩衝區，裁切避免半透明重疊
    const n = 2 ** t.z, w = s / n;
    ctx.save(); ctx.beginPath(); ctx.rect(X(t.x / n), Y(t.y / n), w + 0.5, w + 0.5); ctx.clip(); fn(); ctx.restore();
  };
  const fillLayer = (layer, colorOf) => {
    for (const t of vec.tiles) {
      const l = t.data?.layers?.[layer]; if (!l) continue;
      inTile(t, l.extent, () => {
        for (let i = 0; i < l.length; i++) {
          const f = l.feature(i), col = f.type === 3 && colorOf(f.properties);
          if (!col) continue;
          path(f, t, l.extent); ctx.fillStyle = col; ctx.fill('evenodd');
        }
      });
    }
  };
  fillLayer('landuse', (p) => (/residential|commercial|industrial|retail|school|hospital|university/.test(p.class) ? P.urban : null));
  fillLayer('landcover', (p) => P[p.class] || null);
  fillLayer('park', () => P.park);

  if (P.waterEdge) { // 先畫粗邊，再以水面蓋掉內側
    ctx.strokeStyle = P.waterEdge; ctx.lineWidth = clamp(pxKm * 0.016, 2, 9); ctx.lineJoin = 'round';
    if (theme.shader === 2) { ctx.shadowColor = P.waterEdge; ctx.shadowBlur = pxKm * 0.03; }
    eachFeature(vec, 'water', (f, t, e) => { if (f.type === 3) inTile(t, e, () => { path(f, t, e); ctx.stroke(); }); });
    ctx.shadowBlur = 0;
  }
  fillLayer('water', () => P.water);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  eachFeature(vec, 'waterway', (f, t, e) => {
    path(f, t, e); ctx.strokeStyle = theme.shader === 2 ? P.waterEdge : P.water;
    ctx.globalAlpha = theme.shader === 2 ? 0.5 : 1;
    ctx.lineWidth = Math.max(1.2, pxKm * (f.properties.class === 'river' ? 0.018 : 0.007)); ctx.stroke();
  });
  ctx.globalAlpha = 1;

  const roads = [];
  eachFeature(vec, 'transportation', (f, t, e) => {
    if (f.type !== 2) return;
    const k = f.properties.class;
    if (k === 'rail' || k === 'transit') roads.push({ f, t, e, w: 1.2, rail: true });
    else if (ROAD[k] && f.properties.brunnel !== 'tunnel') roads.push({ f, t, e, w: ROAD[k] });
  });
  roads.sort((a, b) => a.w - b.w);
  const unit = Math.max(0.55, pxKm * 0.0052);
  const stroke = (r, col, w) => { path(r.f, r.t, r.e); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  if (theme.shader === 2) {
    for (const r of roads) {
      const col = r.rail ? P.rail : r.w > 3 ? P.road : r.w > 2 ? '#c026ff' : '#3f57e8';
      ctx.globalAlpha = r.w > 2 ? 0.28 : 0.14; stroke(r, col, r.w * unit * 3.2);
      ctx.globalAlpha = r.w > 2 ? 1 : 0.7; stroke(r, col, Math.max(0.8, r.w * unit * 0.8));
    }
    ctx.globalAlpha = 1;
  } else {
    if (theme.shader === 3) ctx.setLineDash([pxKm * 0.09, pxKm * 0.012, pxKm * 0.04, pxKm * 0.02]);
    for (const r of roads) if (r.w > 1 && !r.rail) stroke(r, P.roadEdge, r.w * unit * 1.5 + 2);
    for (const r of roads) {
      if (r.rail) { ctx.save(); ctx.setLineDash([pxKm * 0.02, pxKm * 0.014]); stroke(r, P.rail, unit * 1.4); ctx.restore(); }
      else if (r.w > 1) stroke(r, P.road, r.w * unit * 1.35);
      else { ctx.globalAlpha = 0.55; stroke(r, P.roadEdge, Math.max(0.8, unit * 0.8)); ctx.globalAlpha = 1; }
    }
    ctx.setLineDash([]);
  }
  fillLayer('building', () => P.building);
  return c;
}

/** 路線附近的建築輪廓（世界座標與高度），距離近者優先 */
export function collectBuildings(vec, route, maxCount) {
  if (!vec || vec.z < 14) return [];
  const cell = 0.5 / route.kmPerUnit, near = new Set();
  for (let i = 0; i < route.n; i += 4) {
    const a = Math.floor(route.mx[i] / cell), b = Math.floor(route.my[i] / cell);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) near.add(`${a + u},${b + v}`);
  }
  const out = [];
  eachFeature(vec, 'building', (f, t, ext) => {
    if (f.type !== 3 || f.properties.hide_3d) return;
    const n = 2 ** t.z, k = 1 / n / ext, ring = f.loadGeometry()[0];
    if (!ring || ring.length < 4) return;
    const pts = ring.slice(0, -1).map((p) => [t.x / n + p.x * k, t.y / n + p.y * k]);
    // 只保留中心落在本圖磚者，避免跨磚重複
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (Math.floor(cx * n) !== t.x || Math.floor(cy * n) !== t.y) return;
    if (!near.has(`${Math.floor(cx / cell)},${Math.floor(cy / cell)}`)) return;
    let area = 0;
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    out.push({ pts, cx, cy, h: f.properties.render_height || 6, area: Math.abs(area) });
  });
  return out.sort((a, b) => b.area * b.h - a.area * a.h).slice(0, maxCount);
}
