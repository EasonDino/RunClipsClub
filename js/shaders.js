const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*noise(p)+.3*noise(p*2.1+7.)+.2*noise(p*4.3+19.);}
`;
export const terrainVS = `
attribute float aH; varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying float vH;
void main(){vP=position;vN=normal;vUv=uv;vH=aH;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export const terrainFS = (style) => `
#define STYLE ${style}
precision highp float;
uniform sampler2D map; uniform vec3 sun; uniform float uStep; uniform vec2 uFog; uniform vec3 uFogColor; uniform vec3 uCam; uniform vec2 uHalf;
varying vec3 vP; varying vec3 vN; varying vec2 vUv; varying float vH;
${NOISE}
float contour(float step,float w){float f=vH/step;float fw=max(fwidth(f),1e-5);float d=abs(fract(f-.5)-.5)/fw;
  return (1.-smoothstep(w-.6,w+.6,d))*(1.-smoothstep(.25,.6,fw))*smoothstep(.004,.03,1.-normalize(vN).y);}
float grid(float s,float w){vec2 q=vP.xz/s;vec2 fw=max(fwidth(q),vec2(1e-5));vec2 d=abs(fract(q-.5)-.5)/fw;
  return (1.-smoothstep(w-.6,w+.6,min(d.x,d.y)))*(1.-smoothstep(.2,.5,max(fw.x,fw.y)));}
void main(){
  vec3 n=normalize(vN); float l=clamp(dot(n,sun),0.,1.); float flatL=sun.y; float rel=l-flatL;
  vec3 c=texture2D(map,vUv).rgb;
#if STYLE==0
  c=pow(c,vec3(.58))*vec3(1.17,1.06,.90); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.10);
  c*=.94+.16*(noise(vP.xz*90.)-.5)+.12*(noise(vP.xz*26.)-.5);
  c*=1.+rel*(rel>0.?.95:.78); c+=vec3(.10,.07,.02)*max(rel,0.);
#elif STYLE==1
  float wash=fbm(vP.xz*2.6); c*=.93+.16*wash; c*=1.+rel*.42;
  c*=.97+.06*noise(vP.xz*70.);
  float h=(vP.x+vP.z)*30.+1.6*noise(vP.xz*9.); float fw=fwidth(h);
  float hatch=(1.-smoothstep(.10,.10+fw*1.3,abs(fract(h)-.5)))*(1.-smoothstep(.3,.7,fw));
  c=mix(c,vec3(.33,.24,.19),hatch*smoothstep(.10,.38,-rel)*.62);
  c=mix(c,vec3(.45,.34,.26),contour(uStep,.7)*.38); c=mix(c,vec3(.36,.26,.20),contour(uStep*5.,1.2)*.5);
#elif STYLE==2
  float t=smoothstep(0.,1.,clamp(vP.y/1.6+.45,0.,1.));
  c=c*1.35+vec3(.012,.008,.03); c*=1.+rel*1.2; c+=vec3(.20,.07,.42)*max(rel,0.)*1.3;
  vec3 neon=mix(vec3(.05,.72,.86),vec3(1.,.18,.62),t);
  c+=neon*contour(uStep,.7)*.42; c+=neon*contour(uStep*5.,1.3)*.75;
  c+=vec3(.36,.18,.85)*grid(.5,.6)*.34;
#else
  float a=fbm(vP.xz*3.2),b=fbm(vP.xz*17.+3.); c*=.72+.62*a; c*=.86+.30*b;
  float cr=abs(noise(vP.xz*13.+5.*a)-.5); c*=1.-.42*(1.-smoothstep(.0,.045,cr));
  c*=1.+rel*1.35; c+=vec3(.20,.10,.02)*max(rel,0.);
  c=mix(c,vec3(.17,.10,.06),contour(uStep*2.5,.7)*.22);
#endif
  float f=smoothstep(uFog.x,uFog.y,distance(vP,uCam)); c=mix(c,uFogColor,f*${['.38', '.30', '.50', '.72'][style]});
  vec2 e=uHalf-abs(vP.xz); float edge=min(e.x,e.y)/min(uHalf.x,uHalf.y);
  float al=smoothstep(.0,.16,edge+(noise(vP.xz*5.)-.5)*${style === 1 ? '.10' : '.03'});
  gl_FragColor=vec4(clamp(c,0.,1.),al);
}`;

export const buildingVS = `
attribute vec3 aWin; varying vec3 vN; varying vec3 vWin; varying vec3 vP;
void main(){vN=normal;vWin=aWin;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const buildingFS = (style) => `
#define STYLE ${style}
precision highp float; uniform vec3 sun; varying vec3 vN; varying vec3 vWin; varying vec3 vP;
${NOISE}
void main(){ float l=clamp(dot(vN,sun),0.,1.); float roof=step(.5,vN.y); vec3 c;
#if STYLE==1
  c=mix(vec3(.86,.75,.62),vec3(.98,.93,.82),roof); c=mix(c,vec3(.80,.47,.36),roof*step(.72,vWin.z)); c*=.74+.34*l+.10*roof;
#elif STYLE==2
  c=mix(vec3(.10,.05,.26),vec3(.24,.10,.52),roof);
  vec2 q=vWin.xy*vec2(95.,60.); float lit=step(.62,hash(floor(q)+vWin.z*91.)); vec2 f=fract(q);
  float w=lit*step(.22,f.x)*step(.3,f.y)*(1.-roof);
  c+=w*mix(vec3(.05,.75,.9),vec3(1.,.25,.6),step(.55,vWin.z)); c+=vec3(.12,.06,.26)*l;
#else
  float g=noise(vP.xz*120.+vWin.y*80.); c=mix(vec3(.36,.25,.18),vec3(.52,.38,.26),roof); c*=.55+.45*g; c*=.62+.72*l;
#endif
  gl_FragColor=vec4(c,1.); }`;
