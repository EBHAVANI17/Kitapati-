import * as THREE from 'three';

// Uniforms shared by every material, so one write moves the whole village.
export const G = {
  uTime: { value: 0 }, uWind: { value: 1 }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, .8, .5) }, uPlayer: { value: new THREE.Vector3() }, uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 },
};
// Textures rendered in Blender from modelled leaves, soil and turf, shared by all materials.
export const TEX = { uLeaf: { value: null }, uSoilT: { value: null }, uTurf: { value: null }, uMural: { value: null } };
export async function loadTextures(done) {
  const one = async (f, k, tile) => { const t = await new THREE.TextureLoader().loadAsync('assets/' + f); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (tile) t.wrapS = t.wrapT = THREE.RepeatWrapping; TEX[k].value = t; done(); };
  TEX.uMural.value = mural(); await Promise.all([one('leaves.webp', 'uLeaf'), one('soil.webp', 'uSoilT', 1), one('turf.webp', 'uTurf', 1)]);
}
// White rice-paste vines painted on the house walls.
function mural() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 5; const dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  for (const e of [16, 240]) { x.beginPath(); x.moveTo(e, 0); x.lineTo(e, 512); x.stroke(); for (let y = 16; y < 512; y += 32) dot(e + (e < 99 ? 16 : -16), y, 5); }
  x.beginPath(); for (let y = 0; y <= 512; y += 4) x.lineTo(128 + 34 * Math.sin(y / 512 * Math.PI * 4), y); x.stroke();
  for (let i = 0; i < 8; i++) { const y = 32 + i * 64, s = i % 2 ? 1 : -1, bx = 128 + 34 * Math.sin(y / 512 * Math.PI * 4); x.lineWidth = 4.5; x.beginPath(); for (let a = 0; a < 40; a++) { const q = a / 39, r = 27 * (1 - q * .85), w = q * 8.4; x.lineTo(bx + s * 40 - s * Math.cos(w) * r, y - Math.sin(w) * r); } x.stroke(); dot(bx + s * 40, y, 4); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; x.beginPath(); x.ellipse(bx - s * 34 + Math.cos(a) * 12, y + Math.sin(a) * 12, 9, 4.5, a, 0, 7); x.fill(); } }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const lin = h => new THREE.Color(h);
export const SLOTS = 16;
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.13+7.)*.27+vn(p*4.3+3.)*.15+vn(p*9.1)*.08;}`;

// One material shades skin, hair, eyes, cloth, brass, leaves and walls, chosen per vertex by "slot".
export function makeMaterial({ tints = {}, pats = [0, 0, 0], wind = false, side = THREE.DoubleSide, flap = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, side, envMapIntensity: .5 });
  const tint = Array.from({ length: SLOTS }, (_, i) => tints[i] !== undefined ? lin(tints[i]) : new THREE.Color(1, 1, 1));
  if (wind) m.alphaToCoverage = true; m.userData.uTint = { value: tint }; m.userData.uPat = { value: new THREE.Vector3(...pats) };
  m.defines = { WIND: wind ? 1 : 0, FLAP: flap };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, TEX, { uTint: m.userData.uTint, uPat: m.userData.uPat });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aCloth; attribute vec2 aMeta; uniform vec3 uTint[${SLOTS}]; uniform float uTime,uWind; uniform vec3 uPlayer;
      varying vec3 vTint; varying float vSlot; varying vec2 vCloth;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSlot=floor(aMeta.x+.5); vTint=uTint[int(vSlot)]; vCloth=aCloth; if(vSlot>11.5&&vSlot<12.5)vCloth=vec2(position.x+position.z,1.-position.y);
      #if WIND==1
        vec4 o4=vec4(0.,0.,0.,1.);
        #ifdef USE_INSTANCING
          o4=instanceMatrix*o4;
        #endif
        vec3 o=(modelMatrix*o4).xyz;
        float gust=.55+.45*sin(uTime*.7+o.x*.11+o.z*.07);
        if((vSlot>9.5&&vSlot<10.5)||(vSlot>12.5&&vSlot<13.5)){float a=max(position.y-.3,0.)*.016*uWind*gust; transformed.x+=a*sin(uTime*1.5+o.x+position.y*.7); transformed.z+=a*.6*cos(uTime*1.2+o.z);
          float f=.022*uWind; transformed+=f*vec3(sin(uTime*4.2+position.x*7.),cos(uTime*3.7+position.z*6.),sin(uTime*4.6+position.y*8.));}
        if((vSlot>10.5&&vSlot<11.5)||vSlot>13.5){float k=position.y*position.y; transformed.x+=k*(.5*gust*uWind*sin(uTime*1.9+o.x*.45+o.z*.3)+.25*uWind); 
          vec2 d=o.xz-uPlayer.xz; float q=1.-smoothstep(.15,.75,length(d)); transformed.xz+=normalize(d+.001)*q*position.y*.9; transformed.y*=1.-q*.45;}
      #endif
      #if FLAP==1
        transformed.y+=abs(position.x)*sin(uTime*15.+instanceMatrix[3].x*3.)*1.1;
      #elif FLAP==2
        if(abs(position.x)>.04) transformed.y+=(abs(position.x)-.03)*sin(uTime*9.+instanceMatrix[3].z)*.9;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTime,uNight; uniform vec3 uSunV,uSunC,uPat; uniform sampler2D uLeaf,uMural; varying vec3 vTint; varying float vSlot; varying vec2 vCloth; ${NOISE}
      float patt(vec2 p,float k){ // returns -1..1 : darker motif .. lighter thread
        float aa=fwidth(p.x)+fwidth(p.y); float fine=1.-smoothstep(.002,.006,aa); float mid=1.-smoothstep(.02,.07,aa);
        float w=(sin(p.x*2400.)*.5+sin(p.y*2400.)*.5)*.10*fine + (vn(p*vec2(260.,40.))-.5)*.10*mid;
        if(k<.5) return w;
        if(k<1.5){vec2 q=p/.06; q.x+=.5*mod(floor(q.y),2.); q=fract(q)-.5; float a=atan(q.y,q.x); return w+mid*smoothstep(.03,0.,length(q)-.15-.05*cos(a*5.));}
        if(k<2.5) return w+mid*smoothstep(.62,.72,abs(fract(p.x/.05)*2.-1.));
        if(k<3.5){vec2 q=abs(fract(p/.06)*2.-1.); return w+mid*(.55*step(.66,q.x)+.55*step(.66,q.y));}
        if(k<4.5){vec2 q=p/.085; q.x+=.5*mod(floor(q.y),2.); q=fract(q)-.5; float a=atan(q.y,q.x),r=length(q); float f=smoothstep(.02,0.,r-.24*abs(cos(a*2.5))-.03)*step(.05,r); return w+mid*(f-.6*smoothstep(.02,0.,abs(r-.40)-.012));}
        vec2 q=abs(fract(p/.03)*2.-1.); return w+mid*(.7*step(q.x+q.y,.75)-.12);
      }`)
      .replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb*vTint; float S=floor(vSlot+.5); float glint=0.;
        #if WIND==1
        if(S>12.5){ vec4 lf=texture2D(uLeaf,vCloth); vec2 tx=vCloth*vec2(2048.,1024.); float mp=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx))))); float al=lf.a*(1.+mp*.28); diffuseColor.a=clamp((al-.46)/max(fwidth(al),.001)+.5,0.,1.); if(diffuseColor.a<.02)discard; diffuseColor.rgb*=lf.rgb*(S==13.?1.25:1.35); }
        #endif
        if(S==6.&&vColor.b<.03){ vec2 q=(vColor.rg-.5)*2.5; float rr=length(q),an=atan(q.y,q.x),aa=fwidth(rr)*1.2; float fib=.5+.5*sin(an*46.+sin(an*17.)*2.);
          vec3 ir=mix(vec3(.46,.185,.045),vec3(.11,.036,.010),smoothstep(-.75,.75,q.y)); ir*=.84+.24*fib*smoothstep(.35,.8,rr); ir=mix(ir,ir*.30,smoothstep(.80,.96,rr)); ir=mix(vec3(.010,.005,.004),ir,smoothstep(.45-aa,.47+aa,rr));
          glint=smoothstep(.17,.11,length(q-vec2(-.30,.30)))*.9+smoothstep(.09,.04,length(q-vec2(.30,-.32)))*.45; diffuseColor.rgb=ir; } float PT=0.;
        if(S>1.5&&S<4.5){ float k=S<2.5?uPat.x:S<3.5?uPat.y:uPat.z; PT=patt(vCloth,k);
          vec3 b=diffuseColor.rgb; float L=dot(b,vec3(.3,.59,.11)); vec3 mot=L>.45?b*vec3(.80,.52,.30):mix(b,vec3(1.,.74,.30),.62); diffuseColor.rgb=PT>0.?mix(b,mot,min(PT,1.)*.75):b*(1.+PT); float fo=fbm(vCloth*vec2(13.,3.2)+vec2(0.,vCloth.x*4.)); diffuseColor.rgb*=.70+.56*fo; }
        if(S==1.){ diffuseColor.rgb*=.93+.14*vn(vCloth*90.); }
        if(S==5.){ diffuseColor.rgb*=.75+.5*vn(vCloth*vec2(420.,24.)); }
        if(S>11.5&&S<12.5){ float n=fbm(vCloth*1.7); float vL=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb*=.86+.24*n; diffuseColor.rgb*=mix(.80,1.,smoothstep(.0,.9,1.-vCloth.y+n*.5)); float hz=1.-vCloth.y,mv=mod(vCloth.x+.35,2.45); if(mv<.62){ float mu=texture2D(uMural,vec2(mv/.62,hz/1.24)).a*smoothstep(1.02,1.06,hz)*smoothstep(2.5,2.4,hz); diffuseColor.rgb=mix(diffuseColor.rgb,vL>.62?vec3(.62,.20,.10):vec3(.93,.90,.84),mu*.85); } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if WIND==1
        if(S>12.5) normal=normalize(vNormal);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
        if(S==1.)roughnessFactor=.56; else if(S==5.)roughnessFactor=.42; else if(S==6.)roughnessFactor=.10; else if(S==8.)roughnessFactor=.32; else if(S==9.)roughnessFactor=.18; else if(S==4.)roughnessFactor=.6; else if(S==10.||S==13.)roughnessFactor=.62;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=S==8.?.65:0.;`)
      .replace('#include <opaque_fragment>', `
        vec3 Nn=normalize(normal); vec3 V=normalize(vViewPosition); float nl=dot(Nn,uSunV); float fr=pow(1.-clamp(dot(Nn,V),0.,1.),3.);
        if(S==1.){ float w=max((nl+.55)/1.55,0.)-max(nl,0.); outgoingLight+=diffuseColor.rgb*vec3(1.,.40,.26)*uSunC*max(w,0.)*.55; outgoingLight+=diffuseColor.rgb*vec3(1.,.55,.38)*fr*.35*uSunC; }
        else if(S>1.5&&S<5.5) outgoingLight+=(diffuseColor.rgb*.6+.03)*uSunC*fr*.35;
        else if(S==10.||S==11.||S>12.5){ float bk=pow(max(dot(V,-uSunV),0.),2.)*.7+.12; outgoingLight+=diffuseColor.rgb*vec3(1.1,1.05,.45)*uSunC*bk; }
        outgoingLight+=vec3(1.,.97,.92)*glint*mix(1.,.55,uNight);
        if(S==7.){ outgoingLight=vColor.g<.9&&vColor.r>.95&&vColor.b<.8?mix(diffuseColor.rgb*.8,vec3(3.2,1.7,.55),uNight):vec3(.95); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mitti' + (wind ? 1 : 0) + flap;
  return m;
}

export function makeGround(mask, region) {
  const m = new THREE.MeshStandardMaterial({ roughness: .96, envMapIntensity: .25 });
  const u = m.userData.u = { ...TEX, uMask: { value: mask }, uSoil: { value: lin(region.soil) }, uGa: { value: lin(region.grass[0]) }, uGb: { value: lin(region.grass[1]) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform sampler2D uMask,uSoilT,uTurf; uniform vec3 uSoil,uGa,uGb,uSunV; uniform float uTime,uNight,uWet,uSnow; float gWet=0.; ${NOISE}`)
      .replace('#include <color_fragment>', `
        vec2 p=vW.xz; float n=fbm(p*.35),n2=fbm(p*1.9+4.),n3=vn(p*17.),n4=vn(p*46.); vec4 k=texture2D(uMask,p/120.+.5); if(max(abs(p.x),abs(p.y))>59.)k=vec4(0.);
        mat2 R2=mat2(.8,-.6,.6,.8); vec3 so=mix(texture2D(uSoilT,p/2.7).rgb,texture2D(uSoilT,R2*p/7.3).rgb,.38), tu=mix(texture2D(uTurf,p/2.3).rgb,texture2D(uTurf,R2*p/6.1).rgb,.35); float path=smoothstep(.34,.60,k.r+(n2-.5)*.42+(dot(so-tu,vec3(.33))-.18)*.55);
        vec3 gc=mix(uGa,uGb,smoothstep(.25,.75,n+.25*(n2-.5))); vec3 grass=tu*3.9*mix(vec3(1.),gc/vec3(.24,.30,.07),.55)*(.78+.44*n);
        vec3 soil=so*1.12*mix(vec3(1.),uSoil/vec3(.42,.24,.12),.42)*(.84+.32*n);
        vec3 c=mix(grass,soil,path); 
        float wet=smoothstep(.4,.6,k.g); vec3 mud=mix(uSoil*.42,vec3(.13,.17,.11),.45)*(.8+.4*n2); c=mix(c,mud,wet); gWet=wet*(1.-path);
        float basin=smoothstep(0.,-.55,vW.y); c=mix(c,vec3(.20,.17,.10)*(.7+.5*n2),basin); c=mix(c,c*vec3(.72,.70,.62),k.b);
        float hill=smoothstep(62.,96.,length(p)); c=mix(c,mix(uGa,uGb,.35)*vec3(.62,.80,.62),hill*.7);
        c*=1.-uWet*mix(.16,.42,path); gWet=max(gWet,uWet*mix(.25,.62,path)*smoothstep(.35,.7,n2)); c=mix(c,vec3(.92,.90,.88)*(.94+.1*n),uSnow*smoothstep(.1,.5,uSnow+.5*n2-.12*path-.1)*step(-.05,vW.y)); diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.16,gWet);');
  };
  return m;
}

export function makeWater() {
  return new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...G, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uRip: { value: new THREE.Vector4(0, 0, -99, 0) }, uRefl: { value: null }, uRM: { value: new THREE.Matrix4() }, uOn: { value: 0 }, fogColor: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vW; varying vec4 vR; uniform mat4 uRM; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uRM*w;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW; varying vec4 vR; uniform sampler2D uRefl; uniform float uOn; uniform float uTime,uNight; uniform vec3 uTop,uHor,uSunC; uniform vec4 uRip; ${NOISE}
      void main(){ vec2 p=vW.xz; float t=uTime; vec2 e=vec2(.08,0.);
        #define H(q) (vn((q)*1.6+t*vec2(.25,.12))*.5+vn((q)*3.7-t*vec2(.18,.31))*.25)
        float h=H(p); vec2 g=vec2(H(p+e.xy)-h,H(p+e.yx)-h)/e.x; float far=length(cameraPosition-vW); g/=1.+far*.06; float d=length(p-uRip.xy),a=t-uRip.z; g+=normalize(p-uRip.xy+.001)*sin(d*9.-a*9.)*exp(-a*1.2)*exp(-abs(d-a*1.1)*2.)*1.6*step(0.,a);
        vec3 n=normalize(vec3(-g.x*.10,1.,-g.y*.10)); vec3 v=normalize(cameraPosition-vW); vec3 r=reflect(-v,n);
        float f=.22+.78*pow(1.-max(dot(n,v),0.),4.); vec3 sky=mix(uHor,uTop,clamp(r.y*1.5,0.,1.)); sky=mix(vec3(.07,.12,.045)*(1.-uNight*.85),sky,smoothstep(.22,.75,r.y+g.y*.05)*.75); if(uOn>.5){ vec2 q=vR.xy/vR.w+g*vec2(.012,.030)/(1.+far*.05); sky=mix(sky,texture2D(uRefl,clamp(q,.002,.998)).rgb,.92); } vec3 deep=mix(vec3(.105,.115,.052)*(.8+.5*vn(p*.6+t*.03)),vec3(.01,.02,.04),uNight);
        vec3 c=mix(deep,sky*.9,f); 
        gl_FragColor=vec4(c,.93); }`,
  });
}

export function makeSky() {
  const u = { ...G, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, .3, -1) }, uGlow: { value: new THREE.Color() }, uStars: { value: 0 }, uCloud: { value: new THREE.Color() } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww;}',
    fragmentShader: `varying vec3 vD; uniform vec3 uTop,uHor,uSun,uGlow,uCloud; uniform float uStars,uTime; ${NOISE}
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 mid=mix(uTop,vec3(max(uTop.b,.05))*vec3(1.05,1.15,1.25),.42); vec3 c=mix(mid,uTop,smoothstep(0.,.75,y)); c=mix(c,uHor,exp(-y*7.5)*.92); float s=max(dot(d,normalize(uSun)),0.);
        c+=uGlow*(pow(s,6.)*.35+pow(s,60.)*.5+smoothstep(.9992,.9996,s)*3.);
        if(d.y>.02){ vec2 q=d.xz/(d.y+.25)*1.5+uTime*.006; float n=fbm(q*1.1)+.42*fbm(q*3.1)-.14; float cl=smoothstep(.60,.80,n)*smoothstep(.02,.22,d.y); vec2 q2=q+normalize(uSun.xz+.001)*.22; float sh=smoothstep(.0,.35,fbm(q2*1.1)+.42*fbm(q2*3.1)-.14-n+.18); c=mix(c,mix(uCloud,uCloud*vec3(.72,.78,.88),sh)+uGlow*pow(s,4.)*.35,cl*.92*(1.-uStars*.75)); }
        if(uStars>.01&&d.y>0.){ vec2 q=d.xz/(1.+d.y)*58.; vec2 i=floor(q),f=fract(q)-.5; float r=h21(i); vec2 o=(vec2(h21(i+3.),h21(i+9.))-.5)*.7; float b=step(.80,r)*smoothstep(.13,.0,length(f-o))*(.45+.9*h21(i+5.))*(.7+.3*sin(uTime*(1.+r*4.)+r*40.));
          float mw=smoothstep(.35,.0,abs(d.x*.6+d.z*.5-.12+.12*fbm(d.xz*4.)))*fbm(d.xz*9.+d.y*5.); c+=uStars*(b*vec3(1.,.95,.85)*1.6+mw*vec3(.10,.10,.17)*.7)*smoothstep(0.,.2,d.y); }
        gl_FragColor=vec4(c,1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; m.userData.u = u; return m;
}

// Colour script for the day. Interpolated by a single "hour" value: 0 morning, 1 afternoon gold, 2 sunset, 3 night.
const KEYS = [
  { top: 0x1668c4, hor: 0xcfe6f2, sun: 0xffe2b4, si: 3.7, sky: 0xbfdcf6, gnd: 0xa08a62, hi: .98, dir: [-.62, .66, .48], glow: 0xffd9a0, stars: 0, fog: 0xc9dde2, cloud: 0xffffff, near: 46, far: 230, exp: 1 },
  { top: 0x1f6cc0, hor: 0xe6e2cc, sun: 0xffcf8a, si: 3.8, sky: 0xb7d4ee, gnd: 0xa98a5a, hi: .94, dir: [-.75, .54, .38], glow: 0xffc87c, stars: 0, fog: 0xdcd9c4, cloud: 0xfff8ea, near: 42, far: 210, exp: 1 },
  { top: 0x4a5c9e, hor: 0xffb070, sun: 0xffb070, si: 2.5, sky: 0xb3a8c8, gnd: 0x9a7058, hi: 1.05, dir: [-.90, .24, .30], glow: 0xff8a3c, stars: .15, fog: 0xe8b08a, cloud: 0xffb48a, near: 28, far: 150, exp: 1.02 },
  { top: 0x0b1438, hor: 0x2b3a70, sun: 0x9db4ea, si: 1.15, sky: 0x6479bd, gnd: 0x4a3f55, hi: .95, dir: [-.45, .72, -.35], glow: 0x5a6ea8, stars: 1, fog: 0x1c2752, cloud: 0x26315e, near: 22, far: 130, exp: 1.25 },
];
export function skyState(h) {
  const i = Math.min(2, Math.max(0, Math.floor(h))), f = Math.min(1, h - i), a = KEYS[i], b = KEYS[i + 1], o = {};
  for (const k in a) o[k] = k === 'dir' ? new THREE.Vector3(...a.dir).lerp(new THREE.Vector3(...b.dir), f).normalize() : ['top', 'hor', 'sun', 'sky', 'gnd', 'glow', 'fog', 'cloud'].includes(k) ? lin(a[k]).lerp(lin(b[k]), f) : a[k] + (b[k] - a[k]) * f;
  return o;
}

// Film finish: soft background blur, gentle bloom, warm grade.
export class Post {
  constructor(r) {
    this.r = r; this.on = true; const hf = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'); const type = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.a = new THREE.WebGLRenderTarget(4, 4, { type, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) });
    this.b = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false }); this.c = this.b.clone();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.scene.add(this.q);
    const vs = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    this.blur = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){vec3 c=min(texture2D(t,vUv).rgb,6.)*.227; c+=(min(texture2D(t,vUv+d*1.385).rgb,6.)+min(texture2D(t,vUv-d*1.385).rgb,6.))*.316; c+=(min(texture2D(t,vUv+d*3.23).rgb,6.)+min(texture2D(t,vUv-d*3.23).rgb,6.))*.0703; gl_FragColor=vec4(c,1.);}' });
    this.u = { t: { value: null }, b: { value: null }, z: { value: null }, nf: { value: new THREE.Vector2() }, foc: { value: new THREE.Vector3(5, 10, .5) }, exp: { value: 1 }, fade: { value: 0 }, night: G.uNight, warm: { value: 0 } };
    this.fin = new THREE.ShaderMaterial({
      vertexShader: vs, depthTest: false, uniforms: this.u, fragmentShader: `varying vec2 vUv; uniform sampler2D t,b,z; uniform vec2 nf; uniform vec3 foc; uniform float exp,fade,night,warm;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){ vec3 c=texture2D(t,vUv).rgb,bl=texture2D(b,vUv).rgb; float d=texture2D(z,vUv).x; float e=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); 
        float k=smoothstep(foc.x+1.,foc.x+foc.y,e)*foc.z; c=mix(c,bl,k); c+=max(bl-.80,0.)*.32; 
        c*=exp*.80; c=aces(c); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.0); c*=mix(vec3(1.02,1.,.965),vec3(.96,1.,1.05),night*.6);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=mix(c,vec3(.03,.015,.01),fade);
        gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }`,
    });
  }
  size(w, h) { this.a.setSize(w, h); const s = 3; this.b.setSize(w / s | 0, h / s | 0); this.c.setSize(w / s | 0, h / s | 0); }
  pass(mat, target) { this.q.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.a); r.render(scene, cam);
    const w = this.b.width, h = this.b.height, U = this.blur.uniforms;
    U.t.value = this.a.texture; U.d.value.set(1 / w, 0); this.pass(this.blur, this.b); U.t.value = this.b.texture; U.d.value.set(0, 1 / h); this.pass(this.blur, this.c);
    U.t.value = this.c.texture; U.d.value.set(1.9 / w, 0); this.pass(this.blur, this.b); U.t.value = this.b.texture; U.d.value.set(0, 1.9 / h); this.pass(this.blur, this.c);
    U.t.value = this.c.texture; U.d.value.set(1.1 / w, 0); this.pass(this.blur, this.b); U.t.value = this.b.texture; U.d.value.set(0, 1.1 / h); this.pass(this.blur, this.c);
    this.u.t.value = this.a.texture; this.u.b.value = this.c.texture; this.u.z.value = this.a.depthTexture; this.u.nf.value.set(cam.near, cam.far); this.pass(this.fin, null);
  }
}

// Leaf cards cast leaf-shaped shadows.
export function leafDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, TEX); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCloth,aMeta; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=vec3(aCloth,aMeta.x);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLeaf; varying vec3 vL;').replace('#include <map_fragment>', 'if(vL.z>12.5&&texture2D(uLeaf,vL.xy).a<.4)discard;'); };
  return m;
}

// The pond's mirror image: sky, trees, houses and people drawn once more from below the surface at low resolution.
export class Mirror {
  constructor(y) { this.y = y; this.cam = new THREE.PerspectiveCamera(); this.cam.layers.set(2); this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); }
  render(r, scene, cam, water, w, h) {
    const c = this.cam, U = water.material.uniforms, W = Math.max(64, w * .4 | 0), H = Math.max(64, h * .4 | 0); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), d = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), u = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld); c.position.set(p.x, 2 * this.y - p.y, p.z); d.y *= -1; c.up.set(-u.x, u.y, -u.z); c.lookAt(c.position.clone().add(d)); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    // the picture seen from below is upside down on screen, so the lookup matrix carries the mirrored camera
    U.uRM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const v = water.visible, n = r.shadowMap.needsUpdate; water.visible = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.render(scene, c); r.shadowMap.needsUpdate = n; water.visible = v; U.uRefl.value = this.rt.texture; U.uOn.value = 1;
  }
}
