// Everything outside the first village is put together here from simple solids and drawn as one mesh with one material.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './engine.js';

/** What a face shows: 0 plain, 1 house windows, 2 glass tower, 3 light, 4 shop front, 5 paving, 6 road. */
export const F = { plain: 0, house: 1, glass: 2, light: 3, shop: 4, paving: 5, road: 6 };
const base = {};
const roof = () => { const g = new THREE.BufferGeometry(), a = [-.5, 0, .5], b = [.5, 0, .5], c = [.5, 0, -.5], d = [-.5, 0, -.5], e = [-.5, 1, 0], f = [.5, 1, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e, d, c, b, d, b, a].flat(), 3)); g.computeVertexNormals(); return g; };
const shapes = {
  box: () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), ball: () => new THREE.SphereGeometry(.5, 14, 10).translate(0, .5, 0), cone: () => new THREE.ConeGeometry(.5, 1, 14).translate(0, .5, 0), tube: () => new THREE.CylinderGeometry(.5, .5, 1, 14).translate(0, .5, 0),
  dome: () => new THREE.SphereGeometry(.5, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1), roof, ring: () => new THREE.TorusGeometry(.4, .1, 7, 18).scale(1, 1, 5).translate(0, .5, 0),
  plate: () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), post: () => new THREE.CylinderGeometry(.5, .5, 1, 6).translate(0, .5, 0), tyre: () => new THREE.TorusGeometry(.46, .04, 7, 26).scale(1, 1, 12.5), leaf: () => new THREE.IcosahedronGeometry(.5, 1).translate(0, .5, 0), pine: () => new THREE.ConeGeometry(.5, 1, 8).translate(0, .5, 0),
};
const shape = n => base[n] ||= (g => { if (g.index) g = g.toNonIndexed(); return { p: g.attributes.position.array, n: g.attributes.normal.array, count: g.attributes.position.count }; })(shapes[n]());

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.stack = [new THREE.Matrix4()]; this.k = 0; }
  /** Everything drawn inside `fn` is placed at x, y, z and turned by ry. */
  at(x, y, z, ry, fn) { const top = this.stack[this.stack.length - 1], m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z).premultiply(top); this.stack.push(m); fn(); this.stack.pop(); }
  /** `cell` counts windows: [across the front, up, across the side]. */
  add(name, x, y, z, w, h, d, color, { ry = 0, rx = 0, rz = 0, face = 0, cell, top } = {}) {
    const g = shape(name), M = this.m.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), W.set(w, h, d)).premultiply(this.stack[this.stack.length - 1]), N = this.nm.getNormalMatrix(M), col = C.set(color), r = col.r, gg = col.g, b = col.b, seed = this.k++ % 97 + 1; const t = top === undefined ? null : T.set(top);
    for (let i = 0; i < g.count; i++) {
      const j = i * 3, px = g.p[j], py = g.p[j + 1], pz = g.p[j + 2], nx = g.n[j], ny = g.n[j + 1], nz = g.n[j + 2]; V.set(px, py, pz).applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.set(nx, ny, nz).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z);
      const up = Math.abs(ny) > .7, wall = cell && !up; if (up && t && ny > 0) this.c.push(t.r, t.g, t.b); else this.c.push(r, gg, b); if (wall) { const side = Math.abs(nx) > .5; this.f.push((side ? (nx > 0 ? .5 - pz : pz + .5) : (nz > 0 ? px + .5 : .5 - px)) * (side ? cell[2] : cell[0]), py * cell[1], face, seed); } else this.f.push(0, 0, cell ? 0 : face, seed);
    }
    return this;
  }
  /** Rings of [half width, half depth, y] joined by sloping sides: curved roofs, stepped towers, tapered walls. */
  loft(x, y, z, rings, color, { ry = 0, cell, face = 0, lift = 0 } = {}) {
    const M = this.m.makeRotationY(ry).setPosition(x, y, z).premultiply(this.stack[this.stack.length - 1]), col = C.set(color), seed = this.k++ % 97 + 1, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), corner = (r, i) => [(i === 0 || i === 3 ? -1 : 1) * r[0], r[2] + (r === rings[0] ? lift : 0), (i < 2 ? 1 : -1) * r[1]];
    const tri = q => { a.set(...q[1]).sub(V.set(...q[0])); b.set(...q[2]).sub(V.set(...q[0])); n.crossVectors(a, b); if (n.lengthSq() < 1e-9) return; n.normalize().transformDirection(M); q.forEach(o => { V.set(...o).applyMatrix4(M); this.p.push(V.x, V.y, V.z); this.n.push(n.x, n.y, n.z); this.c.push(col.r, col.g, col.b); this.f.push(o[3] || 0, o[4] || 0, face, seed); }); };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, r0 = rings[k], r1 = rings[k + 1], u = cell ? cell[i % 2 ? 2 : 0] : 0, v0 = cell ? cell[1] * k / (rings.length - 1) : 0, v1 = cell ? cell[1] * (k + 1) / (rings.length - 1) : 0, A = [...corner(r0, i), 0, v0], B = [...corner(r0, j), u, v0], D = [...corner(r1, j), u, v1], U = [...corner(r1, i), 0, v1];
      if (lift && k === 0) { const m = [(A[0] + B[0]) / 2, r0[2], (A[2] + B[2]) / 2], q = [(D[0] + U[0]) / 2, r1[2], (D[2] + U[2]) / 2]; tri([A, m, U]); tri([m, q, U]); tri([m, B, q]); tri([B, D, q]); } else { tri([A, B, D]); tri([A, D, U]); }
    }
    const l = rings[rings.length - 1]; if (l[0] > .02 && l[1] > .02) { tri([corner(l, 0), corner(l, 1), corner(l, 2)]); tri([corner(l, 0), corner(l, 2), corner(l, 3)]); } return this;
  }
  mesh(material) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 4)); g = mergeVertices(g, 1e-4); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.layers.enable(2); return m;
  }
}
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), T = new THREE.Color();

export function solidMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, metalness: 0, envMapIntensity: .6, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF; varying vec4 vF; varying vec3 vP,vN3;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vF=aF; mat4 mm=modelMatrix;
      #ifdef USE_INSTANCING
        mm=modelMatrix*instanceMatrix;
      #endif
      vP=(mm*vec4(position,1.)).xyz; vN3=normalize(mat3(mm)*normal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vF; varying vec3 vP,vN3; uniform float uNight,uSnow,uWet,uTime; float gR=-1.,gM=0.; vec3 gE=vec3(0.);
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      float inside(vec2 f,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return q.x*q.y;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float k=floor(vF.z+.5), sd=floor(vF.w+.5); vec3 c=diffuseColor.rgb; vec2 u=vF.xy, w=fwidth(u)*.7+1e-4, f=fract(u), id=floor(u); float near=1.-smoothstep(.25,.7,max(w.x,w.y)), lit=step(.42,h2(id+sd)), warm=h2(id.yx+sd*2.);
      if(k<.5||k==1.){ c*=.93+.14*n2(vP.xz*1.7+vP.y*2.1); c*=mix(.82,1.,smoothstep(0.,.7,vP.y+.12)); }
      if(k==1.){ float fr=inside(f,vec2(.24,.24),vec2(.76,.84),w), gl=inside(f,vec2(.29,.29),vec2(.71,.79),w); gl*=1.-.9*inside(f,vec2(.485,.0),vec2(.515,1.),w); gl*=1.-.9*inside(f,vec2(0.,.55),vec2(1.,.58),w); fr*=near; gl*=near;
        c=mix(c,vec3(.86,.83,.76),fr); vec3 g=mix(vec3(.06,.09,.12),vec3(.25,.36,.45),f.y); c=mix(c,g,gl); gR=mix(.86,.22,gl); gE=gl*lit*uNight*mix(vec3(1.,.55,.2),vec3(1.,.78,.45),warm)*1.5+(1.-near)*uNight*.10*vec3(1.,.6,.3); }
      else if(k==2.){ float gl=inside(f,vec2(.05,.10),vec2(.95,.94),w); gl=mix(.82,gl,near); vec3 g=c*(.38+.13*h2(id+3.)); c=mix(c*.9+.05,g,gl); gR=mix(.5,.13,gl); gM=.55*gl; vec3 L=mix(vec3(1.,.72,.40),vec3(.55,.85,1.),step(.55,warm)); gE=gl*mix(.45,lit,near)*uNight*L*.85; }
      else if(k==3.){ gE=c*mix(.55,1.9,uNight); gR=.5; }
      else if(k==4.){ float gl=inside(f,vec2(.06,.08),vec2(.94,.70),w)*near, sg=inside(f,vec2(.03,.76),vec2(.97,.96),w)*near; float a=h2(vec2(id.x,sd)); vec3 S=.35+.4*cos(6.28*(a+vec3(0.,.33,.67))); c=mix(c,vec3(.10,.13,.16)+.10*n2(vP.xy*3.+vP.z*3.),gl); vec2 sh=f*vec2(6.,9.), si=floor(sh)+id*7.; float gd=inside(fract(sh),vec2(.14,.0),vec2(.86,.45+.4*h2(si)),fwidth(sh))*step(.12,f.y)*step(f.y,.55)*step(.22,h2(si+5.))*gl; vec3 gc=.45+.35*cos(6.28*(h2(si+2.)+vec3(0.,.33,.67))); c=mix(c,gc,gd); c=mix(c,S,sg); gR=mix(.8,.2,gl); gE=uNight*(mix(gl*vec3(1.,.68,.34)*.75,gc*.7,gd)+sg*S*1.5); }
      else if(k==5.){ vec2 p=vP.xz/1.1; p.x+=.5*mod(floor(p.y),2.); vec2 q=fract(p), v=fwidth(p)+1e-4; float j=inside(q,vec2(.03),vec2(.97),v); j=mix(.93,j,1.-smoothstep(.2,.6,max(v.x,v.y))); c*=mix(.72,.92+.16*h2(floor(p)),j)*(.92+.16*n2(vP.xz*.6)); gR=mix(.88,.22,uWet*n2(vP.xz*.5)); }
      else if(k==6.){ c*=.86+.18*n2(vP.xz*9.)*(1.-smoothstep(.05,.3,fwidth(vP.x)*9.))+.10*n2(vP.xz*.7); gR=mix(.92,.18,uWet*smoothstep(.3,.7,n2(vP.xz*.45))); }
      if(k>4.5)c*=vec3(1.09,1.0,.86); float up=smoothstep(.45,.8,normalize(vN3).y); c=mix(c,vec3(.93,.91,.90),up*uSnow*(k==6.?.55:.92)*smoothstep(.15,.45,uSnow+.35*n2(vP.xz*1.3)-.2)); gE*=1.-.8*up*uSnow*step(k,2.5);
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR<0.?roughness:gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;');
  };
  return m;
}
