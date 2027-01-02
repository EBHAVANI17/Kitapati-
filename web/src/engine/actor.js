import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { makeMaterial } from './engine.js';

const D = (a, b, k) => a + (b - a) * k, sin = Math.sin, cos = Math.cos;
const SKIN = { boy: 0xc98a5e, girl: 0xcf9366, amma: 0xc78a60, granny: 0xb97f58, gpa: 0xa96f4a }, BONES = ['hips', 'spine', 'head', 'lids', 'mouth', 'armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];

// Keep only the optional parts (turban, towel, sash end...) this outfit uses.
function dress(geo, hide) {
  if (!hide.length) return geo; const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  const M = geo.attributes.aMeta, I = geo.index.array, out = []; for (let i = 0; i < I.length; i += 3) if (!hide.includes(Math.round(1 - M.getY(I[i])))) out.push(I[i], I[i + 1], I[i + 2]);
  g.setIndex(out); g.boundingSphere = geo.boundingSphere; return g;
}

// The lighter copy of a model shares its points and only has fewer faces.
function light(mesh) { return mesh.geometry.userData.low || mesh.geometry; }

export class Actor {
  constructor(src, kind, look, opt = {}) {
    this.kind = kind; this.root = clone(src); this.root.position.set(0, 0, 0); this.obj = new THREE.Group(); this.obj.add(this.root); this.b = {}; this.kid = kind === 'boy' || kind === 'girl';
    this.root.traverse(o => { if (o.isBone) { this.b[o.name.replace(/_\d+$/, '')] = o; o.userData.p = o.position.clone(); } if (o.isSkinnedMesh) this.mesh = o; });
    this.src = this.mesh.geometry; this.srcLow = light(this.mesh); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = true; this.mesh.layers.enable(2); this.src.computeBoundingSphere(); const bs = this.src.boundingSphere.clone(); bs.radius *= 1.35; this.mesh.boundingSphere = bs;
    this.b.head.scale.setScalar(this.kid ? .84 : .90); this.b.head.position.y -= this.kid ? .018 : .012; this.skin = opt.skin || SKIN[kind]; this.setLook(look, opt.hide); this.pos = this.obj.position; this.obj.scale.setScalar(opt.scale || 1); this.scale = opt.scale || 1;
    this.P = {}; for (const k in this.b) this.P[k] = [0, 0, 0]; this.ph = Math.random() * 9; this.speed = 0; this.pose = 'idle'; this.talk = 0; this.smile = 1; this.blink = Math.random() * 3; this.ry = 0; this.hipY = 0; this.air = 0; this.look = null; this.t = Math.random() * 20; this.sw = { x: 0, vx: 0, z: 0, vz: 0, ry: 0 }; this.act = 0;
  }
  setLook(l, hide) {
    if (this.mesh.material.userData.uTint) this.mesh.material.dispose();
    this.mesh.material = makeMaterial({ tints: { 1: this.skin, 2: l.top, 3: l.bottom, 4: l.trim }, pats: l.pat }); const hd = hide || l.hide; this.hi = dress(this.src, hd); this.lo = dress(this.srcLow, hd); this.mesh.geometry = this.hi;
  }
  detail(d, k = 1) { const far = d > (this.mesh.geometry === this.lo ? 4.9 : 5.4) * k; this.mesh.geometry = far ? this.lo : this.hi; }
  face(x, z, k = 1) { const a = Math.atan2(x - this.pos.x, z - this.pos.z); let d = a - this.ry; d = Math.atan2(sin(d), cos(d)); this.ry += d * k; }
  headPos(v = new THREE.Vector3()) { return this.b.head.getWorldPosition(v).add(new THREE.Vector3(0, .04 * this.scale, 0)); }
  hand(v = new THREE.Vector3(), s = 'R') { v.set(0, -.2 * (this.kid ? 1 : 1.35), .02); return this.b['fore' + s].localToWorld(v); }
  update(dt, windy = 1) {
    this.t += dt; const t = this.t, T = {}; for (const k of BONES) T[k] = [0, 0, 0]; const v = this.speed, run = Math.min(1, v / 4.2), walk = Math.min(1, v / 1.1), long = !this.kid || this.kind === 'girl'; let hipY = 0, hipZ = 0;
    this.ph += dt * (3.6 + v * 2.25) * (walk > .05 ? 1 : 0); const s = sin(this.ph), c = cos(this.ph), A = walk * D(.36, long ? .62 : .85, run);
    // idle breathing
    const br = sin(t * 1.7) * .012; T.spine[0] += br + run * .16; T.head[0] -= br + run * .10; T.armL[2] += .07; T.armR[2] -= .07; T.foreL[0] -= .16; T.foreR[0] -= .16; T.spine[1] += sin(t * .55) * .03 * (1 - walk); T.head[1] += sin(t * .43 + 1) * .10 * (1 - walk); T.head[2] += sin(t * .37) * .035;
    // gait
    T.legL[0] = -s * A; T.legR[0] = s * A; T.shinL[0] = Math.max(0, c) * A * 1.5 * (.5 + run * .6); T.shinR[0] = Math.max(0, -c) * A * 1.5 * (.5 + run * .6);
    T.armL[0] = s * A * .85; T.armR[0] = -s * A * .85; T.foreL[0] -= run * 1.05; T.foreR[0] -= run * 1.05; T.spine[1] += -s * .09 * walk; T.hips[1] = s * .07 * walk; hipY = Math.abs(c) * .035 * walk * (this.kid ? 1 : .7) - .012 * walk;
    if (this.air) { T.legL[0] = -.75; T.legR[0] = .28; T.shinL[0] = .95; T.shinR[0] = .65; T.armL[2] = 1.15; T.armR[2] = -1.15; T.armL[0] = T.armR[0] = -.3; }
    const p = this.pose;
    if (p === 'wave') { T.armR[2] = -2.15; T.foreR[2] = -.50 + sin(t * 9) * .36; T.foreR[0] = -.18; T.head[2] = -.08; T.spine[2] = .04; }
    else if (p === 'talk') { T.armR[0] = -.62 + sin(t * 2.3) * .22; T.foreR[0] = -1.05 + sin(t * 3.1) * .32; T.foreR[1] = -.4 + sin(t * 2.1) * .3; T.armL[0] = -.42 + sin(t * 1.9 + 2) * .16; T.foreL[0] = -.95 + sin(t * 2.7 + 1) * .28; T.foreL[1] = .4; T.head[0] = sin(t * 2.9) * .045; T.head[1] = sin(t * 1.3) * .10; }
    else if (p === 'carryHead') { T.armR[2] = -2.62; T.armR[0] = -.12; T.foreR[2] = .42; T.foreR[0] = -.25; T.head = [0, 0, 0]; T.spine[2] = 0; }
    else if (p === 'carry') { T.armL[0] = T.armR[0] = -.62; T.foreL[0] = T.foreR[0] = -1.0; T.foreL[1] = .35; T.foreR[1] = -.35; }
    else if (p === 'give') { T.armL[0] = T.armR[0] = -1.05; T.foreL[0] = T.foreR[0] = -.45; T.spine[0] = .18; }
    else if (p === 'pull') { const q = this.act; T.armL[0] = -1.75 + q * .9; T.armR[0] = -1.1 - q * .7; T.foreL[0] = -.7 - q * .4; T.foreR[0] = -.8; T.spine[0] = .22 - q * .18; T.legL[0] = -.25; T.legR[0] = .2; }
    else if (p === 'cheer') { const q = Math.abs(sin(t * 6.5)); T.armL[2] = 2.5 + sin(t * 9) * .15; T.armR[2] = -2.5 - sin(t * 9) * .15; T.foreL[0] = T.foreR[0] = -.25; hipY = q * .16; T.shinL[0] = T.shinR[0] = (1 - q) * .35; T.legL[0] = T.legR[0] = -(1 - q) * .18; T.head[0] = -.12; }
    else if (p === 'sit' || p === 'sitTalk') { T.legL[0] = -1.38; T.legR[0] = -1.34; T.shinL[0] = 1.30 + (this.kid ? sin(t * 1.9) * .18 : 0); T.shinR[0] = 1.28 + (this.kid ? sin(t * 1.9 + 2) * .18 : 0); T.armL[0] = T.armR[0] = -.52; T.foreL[0] = T.foreR[0] = -.75; T.foreL[1] = .25; T.foreR[1] = -.25; T.spine[0] = .05; if (p === 'sitTalk') { T.armR[0] = -.85 + sin(t * 1.5) * .25; T.foreR[0] = -1.15 + sin(t * 2.1) * .3; T.foreR[1] = -.5 + sin(t * 1.2) * .4; T.head[0] = sin(t * 1.9) * .05; } }
    else if (p === 'floor') { const q = this.act; T.legL[0] = -1.42; T.legR[0] = -1.50; T.shinL[0] = .42; T.shinR[0] = .55; T.armL[0] = T.armR[0] = -.85 + sin(t * 9) * .05 * q; T.foreL[0] = T.foreR[0] = -.40; T.spine[0] = .10 - q * .22 + sin(t * 8) * .03 * q; T.spine[2] = sin(t * 3.1) * .07 * q; T.head[0] = -.10; }
    else if (p === 'drag') { T.armL[0] = T.armR[0] = .72; T.armL[2] = .10; T.armR[2] = -.10; T.foreL[0] = T.foreR[0] = -.28; T.spine[0] = .30 * Math.max(.4, walk); T.head[0] = -.16; }
    else if (p === 'splash') { const q = this.act, z = sin(t * 7.5) * (1 - q) * .28; T.armL[0] = D(-.55, -1.55, q) + z; T.armR[0] = D(-.55, -1.55, q) - z; T.armL[2] = .38; T.armR[2] = -.38; T.foreL[0] = T.foreR[0] = D(-.55, -.12, q); T.spine[0] = D(.26, -.10, q); T.head[0] = -.12; hipY = Math.abs(sin(t * 3.4 + this.scale * 40)) * .05; }
    else if (p === 'crouch') { T.legL[0] = -1.75; T.legR[0] = -1.05; T.shinL[0] = 2.05; T.shinR[0] = 2.1; T.spine[0] = .32; T.head[0] = -.12; T.armR[0] = -1.0; T.foreR[0] = -.35; T.armL[0] = -.7; T.foreL[0] = -.9; hipY = -.30 * (this.kid ? 1 : 1.4); }
    else if (p === 'drive') { const q = this.turn || 0; T.legL[0] = -1.30; T.legR[0] = -1.30; T.shinL[0] = T.shinR[0] = 1.15; T.armL[0] = -1.02 + q * .25; T.armR[0] = -1.02 - q * .25; T.armL[2] = .12; T.armR[2] = -.12; T.foreL[0] = T.foreR[0] = -.42; T.spine[0] = .06; T.head[1] = q * .5; T.head[0] = .02; }
    else if (p === 'pillion') { T.legL[0] = T.legR[0] = -1.15; T.legL[2] = .24; T.legR[2] = -.24; T.shinL[0] = T.shinR[0] = 1.30; T.armL[0] = T.armR[0] = -.95; T.foreL[0] = T.foreR[0] = -.35; T.foreL[1] = .2; T.foreR[1] = -.2; T.spine[0] = .04; T.head[1] = .35 * sin(t * .5); }
    else if (p === 'pedal') { const q = (this.ride || 0) * 2.2, l = sin(q), g = this.turn || 0; T.legL[0] = -.92 + l * .42; T.legR[0] = -.92 - l * .42; T.shinL[0] = 1.05 - l * .30 + cos(q) * .22; T.shinR[0] = 1.05 + l * .30 - cos(q) * .22; T.armL[0] = -.95 + g * .25; T.armR[0] = -.95 - g * .25; T.armL[2] = .14; T.armR[2] = -.14; T.foreL[0] = T.foreR[0] = -.25; T.spine[0] = .20; T.spine[2] = l * .03; T.head[0] = -.12; T.head[1] = g * .4; }
    else if (p === 'dance') { const q = sin(t * 6), e = sin(t * 3); T.armL[2] = 1.75 + q * .45; T.armR[2] = -1.75 + q * .45; T.foreL[0] = T.foreR[0] = -.9 - e * .4; T.spine[1] = e * .35; T.spine[2] = q * .09; T.head[2] = -q * .12; T.legL[0] = -.5 * Math.max(0, q); T.shinL[0] = .8 * Math.max(0, q); T.legR[0] = -.5 * Math.max(0, -q); T.shinR[0] = .8 * Math.max(0, -q); hipY = Math.abs(q) * .045; }
    else if (p === 'swing') { const q = this.act; T.armR[0] = D(.9, -1.75, q); T.armL[0] = D(.25, -1.5, q); T.armR[2] = -.35; T.foreR[0] = D(-1.1, -.12, q); T.foreL[0] = -.7; T.spine[1] = D(-.65, .75, q); T.hips[1] = D(-.25, .3, q); T.legL[0] = -.32; T.legR[0] = .3; T.shinL[0] = .2; T.shinR[0] = .25; }
    else if (p === 'count') { T.armL[0] = T.armR[0] = -1.55; T.armL[2] = -.28; T.armR[2] = .28; T.foreL[0] = T.foreR[0] = -1.85; T.head[0] = .2; }
    else if (p === 'kite') { const q = this.act; T.armL[0] = -1.9 + q * .5; T.armR[0] = -1.35 - q * .5; T.foreL[0] = -.75; T.foreR[0] = -.95; T.foreL[1] = .4; T.foreR[1] = -.4; T.head[0] = -.42; T.spine[0] = -.10; T.legR[0] = .2; T.legL[0] = -.16; }
    if (this.carryBlend) { }
    // look at someone
    if (this.look && p !== 'count' && p !== 'kite') { const h = this.look, dx = h.x - this.pos.x, dz = h.z - this.pos.z; let a = Math.atan2(dx, dz) - this.ry; a = Math.atan2(sin(a), cos(a)); if (Math.abs(a) < 1.9) T.head[1] += Math.max(-.8, Math.min(.8, a)) * .85; const hy = this.pos.y + (this.kid ? 1.15 : 1.55) * this.scale; T.head[0] += Math.max(-.4, Math.min(.35, -Math.atan2(h.y - hy, Math.hypot(dx, dz) + .1))); }
    const k = 1 - Math.exp(-dt * (p === 'swing' ? 40 : 11)); for (const n of BONES) { const q = this.P[n], w = T[n]; for (let i = 0; i < 3; i++) q[i] += (w[i] - q[i]) * k; this.b[n].rotation.set(q[0], q[1], q[2]); }
    this.hipY += (hipY - this.hipY) * Math.min(1, k * 1.6); this.b.hips.position.y = this.b.hips.userData.p.y + this.hipY; this.obj.rotation.y = this.ry;
    // eyes: relaxed upper lid, natural blinks. mouth: opens while talking
    this.blink -= dt; if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.4; const bl = this.blink < .16 ? sin(this.blink / .16 * Math.PI) : 0, rest = this.kind === 'granny' || this.kind === 'gpa' ? .11 : .13;
    this.b.lids.rotation.x = p === 'count' ? LID : rest + (LID - rest) * bl; const m = this.talk > 0 ? .55 + .65 * Math.abs(sin(t * 11.3) * sin(t * 4.7 + 1)) : this.smile; this.talk = Math.max(0, this.talk - dt); this.b.mouth.scale.y += (m - this.b.mouth.scale.y) * Math.min(1, dt * 18); this.b.mouth.scale.x = 1 + (1 - this.b.mouth.scale.y) * .12;
    // plaits follow with a loose spring
    if (this.b.plaitL1) { const w = this.sw, dry = Math.atan2(sin(this.ry - w.ry), cos(this.ry - w.ry)) / Math.max(dt, .008); w.ry = this.ry; const tx = run * .75 + Math.abs(c) * .22 * walk + sin(t * 1.4) * .03 * windy, tz = Math.max(-.6, Math.min(.6, -dry * .05)) + s * .16 * walk + sin(t * 1.1) * .03 * windy, h = Math.min(dt, .033); w.vx += ((tx - w.x) * 60 - w.vx * 6) * h; w.vz += ((tz - w.z) * 60 - w.vz * 6) * h; w.x += w.vx * h; w.z += w.vz * h; const hd = this.P.head[0] + this.P.spine[0]; for (const q of 'LR') { this.b['plait' + q + '1'].rotation.set(w.x * .7 - hd * .8, 0, w.z * .8); this.b['plait' + q + '2'].rotation.set(w.x * .7 + w.vx * .02, 0, w.z * .9 + w.vz * .02); } }
  }
}
const LID = 1.05;

export class Beast {   // cow, bullocks and dog
  constructor(src, kind, opt = {}) {
    this.kind = kind; this.root = clone(src); this.root.position.set(0, 0, 0); this.obj = new THREE.Group(); this.obj.add(this.root); this.b = {}; this.root.traverse(o => { if (o.isBone) { this.b[o.name.replace(/_\d+$/, '')] = o; o.userData.p = o.position.clone(); } if (o.isSkinnedMesh) this.mesh = o; });
    this.mesh.material = makeMaterial({ tints: { 0: opt.tint || 0xffffff } }); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.layers.enable(2); this.mesh.geometry.computeBoundingSphere(); const bs = this.mesh.geometry.boundingSphere.clone(); bs.radius *= 1.3; this.mesh.boundingSphere = bs;
    this.pos = this.obj.position; this.ry = 0; this.speed = 0; this.t = Math.random() * 9; this.ph = 0; this.eat = 0; this.happy = 0; this.sit = 0; this.obj.scale.setScalar(opt.scale || 1); this.hd = 0;
  }
  update(dt) {
    this.t += dt; const t = this.t, b = this.b, v = this.speed; this.ph += dt * (this.kind === 'dog' ? 5 + v * 3.2 : 2 + v * 3) * (v > .05 ? 1 : 0); const w = Math.min(1, v / 1.2) * .6;
    const L = [b.l0, b.l1, b.l2, b.l3]; if (L[0]) L.forEach((l, i) => { l.rotation.x = sin(this.ph + [0, Math.PI, Math.PI, 0][i]) * w; });
    const e = this.eat > 0 ? .62 + sin(t * 7) * .06 : Math.max(0, sin(t * .23 + 1) - .82) * 2.2; this.hd += (e - this.hd) * Math.min(1, dt * 3); if (b.head) { b.head.rotation.x = this.hd * (this.kind === 'cow' ? 1 : .5) + sin(t * 1.1) * .02; b.head.rotation.y = sin(t * .5) * .16 * (1 - Math.min(1, this.hd * 2)); b.head.rotation.z = this.eat > 0 ? sin(t * 7) * .05 : 0; }
    if (b.tail) { if (this.kind === 'dog') { b.tail.rotation.z = sin(t * (this.happy > 0 ? 22 : 11)) * .5; } else { b.tail.rotation.z = sin(t * 1.6) * .22 + Math.max(0, sin(t * .7)) * sin(t * 5) * .3; b.tail.rotation.x = .08; } }
    this.eat = Math.max(0, this.eat - dt); this.happy = Math.max(0, this.happy - dt); const hop = this.kind === 'dog' && this.happy > 0 ? Math.abs(sin(t * 9)) * .10 : 0; this.root.position.y = hop + (this.kind === 'dog' ? Math.abs(sin(this.ph)) * .025 * Math.min(1, v) : 0); this.obj.rotation.y = this.ry;
  }
  face(x, z, k = 1) { let d = Math.atan2(x - this.pos.x, z - this.pos.z) - this.ry; d = Math.atan2(sin(d), cos(d)); this.ry += d * k; }
}
