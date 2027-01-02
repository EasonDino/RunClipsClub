// Blender 建築組：解壓、換色材質與大量擺放。模型由 tools/kits 產生
import * as T from '../vendor/libs.js';
import { NOISE } from './forms.js';

const LOAD = { japan: () => import('./kits/japan.js'), gothic: () => import('./kits/gothic.js'), magic: () => import('./kits/magic.js'), cyber: () => import('./kits/cyber.js'), retro: () => import('./kits/retro.js'), marks: () => import('./kits/marks.js') };
const cache = {};
/** 下載並解開一組模型 */
export function loadKit(name) { return cache[name] ||= open(name).catch((e) => { delete cache[name]; throw e; }); }
async function open(name) {
  const { models, data } = (await LOAD[name]()).default, raw = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return models.map((m) => {
    const [at, n] = m.v, weave = (A, off) => { const o = new A(n * 3), s = new A(buf, off, n * 3); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) o[i * 3 + k] = s[k * n + i]; return o; };
    return { ...m, pos: new Int16Array(buf, at, n * 3), nor: weave(Int8Array, at + n * 6), key: weave(Uint8Array, at + n * 9), idx: new Uint16Array(buf, m.i[0], m.i[1]) };
  });
}

const ROLES = ['wall', 'wall2', 'roof', 'timber', 'glass', 'lit', 'glowA', 'glowB', 'stone', 'red', 'gold', 'green', 'facade', 'ridge', 'white', 'paper'];
/** 材質：頂點只記「部位」，顏色在執行時代入，所以能換色系 */
export function kitMaterial(colors, grow, lights) {
  const c = ROLES.map((k) => new T.Color(colors[k] || '#ff00ff')), mat = new T.MeshStandardMaterial({ roughness: .82, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, grow.u, { uC: { value: c }, uL: { value: lights.map((q) => new T.Color(q)) } });
    s.vertexShader = vert(s.vertexShader, grow.head);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uC[16],uL[4];varying vec3 vWall,vRf,vK,vL,vNn;varying float vS;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      int r=int(vK.x+.5);vec3 gl=vec3(0.);float ao=vK.y/255.;vec3 q=r==0||r==12?vWall:r==2?vRf:r==13?vRf*.68:uC[r];
      float id=h2(vec2(floor(vK.z+.5),floor(vS*977.)));
      if(r==5){bool on=id>.35;q=on?uC[5]:mix(uC[4],uC[5],.25);gl=on?uC[5]*uGlow:vec3(0.);}
      if(r==6||r==7){vec3 g=uL[int(mod(floor(vS*389.)+(r==7?1.:0.),4.))];q=g*.2;gl=g*.95;}
      if(r==12&&abs(vNn.y)<.5){vec2 u=vec2(abs(vNn.x)>abs(vNn.z)?vL.z:vL.x,vL.y)/vec2(.085,.12),f=fract(u),w=fwidth(u),c=floor(u);float far=smoothstep(.5,1.2,max(w.x,w.y)),pt=floor(vK.z+.5),k=h2(c+floor(vS*997.)+pt),b=h2(vec2(c.y,floor(vS*997.)+pt));
        float n=mix(step(.16,f.x)*step(f.x,.84)*step(.28,f.y)*step(f.y,.8),.42,far),on=step(.58,k)*.85+step(.88,b)*.6;q=mix(q,uC[4],n*.7);gl=(k>.9?uL[1]:k>.74?uL[0]:uC[5])*n*on*.8*uGlow;ao=mix(ao,1.,.0);}
      q*=.95+.1*ns(vL.xz*9.+vL.y*7.);
      diffuseColor.rgb=q*mix(.42,1.06,ao);`.replaceAll('uGlow', lights.glow.toFixed(2)))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gl;');
  };
  return mat;
}
const vert = (v, head) => v.replace('#include <common>', `#include <common>\n${head}attribute vec3 aK,iWall,iRoof;attribute float iS;varying vec3 vWall,vRf,vK,vL,vNn;varying float vS;`)
  .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWall=iWall;vRf=iRoof;vK=aK;vS=iS;vNn=normal;
  #ifdef USE_INSTANCING\nvL=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#else\nvL=position;\n#endif\ntransformed.y*=growK(iS);`);
export const kitDepth = (grow) => { const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, grow.u); s.vertexShader = vert(s.vertexShader, grow.head); }; return d; };

/** items = [{ m 模型編號, x, y, z, s 水平比例, sy 垂直比例, a 轉角, seed, wall, roof }] → InstancedMesh[] */
export function placeKit(kit, items, mat, depth) {
  return kit.map((m, k) => {
    const list = items.filter((o) => o.m === k); if (!list.length) return null;
    const g = new T.BufferGeometry(), q = m.q, M = new T.Matrix4(), R = new T.Matrix4(), I = (key, n, fn) => { const a = new Float32Array(list.length * n); list.forEach((o, i) => a.set(fn(o), i * n)); g.setAttribute(key, new T.InstancedBufferAttribute(a, n)); };
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(m.pos, (v) => v * q), 3)); g.setAttribute('normal', new T.BufferAttribute(m.nor, 3, true)); g.setAttribute('aK', new T.BufferAttribute(m.key, 3)); g.setIndex(new T.BufferAttribute(m.idx, 1));
    I('iWall', 3, (o) => o.wall); I('iRoof', 3, (o) => o.roof); I('iS', 1, (o) => [o.seed]);
    const mesh = new T.InstancedMesh(g, mat, list.length); list.forEach((o, i) => { M.makeScale(o.s, o.sy, o.s); R.makeRotationY(o.a); R.multiply(M); R.setPosition(o.x, o.y, o.z); mesh.setMatrixAt(i, R); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.frustumCulled = false; return mesh;
  }).filter(Boolean);
}
