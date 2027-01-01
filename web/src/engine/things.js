// What the friend brings and builds, plus snow and fireworks. All of it works in every place.
import * as THREE from 'three';
import { G } from './engine.js';
import { Builder, solidMaterial } from './solids.js';

const FACE = { car: -.5, train: -.5, plane: -.7 }, V = new THREE.Vector3();
export class Things {
  constructor(scene) { this.scene = scene; this.list = []; this.shows = []; this.mat = solidMaterial(); this.snow = 0; this.snowTo = 0; this.flakes = flakes(this.u = { uTime: G.uTime, k: { value: 0 }, uPx: { value: 600 } }); scene.add(this.flakes); }
  /** Stands a model in the nearest clear spot in front of the child. */
  add(parts, player, world, name = '') {
    const B = new Builder(); for (const p of parts) B.add(p.shape, p.x, p.y, p.z, p.w, p.h, p.d, p.color, { ry: p.turn * Math.PI / 180 }); const m = B.mesh(this.mat); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, rad = Math.min(4.5, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2), low = b.min.y < 0 ? -b.min.y : 0; let at = null;
    for (let q = 0; q < 6 && !at; q++) for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const d = rad + 1.9 + q * 1.6, x = player.pos.x + Math.sin(player.ry + o) * d, z = player.pos.z + Math.cos(player.ry + o) * d; if (Math.hypot(x, z) < 42 - rad && world.clear(x, z, rad + .1) && !this.list.some(i => Math.hypot(i.x - x, i.z - z) < i.rad + rad + .3) && !world.inBox(x, z, .2, rad)) { at = [x, z]; break; } }
    if (!at) { m.geometry.dispose(); return null; }
    m.position.set(at[0], low, at[1]); m.rotation.y = Math.atan2(player.pos.x - at[0], player.pos.z - at[1]) + (FACE[name] || 0); m.scale.setScalar(.01); this.scene.add(m); const circle = [at[0], at[1], rad * .82]; world.circles.push(circle); const it = { m, x: at[0], z: at[1], rad, circle, world, t: 0, h: b.max.y - b.min.y, name }; this.list.push(it); if (this.list.length > 10) this.remove(this.list[0]); return it;
  }
  remove(i) { this.scene.remove(i.m); i.m.geometry.dispose(); const c = i.world.circles, k = c.indexOf(i.circle); if (k >= 0) c.splice(k, 1); this.list.splice(this.list.indexOf(i), 1); }
  clear() { while (this.list.length) this.remove(this.list[0]); }
  fireworks(at, n = 12) { for (let i = 0; i < n; i++) this.shows.push({ t: -i * .55 - Math.random() * .3, x: at.x + (Math.random() - .5) * 16, z: at.z - 9 - Math.random() * 7, y: 8 + Math.random() * 5, c: [[1, .3, .25], [1, .75, .2], [.35, .9, .5], [.4, .65, 1], [1, .45, .8]][i % 5] }); }
  step(dt, fx, play, px) {
    for (const i of this.list) if (i.t < 1) { i.t = Math.min(1, i.t + dt * 2.2); const k = i.t - 1; i.m.scale.setScalar(Math.max(.01, 1 + 2.7 * k * k * k + 1.7 * k * k)); } else if (i.name === 'robot' || i.name === 'ball') i.m.position.y = Math.abs(Math.sin(G.uTime.value * 2.4 + i.x)) * .1;
    for (const s of this.shows.slice()) { const o = s.t; s.t += dt; if (s.t < 0) continue; if (s.t < .9) { fx.add(s.x, .5 + s.y * s.t / .9, s.z, { c: [1, .8, .45], s: .16, k: 4, vy: -.6, g: 1, l: .5, a: 1 }); if (o < 0) play('whoosh'); } else { for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = 5.5 + Math.random() * 1.6; fx.add(s.x, .5 + s.y, s.z, { c: s.c.map(c => c * 1.7), s: .30, k: 4, vx: Math.cos(a) * q * v, vy: u * v, vz: Math.sin(a) * q * v, g: 2.4, d: 1.5, l: 1.7, a: 1 }); } play('land'); this.shows.splice(this.shows.indexOf(s), 1); } }
    this.snow += Math.max(-dt * .3, Math.min(dt * .3, this.snowTo - this.snow)); G.uSnow.value = Math.max(this.lying || 0, this.snow); this.u.k.value = this.snow; this.u.uPx.value = px; this.flakes.visible = this.snow > .01;
  }
}
function flakes(u) {
  const n = 1500, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([Math.random() * 22, Math.random() * 11, Math.random() * 22], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'uniform float uTime,k,uPx; varying float a; void main(){vec3 p=position; float s=fract(p.x*7.3); p.y=mod(p.y-uTime*(.8+s*.7),11.); p.x+=sin(uTime*.8+s*20.)*.5; p.xz=mod(p.xz-cameraPosition.xz,22.)-11.+cameraPosition.xz; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(.035+.035*s)*uPx/max(-m.z,.4); a=k*step(s,k)*smoothstep(.4,1.5,-m.z)*.9;}', fragmentShader: 'varying float a; void main(){float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.95,.97,1.),a*smoothstep(.5,.15,d));}' })); m.frustumCulled = false; m.renderOrder = 6; return m;
}
