// 方塊城市 3D 場景：建築、地形、軌跡與鏡頭
import * as T from '../vendor/libs.js';
import { buildHeights, makeCanvas } from './terrain.js';
import { buildLandmark, blocks } from './landmarks.js';
import { buildHouse, buildTower, regrid, NOISE, SKIN, HATCH, DITHER, DITHER_END } from './forms.js';
import { kitMaterial, kitDepth, placeKit } from './kit.js';
import { S, makeHouses, makeTrees, groundCanvas, towerH } from './citydata.js';

T.ColorManagement.enabled = false;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - t) ** 3;
const rgb = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const G = 150; // 地形格數
const PITCH = .52; // 鏡頭俯角（弧度）

/** 建築幾何。info = [種子, 面寬, 牆頂相對高度（屋頂面為 -深度）]，base 供「長高」動畫使用 */
class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; this.c = []; this.g = []; this.e = []; this.eg = []; }
  vert(q, n, u, info, col, base) { this.p.push(...q); this.n.push(...n); this.u.push(...u); this.i.push(...info); this.c.push(...col); this.g.push(base); }
  quad(a, b, c, d, n, uv, info, col, base) { for (const [q, k] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) this.vert(q, n, uv[k], info, col, base); }
  edge(a, b, base) { this.e.push(...a, ...b); this.eg.push(base, base); }
  box(x, z, w, d, y0, y1, seed, col, roof, base, top = 1) {
    const q = (a, b, k = 1) => [x + a * w / 2 * k, z + b * d / 2 * k];
    this.prism([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], [q(-1, 1, top), q(1, 1, top), q(1, -1, top), q(-1, -1, top)], y0, y1, seed, col, roof, base, [w, d]);
  }
  prism(P, Q, y0, y1, seed, col, roof, base, size) {
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], e = Q[i], f = Q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-5) continue;
      const nn = [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L];
      this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [f[0], y1, f[1]], [e[0], y1, e[1]], nn, [[0, y0 - base], [L, y0 - base], [L, y1 - base], [0, y1 - base]], [seed + i * .013, this.plain && !this.keepUv ? 0 : L, y1 - base], col, base);
      this.edge([a[0], y0, a[1]], [e[0], y1, e[1]], base); this.edge([e[0], y1, e[1]], [f[0], y1, f[1]], base);
    }
    if (size) { const [w, d] = size; this.quad(...Q.map((q) => [q[0], y1, q[1]]), [0, 1, 0], [[0, 0], [w, 0], [w, d], [0, d]], [seed, w, -d], roof, base); return; }
    const v = Q.map((q) => new T.Vector2(q[0], -q[1]));
    for (const tri of T.ShapeUtils.triangulateShape(v, [])) for (const k of tri) this.vert([Q[k][0], y1, Q[k][1]], [0, 1, 0], [5, 5], [seed, 10, -10], roof, base);
  }
  geo() { const g = new T.BufferGeometry(), A = (k, a, n) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), n)); A('position', this.p, 3); A('normal', this.n, 3); A('aUv', this.u, 2); A('aInfo', this.i, 3); A('color', this.c, 3); A('aBase', this.g, 1); return g; }
}

export class City {
  constructor({ model: t, city: d, route, area, dem, vec, exaggeration = 3, mobile = false, kits = null }) {
    Object.assign(this, { t, d, route, mobile, kits });
    // 地形
    const cells = d.rp.filter((_, i) => i % Math.ceil(route.n / 600) === 0).map(([x, z]) => clamp(Math.round((z / S + .5) * (G - 1)), 0, G - 1) * G + clamp(Math.round((x / S + .5) * (G - 1)), 0, G - 1));
    const H = buildHeights(dem, area, G, G, cells, vec), sorted = Float32Array.from(H.grid).sort(), lo = sorted[Math.floor(sorted.length * .01)], k = S / area.km / 1000 * exaggeration;
    this.Y = Float32Array.from(H.grid, (h) => { const y = Math.max(0, h - lo) * k; return y < 2.2 ? y : 2.2 + 2.6 * (1 - Math.exp(-(y - 2.2) / 2.6)); });
    this.relief = Math.max(...this.Y);

    this.houses = makeHouses(d, t.lot); this.trees = makeTrees(d, mobile ? 2200 : 3600);
    this.setupRoute();
    this.azimuth = 0; // 北朝上
    this.houses = kits ? this.cast(this.houses) : regrid(this.houses, t.form, d);
    if (d.marks.length) { // 地標優先：整段影片裡會擋到地標的樓不蓋（200 公尺以上的超高樓本身就是地標，保留）
      const A = [-.2, -.1, 0, .1, .2].map((a) => this.azimuth + a), lot = (x, z) => this.ground(x, z), low = Math.min(...d.marks.map((l) => lot(l.x, l.z))), free = (x, z, h, w) => !blocks(d.marks, A, PITCH, x, z, h + Math.max(0, lot(x, z) - low), w);
      this.houses = this.houses.filter((b) => free(b.x, b.z, b.h, Math.max(b.w, b.d) / 2));
      d.tall = d.tall.filter((b) => b.h > 200 || free(b.cx, b.cz, towerH(b.h), .3));
    }
  }

  ground(x, z) {
    const u = clamp((x / S + .5) * (G - 1), 0, G - 1.001), v = clamp((z / S + .5) * (G - 1), 0, G - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (m, n) => this.Y[n * G + m];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  }

  /** 路線拆成可見區段；每段一條曲線，以公里數對應進度 */
  setupRoute() {
    const { route, d } = this, n = route.n, km = route.total / 1000, step = km / (n - 1);
    const len = d.rp.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - d.rp[i - 1][0], p[1] - d.rp[i - 1][1]) : 0), 0), unit = len / (n - 1), r = Math.max(1, Math.round(.07 / Math.max(unit, 1e-4)));
    const near = this.houses.filter((_, i) => i % 3 === 0), cover = this.kits ? clamp(near.length * 3 / 120) : clamp(near.length * 3 / 1500); // 樓越少，軌跡越貼近地面
    const lift = .3 + 1.15 * cover;
    this.runs = [];
    for (let i = 0; i < n;) {
      if (route.hidden[i]) { i++; continue; }
      let e = i; while (e + 1 < n && !route.hidden[e + 1]) e++;
      if (e > i) {
        const P = []; const every = Math.max(1, Math.round(r / 2));
        for (let q = i; q <= e; q += (q + every > e && q < e ? e - q : every)) { let x = 0, z = 0, c = 0; for (let w = -r; w <= r; w++) { const m = d.rp[clamp(q + w, i, e)]; x += m[0]; z += m[1]; c++; } P.push([x / c, z / c]); if (q === e) break; }
        const g = P.map((p) => this.ground(...p)), ys = g.map((_, a) => { let s = 0, c = 0; for (let w = -6; w <= 6; w++) { s += g[clamp(a + w, 0, g.length - 1)]; c++; } return Math.max(s / c, g[a]) + lift; });
        const curve = new T.CatmullRomCurve3(P.map((p, a) => new T.Vector3(p[0], ys[a], p[1]))); curve.arcLengthDivisions = Math.min(4000, P.length * 4);
        this.runs.push({ curve, a: i * step, b: e * step, n: clamp(Math.round(curve.getLength() / .07), 8, 2600) });
      }
      i = e + 1;
    }
  }
  /** 第 km 公里的 3D 位置；隱藏區段回傳 null */
  point(km) { const r = this.runs.find((q) => km >= q.a - 1e-9 && km <= q.b + 1e-9); return r ? r.curve.getPointAt(clamp((km - r.a) / (r.b - r.a))) : null; }

  build() {
    const { t, d } = this;
    const r = this.r = new T.WebGLRenderer({ antialias: !t.px, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setClearColor(0, 0); r.outputColorSpace = T.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    const sc = this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(27, 1, 1, 400); this.u = { uGrow: { value: 1 } };
    const head = 'uniform float uGrow;attribute float aBase;float grow(float y,float s){float g=clamp(uGrow*1.7-fract(s*7.)*.7,0.,1.);g=1.-pow(1.-g,3.);return aBase+(y-aBase)*g;}';
    const grow = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${head}attribute vec2 aUv;attribute vec3 aInfo;varying vec2 vU;varying vec3 vI;varying float vRoof;varying vec3 vP;`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vU=aUv;vI=aInfo;vRoof=step(.5,normal.y);transformed.y=grow(transformed.y,aInfo.x);'); };

    const m = new Mesher(), pick = (s) => t.b[Math.floor(s * 997) % t.b.length], tile = (s) => rgb(t.roofs ? t.roofs[Math.floor(s * 613) % t.roofs.length] : t.roof || pick(s));
    const marks = () => { m.plain = true; m.keepUv = t.mode === 2; for (const l of d.marks) buildLandmark(m, l, { ...t.mark, rgb }, this.ground(l.x, l.z) + .02, this.azimuth - .35); m.plain = false; }; // 地標牆面不套用窗格
    if (this.kits) this.raise(head);
    else if (t.form) { // 半透明材質需要由遠到近排序，地標先畫
      marks(); const far = this.azimuth, depth = (x, z) => -Math.sin(far) * x + Math.cos(far) * z;
      const jobs = this.houses.map((b) => [depth(b.x, b.z), () => this.house(m, b, pick, tile)]); this.towers(m, pick, (o) => jobs.push([depth(o.x, o.z), () => buildTower(m, t.form, { ...o, tile: tile(o.s) })]));
      jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());
    } else {
    for (const b of this.houses) {
      const k = .92 + .16 * ((b.s * 71) % 1), col = rgb(pick(b.s)).map((v) => Math.min(1, v * k)), roof = t.roof ? rgb(t.roof).map((v) => v * (.86 + .28 * ((b.s * 53) % 1))) : col;
      const g = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => this.ground(b.x + p * b.w / 2, b.z + q * b.d / 2)), y0 = Math.min(...g) - .02, h = b.h + (Math.max(...g) - y0) * .6, w = t.mode === 2 ? b.w * .95 : b.w, dp = t.mode === 2 ? b.d * .95 : b.d;
      if (b.h > 2) { m.box(b.x, b.z, w, dp, y0, y0 + h * .34, b.s, col, roof, y0); m.box(b.x, b.z, w * .84, dp * .84, y0 + h * .34, y0 + h * .9, b.s, col, roof, y0); m.box(b.x, b.z, w * .5, dp * .5, y0 + h * .9, y0 + h, b.s, col, roof, y0); }
      else { m.box(b.x, b.z, w, dp, y0, y0 + h, b.s, col, roof, y0); if (!t.mode && b.s > .45) m.box(b.x + w * .2 * (b.s > .7 ? 1 : -1), b.z, w * .3, dp * .38, y0 + h, y0 + h + .1, b.s, col, roof, y0); }
    }
    this.towers(m, pick); marks();
    }
    for (const q of d.roads.filter((a) => a.via).slice(0, 400)) this.viaduct(m, q);

    const hatchInk = `vec3(${rgb(t.line || '#333333').map((v) => v.toFixed(3))})`;
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, transparent: t.skin === 'glass' });
    mat.onBeforeCompile = (s) => {
      grow(s); s.uniforms.wA = { value: new T.Color(t.windows || '#000') };
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 wA;varying vec3 vP;varying vec2 vU;varying vec3 vI;varying float vRoof;' + (SKIN[t.skin] ? NOISE : ''))
        .replace('#include <color_fragment>', `#include <color_fragment>
        { float wall=1.-vRoof; diffuseColor.rgb*=mix(1.,mix(.55,1.,smoothstep(0.,.55,vU.y)),wall);
          ${t.windows ? `vec2 q=vec2(vU.x/.125,vU.y/.165),f=fract(q),fw=fwidth(q);float far=smoothstep(.45,1.1,max(fw.x,fw.y));
          float win=mix(step(.2,f.x)*step(f.x,.8)*step(.24,f.y)*step(f.y,.80),.34,far)*wall*step(.12,vU.y)*step(.05,vU.x)*step(vU.x,vI.y-.05); diffuseColor.rgb=mix(diffuseColor.rgb,wA,win*.55);` : ''} ${SKIN[t.skin] || ''} }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          ${t.mode === 2 ? `{ float W=vI.y,H=vRoof>.5?-vI.z:vI.z; float r=.11; vec2 e=vec2((1.-smoothstep(0.,r,vU.x))-smoothstep(W-r,W,vU.x),vRoof>.5?(1.-smoothstep(0.,r,vU.y))-smoothstep(H-r,H,vU.y):-smoothstep(H-r,H,vU.y));
            vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);vec2 ux=dFdx(vU),uy=dFdy(vU);float det=ux.x*uy.y-ux.y*uy.x; if(abs(det)>1e-9){vec3 tU=normalize((dx*uy.y-dy*ux.y)/det),tV=normalize((dy*ux.x-dx*uy.x)/det);normal=normalize(normal+.75*(e.x*tU+e.y*tV));} }` : ''}`);
      if (t.skin === 'etch') s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', HATCH(hatchInk, '1.-vRoof'));
    };
    if (m.p.length) {
      const mesh = new T.Mesh(m.geo(), mat); mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); mesh.customDepthMaterial.onBeforeCompile = grow; sc.add(mesh);
      if (t.edge) {
        const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(new Float32Array(m.e), 3)); eg.setAttribute('aBase', new T.BufferAttribute(new Float32Array(m.eg), 1));
        const em = new T.LineBasicMaterial({ color: t.edge[0], transparent: true, opacity: t.edge[1] }); em.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${head}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y=grow(transformed.y,0.);'); };
        this.edges = new T.LineSegments(eg, em); this.edges.renderOrder = 1; sc.add(this.edges);
      }
    }
    if (this.trees.length) {
      const im = this.treeMesh = new T.InstancedMesh(t.tree3 === 'cone' ? new T.ConeGeometry(1, 2.4, 5) : t.tree3 === 'cube' ? new T.BoxGeometry(1.7, 1.7, 1.7) : t.mode === 2 || t.tree3 === 'ball' ? new T.SphereGeometry(1, 10, 8) : new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .95, flatShading: t.mode !== 2 && t.tree3 !== 'ball' }), this.trees.length), M = new T.Matrix4(), c = new T.Color();
      this.trees.forEach((o, i) => { const q = o.r * (t.mode === 2 ? 1.15 : 1); M.makeScale(q, q * 1.25, q); M.setPosition(o.x, this.ground(o.x, o.z) + q * 1.05, o.z); im.setMatrixAt(i, M); im.setColorAt(i, c.set(t.tree[o.s > .5 ? 1 : 0]).multiplyScalar(.88 + o.s * .24)); });
      im.castShadow = im.receiveShadow = true; sc.add(im);
    }
    this.land();
    if (t.px) { const seen = new Set(); sc.traverse((o) => { const e = o.material; if (!e || seen.has(e)) return; seen.add(e); const was = e.onBeforeCompile; e.onBeforeCompile = function (s, r2) { was?.call(this, s, r2); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${DITHER}`).replace('#include <dithering_fragment>', DITHER_END); }; e.customProgramCacheKey = () => `px-${e.uuid}`; }); }
    const sun = new T.DirectionalLight(t.sun[0], t.sun[1]), a = this.azimuth, [sx, sy, sz] = t.sun[2]; // 光跟著觀看方位走，永遠從鏡頭左前方打過來
    sun.position.set(sx * Math.cos(a) - sz * Math.sin(a), sy, sx * Math.sin(a) + sz * Math.cos(a)).multiplyScalar(2.4); sun.castShadow = true;
    if (t.skin === 'glass') sun.shadow.intensity = .5;
    sun.shadow.mapSize.set(this.mobile ? 2048 : 4096, this.mobile ? 2048 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 100 }); sc.add(sun, new T.HemisphereLight(...t.amb));

    for (const q of this.runs) {
      const tube = (rad, o, order) => { const g = new T.TubeGeometry(q.curve, q.n, rad, 7), me = new T.Mesh(g, new T.MeshBasicMaterial({ color: t.track, ...o })); me.renderOrder = order; me.frustumCulled = false; sc.add(me); return me; };
      q.tubes = [tube(.15, { transparent: true, opacity: .6, depthTest: false }, 4), tube(.165, {}, 6)]; // 第一條在被樓擋住時仍看得到
    }
  }

  /** 為每塊地挑一棟 Blender 模型：矮的選矮房，高的選高房 */
  cast(list) {
    const H = this.kits.city.map((m, i) => ({ m, i })).filter((q) => q.m.kind === 'house').sort((a, b) => a.m.h - b.m.h), n = H.length;
    return list.map((b) => {
      const k = (b.s * 71.3) % 1, up = clamp((b.h - 1) / 2.4), i = Math.min(n - 1, Math.floor((up * .55 + k * (.72 - up * .27)) * n)), q = H[H[i].m.name === 'grove' && (b.s * 19.3) % 1 > .3 ? (i + 1) % n : i], s = Math.min(b.w, b.d * 1.12) / 2 / q.m.r * 1.16, sy = s * clamp(b.h / (q.m.h * s), .92, 1.22), t = (b.s * 37.7) % 1;
      return { ...b, m: q.i, k: s, sy, h: q.m.h * sy, a: t > .88 ? Math.PI / 2 : t > .76 ? -Math.PI / 2 : 0 };
    });
  }
  /** 擺放 Blender 建築組與地標 */
  raise(head) {
    const { t, d, kits } = this, c = (L, s, k = 1) => rgb(L[Math.floor(s * 997) % L.length]).map((v) => Math.min(1, v * k)), grow = { u: this.u, head: head.replace('attribute float aBase;', '').replace(/float grow\(float y,float s\)\{/, 'float growK(float s){').replace('return aBase+(y-aBase)*g;', 'return g;') };
    const L = Object.assign([...t.neon, ...t.neon, ...t.neon, ...t.neon].slice(0, 4), { glow: t.glow ?? .35 }), depth = kitDepth(grow), items = [], T1 = kits.city.map((m, i) => ({ m, i })).filter((q) => q.m.kind === 'tower'), used = [];
    this.towers(null, () => t.b[0], (o) => {
      // 真實高樓多半又細又高，縮到這個比例會看不清楚，因此放大基地並拉高
      const H = Math.max(2.3, (o.hi - o.lo) * 1.45), e = T1[Math.floor(((o.s * 97.3) % 1) * T1.length)], s = clamp(H / e.m.h, .78, Math.max(1.5, o.r * 1.5)), R = s * e.m.r;
      if (Math.abs(o.x) > S / 2 - R || Math.abs(o.z) > S / 2 - R || used.some((q) => Math.hypot(q[0] - o.x, q[1] - o.z) < q[2] + R * .9) || d.marks.some((l) => Math.hypot(l.x - o.x, l.z - o.z) < l.r + R * .8)) return;
      used.push([o.x, o.z, R]); items.push({ m: e.i, x: o.x, z: o.z, y: o.y, s, sy: clamp(H / e.m.h, s * .9, s * 1.4), a: 0, seed: o.s, wall: c(t.b, o.s), roof: c(t.roofs, (o.s * 3.7) % 1) });
    });
    this.houses = this.houses.filter((b) => !used.some((q) => Math.hypot(q[0] - b.x, q[1] - b.z) < q[2] + Math.min(b.w, b.d) * .38));
    for (const b of this.houses) { const g = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => this.ground(b.x + p * b.w * .4, b.z + q * b.d * .4)); items.push({ m: b.m, x: b.x, z: b.z, y: Math.min(...g) - .01, s: b.k, sy: b.sy, a: b.a, seed: b.s, wall: c(t.b, b.s, .95 + .1 * ((b.s * 53) % 1)), roof: c(t.roofs, (b.s * 3.7) % 1, .94 + .12 * ((b.s * 91) % 1)) }); }
    for (const m of placeKit(kits.city, items, kitMaterial(t.kitC, grow, L), depth)) this.sc.add(m);
    const k = t.mark, marks = d.marks.map((l) => { const i = kits.marks.findIndex((m) => m.name === l.type), m = kits.marks[i], s = l.r / m.r; l.top = m.h * s; return { m: i, x: l.x, z: l.z, y: this.ground(l.x, l.z) + .02, s, sy: s, a: .3, seed: .3, wall: rgb(k.wall), roof: rgb(k.roof) }; });
    for (const m of placeKit(kits.marks, marks, kitMaterial({ ...t.kitC, wall2: k.wall2, stone: k.stone, timber: k.dark, red: k.accent, gold: k.gold, green: k.green, white: k.wall }, grow, L), depth)) this.sc.add(m);
  }

  house(m, b, pick, tile) {
    const { t } = this, e = b.w / 2, f = b.d / 2, g = [[-e, -f], [e, -f], [e, f], [-e, f]].map(([p, q]) => this.ground(b.x + p, b.z + q)), y = Math.min(...g) - .02;
    const col = rgb(pick(b.s)).map((v) => Math.min(1, v * (.93 + .14 * ((b.s * 71) % 1))));
    buildHouse(m, t.form, { ...b, y, h: b.h + (Math.max(...g) - y) * .6, col, roof: t.roof ? rgb(t.roof) : col, tile: tile(b.s) });
  }

  towers(m, pick, add) {
    const { t, d } = this, wide = d.tall.length && S / 30, done = [];
    for (const b of d.tall) {
      const R = Math.max(...b.ring.map((p) => Math.hypot(p[0] - b.cx, p[1] - b.cz))), far = R < .24, k = far ? .4 / Math.max(R, .01) : b.h > 200 ? 1.35 : 1;
      // 大範圍地圖上高樓會被放大，擠在一起的只留最高的
      if (far && done.some((q) => Math.hypot(q[0] - b.cx, q[1] - b.cz) < .75)) continue;
      done.push([b.cx, b.cz]);
      let ring = b.ring.map((p) => [b.cx + (p[0] - b.cx) * k, b.cz + (p[1] - b.cz) * k]);
      let area = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area > 0) ring = ring.reverse();
      const s = Math.abs(Math.sin(b.cx * 91.7 + b.cz * 37.3) * 437.5) % 1, col = rgb(pick(s)), roof = t.roof ? rgb(t.roof) : col, y0 = this.ground(b.cx, b.cz) - .02;
      const lo = far ? y0 : y0 + (b.min > 3 ? towerH(b.min) : 0), hi = y0 + towerH(b.h) * (far ? .75 : 1);
      if (add && hi > lo) { add({ x: b.cx, z: b.cz, ring, r: Math.max(.3, Math.sqrt(Math.abs(area) / 2 / Math.PI) * 1.1), lo, hi, s, col, roof, y: y0 }); continue; }
      if (wide && hi > lo) m.prism(ring, ring, lo, hi, s, col, roof, y0);
    }
  }
  viaduct(m, r) {
    const c = rgb(this.t.plaza), top = rgb(this.t.road), H = S / 2 - .2;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || [...a, ...b].some((v) => Math.abs(v) > H)) continue;
      const nx = -(b[1] - a[1]) / L * .17, nz = (b[0] - a[0]) / L * .17, y = Math.max(this.ground(...a), this.ground(...b)), P = [[a[0] - nx, a[1] - nz], [a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]];
      m.prism(P, P, y + .3, y + .38, .5, c, top, y);
    }
  }

  land() {
    const { t, sc } = this, pos = new Float32Array(G * G * 3), uv = new Float32Array(G * G * 2), idx = [], st = S / (G - 1);
    for (let j = 0, p = 0; j < G; j++) for (let i = 0; i < G; i++, p++) { pos.set([i * st - S / 2, this.Y[p], j * st - S / 2], p * 3); uv.set([i / (G - 1), j / (G - 1)], p * 2); if (i < G - 1 && j < G - 1) idx.push(p, p + G, p + 1, p + 1, p + G, p + G + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const size = Math.min(this.mobile ? 2048 : 4096, this.r.capabilities.maxTextureSize), tex = new T.CanvasTexture(groundCanvas(t, this.d, this.houses, size)); tex.flipY = false; tex.anisotropy = 8; tex.colorSpace = T.NoColorSpace;
    const gmat = new T.MeshStandardMaterial({ map: tex, roughness: .95 });
    if (t.skin === 'etch') gmat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <dithering_fragment>', HATCH(`vec3(${rgb(t.line).map((v) => v.toFixed(3))})`, '0.')); };
    const gm = new T.Mesh(g, gmat); gm.receiveShadow = true; gm.castShadow = this.relief > .6; sc.add(gm);
    // 地形剖面側牆
    const W = [], wall = (p, q) => { const a = [pos[p * 3], pos[p * 3 + 1], pos[p * 3 + 2]], b = [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]]; W.push(...a, a[0], -.1, a[2], ...b, ...b, a[0], -.1, a[2], b[0], -.1, b[2]); };
    for (let i = 0; i < G - 1; i++) { wall(i, i + 1); wall((G - 1) * G + i, (G - 1) * G + i + 1); wall(i * G, (i + 1) * G); wall(i * G + G - 1, (i + 1) * G + G - 1); }
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(new Float32Array(W), 3)); wg.computeVertexNormals(); sc.add(new T.Mesh(wg, new T.MeshStandardMaterial({ color: t.soil, roughness: .95, side: T.DoubleSide })));
    const slab = (s, y0, y1, col) => { const b = new T.Mesh(new T.BoxGeometry(s, y1 - y0, s), new T.MeshStandardMaterial({ color: col, roughness: .7 })); b.position.y = (y0 + y1) / 2; sc.add(b); };
    slab(S + .5, -.42, -.02, t.rim); slab(S + .9, -1.7, -.42, t.slab);
  }

  /** view: { w, h, D 鏡頭距離, ox, oy 城市中心在畫面上的比例位置 } */
  setView(v) { this.view = v; const px = this.t.px ? Math.max(2, Math.round(Math.min(v.w, v.h) / this.t.px)) : 1; this.r.setSize(Math.round(v.w / px), Math.round(v.h / px), false); this.cam.aspect = v.w / v.h; this.cam.setViewOffset(v.w, v.h, v.w * (.5 - v.ox), v.h * (.5 - v.oy), v.w, v.h); this.cam.updateProjectionMatrix(); this.lastG = -1; }

  /** 跟拍時鏡頭對準的位置：跑者前後半秒的平均，轉彎才不會晃 */
  focus(shot) {
    const lo = this.runs[0].a, hi = this.runs.at(-1).b, p = new T.Vector3(); let w = 0;
    for (let i = -8; i <= 8; i++) { const km = clamp(shot.kmOf(shot.sec + i * .065), lo, hi), q = this.point(km) || this.point(this.runs.reduce((b, r) => { const v = clamp(km, r.a, r.b); return Math.abs(v - km) < Math.abs(b - km) ? v : b; }, lo)), k = Math.exp(-i * i / 24); p.addScaledVector(q, k); w += k; }
    return p.divideScalar(w);
  }

  /** 渲染到自己的畫布；shot 見 camera.js。回傳跑者在畫面上的像素位置（隱藏時為 null） */
  render(shot) {
    const { km, grow: g0, zoom, az } = shot, grown = ease(g0), v = this.view, cam = this.cam;
    if (g0 !== this.lastG) {
      this.u.uGrow.value = g0; if (this.treeMesh) { const k = ease(clamp(g0 * 1.4 - .4)); this.treeMesh.visible = k > 0; this.treeMesh.position.y = (k - 1) * .6; }
      if (this.edges) { this.edges.visible = g0 > .6; this.edges.material.opacity = this.t.edge[1] * clamp(g0 * 2.5 - 1.5); }
      this.r.shadowMap.autoUpdate = false; this.r.shadowMap.needsUpdate = true; this.lastG = g0;
    }
    for (const q of this.runs) { const n = Math.floor(clamp((km - q.a) / (q.b - q.a)) * q.n); for (const m of q.tubes) { m.geometry.setDrawRange(0, n * 42); m.visible = n > 0; } }
    // 距離等比縮放，視線中心同步移動，起點會直直放大、不會繞路
    const near = this.kits ? v.near * .8 : v.near; const far = v.D * (1 + .12 * (1 - grown) + .2 * Math.abs(Math.sin(az))), D = far * near ** zoom, w = (1 - near ** zoom) / (1 - near), P = PITCH + .1 * zoom;
    const c = new T.Vector3(0, Math.min(1.2, this.relief * .3), 0); if (zoom > 0) c.lerp(this.focus(shot), w);
    const mix = (a, b) => a + (b - a) * zoom; cam.setViewOffset(v.w, v.h, v.w * (.5 - mix(v.ox, v.nx)), v.h * (.5 - mix(v.oy, v.ny)), v.w, v.h);
    cam.position.set(c.x - Math.sin(az) * Math.cos(P) * D, c.y + Math.sin(P) * D, c.z + Math.cos(az) * Math.cos(P) * D); cam.lookAt(c); cam.updateMatrixWorld();
    this.r.render(this.sc, cam);
    const p = this.point(km); if (!p) return null; p.project(cam);
    return [(p.x * .5 + .5) * v.w, (.5 - p.y * .5) * v.h];
  }
  /** 地標頂端在畫面上的位置，標名稱用 */
  markPoints() { return this.d.marks.map((l) => { const p = new T.Vector3(l.x, this.ground(l.x, l.z) + (l.top ? l.top + .12 : { tower: 6.9, wheel: 4.6, pagoda: 5.5, church: 5.2, castle: 5, stadium: 2.3, dome: 2 }[l.type] || 3.6), l.z).project(this.cam); return { ...l, at: [(p.x * .5 + .5) * this.view.w, (.5 - p.y * .5) * this.view.h], depth: p.z }; }); }
  get canvas() { return this.r.domElement; }
  dispose() { this.sc?.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material, o.customDepthMaterial]) { m?.map?.dispose(); m?.dispose(); } }); this.r?.dispose(); this.r?.forceContextLoss?.(); }
}
