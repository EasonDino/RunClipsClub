// Three.js 場景、鏡頭路徑與每格畫面
import * as T from '../vendor/libs.js';
import { smooth } from './route.js';
import { buildHeights, buildTexture, collectBuildings, makeCanvas } from './terrain.js';
import { terrainVS, terrainFS, buildingVS, buildingFS } from './shaders.js';

T.ColorManagement.enabled = false;
const FOV = 32, TAN = Math.tan((FOV / 2) * Math.PI / 180);
const PITCH = Math.PI / 4;      // 斜 45 度
const FOLLOW_KM = 2.3;          // 跟隨時畫面短邊涵蓋的公里數
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** 依畫面可用區域算出需要下載的地圖範圍 */
export function planArea(route) {
  const { x0, x1, y0, y1 } = route.bbox, k = route.kmPerUnit;
  const span = Math.max(x1 - x0, y1 - y0) * k;
  const pad = clamp(3.4 + span * 0.12, 3.6, 7) / k;
  return { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad };
}

export class RouteScene {
  constructor({ route, area, dem, vec, theme, exaggeration, mobile }) {
    Object.assign(this, { route, area, theme, mobile });
    const k = this.k = route.kmPerUnit;
    this.cx = (area.x0 + area.x1) / 2; this.cy = (area.y0 + area.y1) / 2;
    const W = (area.x1 - area.x0) * k, H = (area.y1 - area.y0) * k;
    this.size = { W, H };
    const long = mobile ? 300 : 440, gw = Math.round(W >= H ? long : long * W / H), gh = Math.round(H >= W ? long : long * H / W);
    this.gw = gw; this.gh = gh;
    const cells = [];
    for (let i = 0; i < route.n; i += Math.max(1, Math.floor(route.n / 600))) {
      cells.push(Math.round((route.my[i] - area.y0) / (area.y1 - area.y0) * (gh - 1)) * gw + Math.round((route.mx[i] - area.x0) / (area.x1 - area.x0) * (gw - 1)));
    }
    this.hgt = buildHeights(dem, area, gw, gh, cells, vec);
    if (!this.hgt) throw new Error('DEM_EMPTY');
    this.ex = exaggeration;

    // 路徑（場景座標，公里）。y 取附近地形較高者，避免線被埋進地裡
    const n = route.n;
    this.px = Float64Array.from(route.mx, (m) => (m - this.cx) * k);
    this.pz = Float64Array.from(route.my, (m) => (m - this.cy) * k);
    this.py = new Float64Array(n);
    const lift = 0.012;
    for (let i = 0; i < n; i++) this.py[i] = this.groundY(this.px[i], this.pz[i]) + lift;
    const sig = clamp(route.total / 1000 * 0.05, 0.12, 0.55);
    this.sx = smooth(this.px, route, sig); this.sz = smooth(this.pz, route, sig); this.sy = smooth(this.py, route, sig * 1.6);
  }

  /** 公尺 → 場景高度。路線附近完整誇張，遠方高山柔性壓縮以免擋住鏡頭 */
  yOf(h) {
    const d = (h - this.hgt.mid) * this.ex / 1000, L = 1.1, a = Math.abs(d);
    return a <= L ? d : Math.sign(d) * (L + (a - L) / (1 + (a - L) / L));
  }
  heightAt(x, z) {
    const { grid, w, h } = this.hgt;
    const u = clamp((x / this.size.W + 0.5) * (w - 1), 0, w - 1.001), v = clamp((z / this.size.H + 0.5) * (h - 1), 0, h - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = (p, q) => grid[q * w + p];
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b;
  }
  groundY(x, z) { return this.yOf(this.heightAt(x, z)); }

  build({ sat, vec }) {
    const { theme, gw, gh, size } = this;
    const gl = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, stencil: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    gl.outputColorSpace = T.LinearSRGBColorSpace;
    gl.setPixelRatio(1); gl.setClearColor(0, 0);
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(FOV, 1, 0.05, 400);
    const sun = new T.Vector3(-0.62, 0.62, -0.48).normalize();

    const pos = new Float32Array(gw * gh * 3), nor = new Float32Array(gw * gh * 3), uv = new Float32Array(gw * gh * 2), idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
    const dx = size.W / (gw - 1), dz = size.H / (gh - 1);
    const Y = Float32Array.from(this.hgt.grid, (h) => this.yOf(h));
    for (let j = 0, p = 0; j < gh; j++) for (let i = 0; i < gw; i++, p++) {
      pos.set([i * dx - size.W / 2, Y[p], j * dz - size.H / 2], p * 3);
      uv.set([i / (gw - 1), j / (gh - 1)], p * 2);
      const l = Y[i ? p - 1 : p], r = Y[i < gw - 1 ? p + 1 : p], u = Y[j ? p - gw : p], d = Y[j < gh - 1 ? p + gw : p];
      const nx = (l - r) / (2 * dx), nz = (u - d) / (2 * dz), m = 1 / Math.hypot(nx, 1, nz);
      nor.set([nx * m, m, nz * m], p * 3);
    }
    for (let j = 0, q = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++, q += 6) {
      const a = j * gw + i; idx.set([a, a + gw, a + 1, a + 1, a + gw, a + gw + 1], q);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aH', new T.BufferAttribute(Float32Array.from(this.hgt.grid), 1));
    g.setIndex(new T.BufferAttribute(idx, 1));

    const texSize = Math.min(gl.capabilities.maxTextureSize, this.mobile ? 3072 : 4096);
    const tex = this.tex = new T.CanvasTexture(buildTexture({ theme, area: this.area, size: texSize, sat, vec, kmPerUnit: this.k }));
    tex.flipY = false; tex.colorSpace = T.NoColorSpace; tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true;

    const reliefAll = this.hgt.grid.reduce((m, h) => [Math.min(m[0], h), Math.max(m[1], h)], [1e9, -1e9]);
    const step = [5, 10, 20, 25, 50, 100].find((s) => (reliefAll[1] - reliefAll[0]) / s <= 60) || 100;
    this.uni = {
      map: { value: tex }, sun: { value: sun }, uStep: { value: step }, uFog: { value: new T.Vector2(10, 30) },
      uFogColor: { value: new T.Color(theme.id === 'cyber' ? '#1c0b3a' : theme.bg[0]) }, uCam: { value: new T.Vector3() }, uHalf: { value: new T.Vector2(size.W / 2, size.H / 2) },
    };
    if (theme.id === 'real') this.uni.uFogColor.value = new T.Color('#8fa6b0');
    this.ground = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: terrainVS, fragmentShader: terrainFS(theme.shader), uniforms: this.uni, transparent: true, depthWrite: true }));
    this.scene.add(this.ground);
    if (theme.buildings) this.addBuildings(collectBuildings(vec, this.route, this.mobile ? 3500 : 8000), sun);
    this.addTrack();
  }

  addBuildings(list, sun) {
    if (!list.length) return;
    const P = [], N = [], A = [], scale = this.theme.id === 'cyber' ? 3.2 : 2.4;
    const tri = (a, b, c, n, w) => { P.push(...a, ...b, ...c); for (const x of w) { N.push(...n); A.push(...x); } };
    for (const b of list) {
      let pts = b.pts.map(([x, y]) => new T.Vector2((x - this.cx) * this.k, (y - this.cy) * this.k));
      if (T.ShapeUtils.isClockWise(pts)) pts = pts.reverse();
      const seed = Math.abs(Math.sin(b.cx * 1e7 + b.cy * 3e7) * 43758.5) % 1;
      const ruin = this.theme.id === 'waste' ? 0.35 + 0.65 * seed : 1;
      const base = Math.min(...pts.map((p) => this.groundY(p.x, p.y))) - 0.004;
      const top = base + 0.004 + Math.max(7, b.h) * scale * ruin / 1000;
      let run = 0;
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length], len = p.distanceTo(q); if (len < 1e-6) return;
        const nn = [(q.y - p.y) / len, 0, -(q.x - p.x) / len], h = top - base;
        // 廢土：牆頂參差
        const t0 = this.theme.id === 'waste' ? top - h * 0.35 * ((seed * 97 + i * 0.37) % 1) : top, t1 = this.theme.id === 'waste' ? top - h * 0.35 * ((seed * 97 + ((i + 1) % pts.length) * 0.37) % 1) : top;
        const a = [p.x, base, p.y], c = [q.x, base, q.y], d = [q.x, t1, q.y], e = [p.x, t0, p.y];
        tri(a, c, d, nn, [[run, 0, seed], [run + len, 0, seed], [run + len, h, seed]]);
        tri(a, d, e, nn, [[run, 0, seed], [run + len, h, seed], [run, h, seed]]);
        run += len;
      });
      const y = this.theme.id === 'waste' ? top - (top - base) * 0.35 : top;
      for (const [i, j, k] of T.ShapeUtils.triangulateShape(pts, [])) tri([pts[i].x, y, pts[i].y], [pts[j].x, y, pts[j].y], [pts[k].x, y, pts[k].y], [0, 1, 0], [[0, 0, seed], [0, 0, seed], [0, 0, seed]]);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aWin', new T.BufferAttribute(new Float32Array(A), 3));
    this.houses = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: buildingVS, fragmentShader: buildingFS(this.theme.shader), uniforms: { sun: { value: sun } }, side: T.DoubleSide }));
    this.scene.add(this.houses);
  }

  addTrack() {
    const { route, theme } = this, seg = [], upto = new Uint32Array(route.n);
    for (let i = 0; i < route.n - 1; i++) {
      if (!route.hidden[i] && !route.hidden[i + 1]) seg.push(this.px[i], this.py[i], this.pz[i], this.px[i + 1], this.py[i + 1], this.pz[i + 1]);
      upto[i + 1] = seg.length / 6;
    }
    this.segUpto = upto; this.layers = [];
    // 模板緩衝：同一層每個像素只畫一次，半透明線段接縫才不會出現斑點
    const add = ({ color, width, opacity = 1, depth = true, partial = true, additive = false }) => {
      const geo = new T.LineSegmentsGeometry(); geo.setPositions(new Float32Array(seg));
      const ref = this.layers.length + 1;
      const mat = new T.LineMaterial({
        color: new T.Color(color), linewidth: width, transparent: true, opacity, depthTest: depth, depthWrite: false,
        blending: additive ? T.AdditiveBlending : T.NormalBlending,
        stencilWrite: true, stencilRef: ref, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp, stencilFail: T.KeepStencilOp, stencilZFail: T.KeepStencilOp,
      });
      if (depth) { mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -40; }
      const m = new T.LineSegments2(geo, mat); m.frustumCulled = false; m.renderOrder = 10 + ref;
      this.scene.add(m); this.layers.push({ m, mat, width, partial, total: seg.length / 6 });
    };
    add({ color: theme.future, width: 3, opacity: theme.id === 'real' ? 0.5 : 0.6, depth: false, partial: false }); // 全程淡線
    add({ color: theme.ghost, width: 7, opacity: 0.9, depth: false });                                            // 被山擋住時仍可見
    if (theme.glow) { add({ color: theme.glowColor, width: 40, opacity: 0.13, additive: true }); add({ color: theme.glowColor, width: 24, opacity: 0.22, additive: true }); }
    add({ color: theme.casing, width: 15 });
    add({ color: theme.track, width: 9 });
  }

  /** view: {w,h, rect:{x,y,w,h}} rect 為主畫面可用區（像素） */
  setView(view) {
    this.view = view;
    const { w, h, rect } = view;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.off = { x: w / 2 - (rect.x + rect.w / 2), y: h / 2 - (rect.y + rect.h / 2) };
    this.camera.setViewOffset(w, h, this.off.x, this.off.y, w, h);
    this.unit = Math.min(w, h) / 1080;
    for (const l of this.layers) l.mat.linewidth = l.width * this.unit;
    const hw = rect.w / w, hh = rect.h / h, asp = w / h;
    this.followD = FOLLOW_KM / (2 * TAN * Math.min(hw * asp, hh));
    // 全景：試不同方位，選能把路線放得最大的角度
    const ids = []; for (let i = 0; i < this.route.n; i += Math.max(1, Math.floor(this.route.n / 260))) ids.push(i); ids.push(this.route.n - 1);
    let best = null;
    for (let a = -80; a <= 80; a += 10) {
      const f = this.fit(a * Math.PI / 180, ids, hw * 0.88 * asp, hh * 0.86);
      const score = f.D * (1 + Math.abs(a) / 700);
      if (!best || score < best.score) best = { ...f, az: a * Math.PI / 180, score };
    }
    best.D = Math.max(best.D, 2.2);
    this.over = best;
    this.followD = Math.min(this.followD, best.D * 0.8);
  }

  fit(az, ids, hx, hy) {
    // 相機座標：前向 f、右 r、上 u；目標點放在畫面中心
    const s = Math.sin(az), c = Math.cos(az), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
    const f = [s * cp, -sp, -c * cp], r = [c, 0, s], u = [s * sp, cp, -c * sp];
    const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
    let t = [0, 0, 0], D = 10;
    const mean = (arr) => ids.reduce((q, i) => q + arr[i], 0) / ids.length;
    t = [mean(this.px), mean(this.py), mean(this.pz)];
    const ty = t[1];
    for (let it = 0; it < 6; it++) {
      let need = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const i of ids) {
        const a = this.px[i] - t[0], b = this.py[i] - t[1], e = this.pz[i] - t[2];
        const X = dot(r, a, b, e), Yy = dot(u, a, b, e), Z = dot(f, a, b, e);
        need = Math.max(need, Math.abs(X) / (TAN * hx) - Z, Math.abs(Yy) / (TAN * hy) - Z);
        const w = 1 / Math.max(0.1, D + Z); x0 = Math.min(x0, X * w); x1 = Math.max(x1, X * w); y0 = Math.min(y0, Yy * w); y1 = Math.max(y1, Yy * w);
      }
      D = need;
      if (it === 5) break;
      const mx = (x0 + x1) / 2 * D, my = (y0 + y1) / 2 * D / sp; // 沿地面平移
      t = [t[0] + c * mx + s * my, ty, t[2] + s * mx - c * my];
    }
    return { D, t };
  }

  sample(arr, km) {
    const p = clamp(km * 1000 / this.route.total, 0, 1) * (this.route.n - 1), i = Math.min(this.route.n - 2, Math.floor(p));
    return arr[i] + (arr[i + 1] - arr[i]) * (p - i);
  }

  /** @param sec 影片秒數；進場 1 秒、每公里 1 秒、退場 1 秒 */
  draw(ctx, sec) {
    const km = this.route.total / 1000, { w, h } = this.view;
    const run = clamp(sec - 1, 0, km);
    const zoomIn = ease(clamp(sec, 0, 1)), zoomOut = ease(clamp((sec - 1 - km) / 0.82, 0, 1));
    const m = zoomIn * (1 - zoomOut); // 0 = 全景, 1 = 跟隨
    const o = this.over, mix = (a, b) => a + (b - a) * m;
    const fx = this.sample(this.sx, run), fy = this.sample(this.sy, run), fz = this.sample(this.sz, run);
    const D = Math.exp(mix(Math.log(o.D), Math.log(this.followD)));
    const az = o.az + m * 0.42 * Math.sin(run * 2 * Math.PI / 26);
    const tx = mix(o.t[0], fx), ty = mix(o.t[1], fy), tz = mix(o.t[2], fz);
    const cam = this.camera, cp = Math.cos(PITCH) * D;
    cam.position.set(tx - Math.sin(az) * cp, ty + Math.sin(PITCH) * D, tz + Math.cos(az) * cp);
    cam.lookAt(tx, ty, tz); cam.updateMatrixWorld();
    this.uni.uCam.value.copy(cam.position); this.uni.uFog.value.set(D * 1.05, D * 2.3);

    const idx = clamp(run * 1000 / this.route.total, 0, 1) * (this.route.n - 1);
    const cnt = this.segUpto[Math.floor(idx)];
    for (const l of this.layers) { l.m.geometry.instanceCount = l.partial ? cnt : l.total; l.m.visible = !l.partial || cnt > 0; }
    this.renderer.render(this.scene, cam);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, this.theme.bg[0]); bg.addColorStop(1, this.theme.bg[1]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0);
    this.labels(ctx, run, m, idx);
    this.finish(ctx, sec);
  }

  project(i) {
    const v = this.v3 ||= new T.Vector3();
    const a = Math.floor(i), b = Math.min(this.route.n - 1, a + 1), u = i - a, L = (q) => q[a] + (q[b] - q[a]) * u;
    v.set(L(this.px), L(this.py), L(this.pz)).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.view.w, (0.5 - v.y * 0.5) * this.view.h];
  }

  labels(ctx, run, m, idx) {
    const { theme, route, unit: u } = this, total = route.total / 1000;
    const placed = [];
    const head = this.project(idx), headOn = !route.hidden[Math.floor(idx)];
    if (headOn) placed.push([head[0] - 30 * u, head[1] - 30 * u, 60 * u, 60 * u]);
    const list = [];
    for (let k = 1; k <= Math.floor(run + 1e-6); k++) list.push(k);
    list.sort((a, b) => (b % 10 === 0) - (a % 10 === 0) || (b % 5 === 0) - (a % 5 === 0) || b - a);
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = 30 * u; ctx.font = `${theme.numWeight} ${fs}px ${theme.num}`;
    for (const k of list) {
      const i = (k / total) * (route.n - 1);
      if (route.hidden[Math.min(route.n - 1, Math.round(i))]) continue;
      const [x, y] = this.project(i), pw = ctx.measureText(k).width + 22 * u, ph = 38 * u, by = y - 34 * u;
      const box = [x - pw / 2, by - ph / 2, pw, ph];
      if (box[0] < 0 || box[1] < 0 || box[0] + pw > this.view.w || by > this.view.h) continue;
      if (placed.some((q) => box[0] < q[0] + q[2] + 4 && box[0] + box[2] + 4 > q[0] && box[1] < q[1] + q[3] + 4 && box[1] + box[3] + 4 > q[1])) continue;
      placed.push(box);
      ctx.strokeStyle = theme.casing; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, by + ph / 2); ctx.stroke();
      ctx.fillStyle = theme.id === 'hand' ? '#fff8e6' : theme.id === 'cyber' ? '#12062b' : theme.id === 'waste' ? '#1b120c' : '#ffffff';
      ctx.strokeStyle = theme.track; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.roundRect(...box, theme.id === 'cyber' || theme.id === 'waste' ? 2 * u : ph / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = theme.id === 'cyber' || theme.id === 'waste' ? theme.track : theme.id === 'hand' ? theme.text : '#17252b';
      ctx.fillText(k, x, by + fs * 0.06);
    }
    if (headOn && idx > 0) {
      const [x, y] = head, r = 15 * u;
      const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
      halo.addColorStop(0, theme.track + 'aa'); halo.addColorStop(1, theme.track + '00');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = theme.track; ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, 7); ctx.fill();
      ctx.fillStyle = theme.id === 'waste' ? '#1b120c' : '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  /** 各風格的整體質感：紙紋、掃描線、沙塵、暗角。只算一次，逐格疊上 */
  finish(ctx, sec) {
    const { w, h } = this.view, id = this.theme.id;
    if (!this.over2d || this.over2d.width !== w || this.over2d.height !== h) {
      const c = this.over2d = makeCanvas(w, h), g = c.getContext('2d');
      let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const vig = (col, a, inner) => { const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * inner, w / 2, h / 2, Math.hypot(w, h) * 0.55); v.addColorStop(0, col + '0)'); v.addColorStop(1, `${col}${a})`); g.fillStyle = v; g.fillRect(0, 0, w, h); };
      if (id === 'real') vig('rgba(4,12,16,', 0.42, 0.45);
      if (id === 'hand') { for (let i = 0; i < 5200; i++) { g.strokeStyle = rnd() > 0.5 ? 'rgba(96,72,50,.055)' : 'rgba(255,252,240,.12)'; g.beginPath(); const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); g.stroke(); } vig('rgba(120,86,52,', 0.26, 0.5); }
      if (id === 'cyber') { g.fillStyle = 'rgba(0,0,10,.17)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6); vig('rgba(20,0,50,', 0.62, 0.4); }
      if (id === 'waste') { for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(30,16,6,.13)' : 'rgba(255,220,160,.08)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 2.4); } vig('rgba(44,20,6,', 0.6, 0.38); }
    }
    ctx.drawImage(this.over2d, 0, 0);
    if (id === 'waste') { // 飄動的沙塵
      ctx.save(); ctx.globalAlpha = 0.16;
      for (let i = 0; i < 5; i++) {
        const x = ((sec * 0.11 + i * 0.27) % 1.4 - 0.2) * w, y = h * (0.12 + i * 0.19), r = w * 0.55, g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(226,176,112,1)'); g.addColorStop(1, 'rgba(226,176,112,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      ctx.restore();
    }
  }

  dispose() {
    this.scene?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.tex?.dispose(); this.renderer?.dispose(); this.renderer?.forceContextLoss?.();
  }
}
