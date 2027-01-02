// A cycle that the child pedals, and a motorbike, a car and an auto-rickshaw where a grown-up drives and the child shows the way.
import * as THREE from 'three';
import { S, env, wait, walkTo, store } from './game.js';
import { t } from './i18n.js';
import { horn, motor, play } from './audio.js';
import { axis, input, setAct, toast } from './ui.js';
import { Builder, solidMaterial } from './solids.js';
import { rng } from './place.js';
import { setUI, ui } from '../store';
const V3 = THREE.Vector3, v = new V3(), probe = new V3(), BLACK = 0x22252b, STEEL = 0xc8d0d4, LIGHT = 3; let mat;
const made = {}, build = (key, draw) => { const m = (made[key] ||= (() => { const B = new Builder(); draw(B); return B.mesh(mat ||= solidMaterial()); })()); const c = m.clone(); c.castShadow = c.receiveShadow = true; c.layers.enable(2); return c; };
/** A bar from one point to another, in the plane that runs along the vehicle. */
const bar = (B, x, [y0, z0], [y1, z1], w, c) => B.add('post', x, y0, z0, w, Math.hypot(y1 - y0, z1 - z0), w, c, { rx: Math.atan2(z1 - z0, y1 - y0) });
const wheel = (r, w, rim, spokes, hub) => build(`wheel${r}${w}${rim}${spokes}`, B => { B.add('tyre', 0, 0, 0, r * 2, r * 2, w, BLACK, { ry: Math.PI / 2 }); B.add('tyre', 0, 0, 0, r * 1.78, r * 1.78, w * .7, rim, { ry: Math.PI / 2 }); const disc = (d, q, c) => B.add('tube', -q / 2, 0, 0, d, q, d, c, { rz: -Math.PI / 2 }); if (hub) { disc(r * 1.98, w, BLACK); disc(r * 1.2, w * 1.06, rim); disc(r * .5, w * 1.14, 0xd8a24a); for (let i = 0; i < spokes; i++) B.add('box', 0, 0, 0, w * 1.1, r * .55, r * .09, BLACK, { rx: i / spokes * Math.PI * 2 }); } else { for (let i = 0; i < spokes; i++) B.add('box', 0, 0, 0, .012, r * .88, .012, STEEL, { rx: i / spokes * Math.PI * 2 }); disc(r * .3, w * 1.2, rim); } });

const CYCLE = 0x1f6f8b, BIKE = 0x1d2024, MAROON = 0x7c1f2b, GOLD = 0xe2b04a, CAR = 0xf3ead2, YELLOW = 0xf2b92c, GREEN = 0x1f7a4d;
/** Sizes in metres; seats are [x, hip height, z]. The first seat is the one behind the handlebar or the wheel. */
const KIND = {
  cycle: {
    hx: .3, hz: .85, h: .9, rad: 1.5, top: 1.35, speed: 5.6, pull: 2.6, turn: 2.6, far: 4.7, lean: .2, own: true, helmet: true, tip: 'tip_helmet', seats: [[0, .8, -.13], [0, .74, -.54]], poses: ['pedal', 'pillion'], wheels: [[0, .33, -.52], [0, .33, .55]], r: .33, front: [.33, .55], tyre: () => wheel(.33, .05, STEEL, 12),
    body: B => { const P = [.36, -.02], T = [.72, -.2], H = [.8, .38], R = [.33, -.52]; for (const [a, b, w] of [[P, T, .045], [T, H, .045], [P, [.66, .42], .05], [P, R, .03], [T, R, .03]]) bar(B, 0, a, b, w, CYCLE); B.add('ball', 0, .72, -.16, .17, .09, .27, 0x3b2415); B.add('tube', -.03, .36, -.02, .2, .06, .2, STEEL, { rz: -Math.PI / 2 }); B.add('box', 0, .66, -.56, .16, .025, .38, STEEL); for (const x of [-.07, .07]) bar(B, x, R, [.66, -.6], .018, STEEL); arch(B, .33, -.52, .37, .07, CYCLE, -1.9, .4); B.add('ball', 0, .56, -.78, .07, .07, .05, 0xd6402f, { face: LIGHT }); },
    steer: B => { arch(B, 0, 0, .37, .07, CYCLE, -1.1, .7); bar(B, .05, [0, 0], [.5, -.16], .03, STEEL); bar(B, -.05, [0, 0], [.5, -.16], .03, STEEL); bar(B, 0, [.44, -.14], [.68, -.2], .04, STEEL); B.add('tube', -.2, .67, -.2, .03, .4, .03, STEEL, { rz: -Math.PI / 2 }); for (const x of [-.2, .2]) { bar(B, x, [.685, -.2], [.66, -.42], .03, STEEL); B.add('box', x, .645, -.43, .045, .04, .13, BLACK); } B.add('ball', .1, .66, -.2, .07, .06, .07, GOLD); B.add('box', 0, .33, .13, .34, .03, .24, 0xb98a4e); for (const [x, z, w, d] of [[0, .01, .34, .02], [0, .25, .34, .02], [-.17, .13, .02, .24], [.17, .13, .02, .24]]) B.add('box', x, .35, z, w, .19, d, 0xc99c5c); for (const [x, c] of [[-.08, 0xf7a81b], [.03, 0xe0457f], [.1, 0xfffdf4]]) B.add('leaf', x, .48, .13, .13, .12, .13, c); },
  },
  motorbike: {
    hx: .42, hz: 1.1, h: 1.1, rad: 1.7, top: 1.9, speed: 9.5, pull: 3.2, turn: 1.9, far: 5.6, lean: .3, helmet: true, tip: 'tip_helmet', horn: true, seats: [[0, .9, -.52], [0, .84, -.06]], poses: ['pillion', 'drive'], driver: 1, wheels: [[0, .36, -.72], [0, .36, .78]], r: .36, front: [.36, .78], tyre: () => wheel(.36, .12, STEEL, 14),
    body: B => {
      bar(B, 0, [.4, -.1], [.92, .5], .07, BIKE); bar(B, 0, [.3, .25], [.9, .52], .06, BIKE); B.add('box', 0, .24, .08, .24, .2, .5, 0x8f979c); B.add('tube', 0, .42, .14, .2, .3, .2, 0x9aa3a8, { rx: .12 }); for (let i = 0; i < 5; i++) B.add('tube', 0, .46 + i * .05, .145 + i * .006, .29, .016, .29, STEEL, { rx: .12 }); B.add('tube', -.15, .33, -.02, .2, .06, .2, STEEL, { rz: -Math.PI / 2 }); B.add('tube', .09, .33, -.02, .24, .06, .24, STEEL, { rz: -Math.PI / 2 });
      B.add('ball', 0, .76, .22, .32, .28, .62, MAROON); for (const x of [-.15, .15]) { B.add('ball', x, .82, .24, .05, .14, .36, GOLD); B.add('box', x * 1.15, .5, -.3, .1, .2, .3, MAROON); B.add('box', x * 1.5, .56, -.3, .012, .05, .2, GOLD); } B.add('ball', 0, .7, -.12, .32, .13, .48, 0x2a1c14); B.add('ball', 0, .76, -.5, .3, .13, .5, 0x2a1c14); B.add('ball', 0, .97, .3, .08, .04, .08, STEEL);
      B.add('tube', -.19, .3, .1, .075, 1.1, .075, STEEL, { rx: -Math.PI / 2 }); bar(B, -.14, [.5, .28], [.32, .1], .06, STEEL); B.add('tube', .2, .3, -.02, .06, .8, .06, STEEL, { rx: -Math.PI / 2 }); for (const x of [-.13, .13]) bar(B, x, [.36, -.72], [.74, -.56], .05, STEEL); arch(B, .36, -.72, .46, .2, MAROON, -2.1, .5); B.add('box', 0, .66, -1.14, .2, .13, .02, 0xfaf3e2, { rx: -.2 }); B.add('ball', 0, .76, -1.1, .12, .1, .08, 0xd6402f, { face: LIGHT });
      for (const x of [-.3, .3]) { B.add('box', x, .28, .16, .2, .035, .08, BLACK); B.add('box', x, .36, -.4, .18, .035, .08, BLACK); }
    },
    steer: B => { for (const x of [-.1, .1]) { bar(B, x, [0, 0], [.66, -.28], .055, STEEL); } arch(B, 0, 0, .44, .18, MAROON, -1.1, 1.3); B.add('ball', 0, .5, -.1, .24, .24, .22, BIKE); B.add('ball', 0, .53, .0, .19, .18, .06, 0xfff2c0, { face: LIGHT }); B.add('tube', -.36, .72, -.32, .035, .72, .035, STEEL, { rz: -Math.PI / 2 }); for (const x of [-.36, .36]) { B.add('box', x, .705, -.36, .05, .05, .14, BLACK); bar(B, x * .8, [.74, -.32], [.92, -.34], .014, STEEL); B.add('ball', x * .86, .9, -.34, .13, .09, .03, STEEL); } B.add('box', 0, .74, -.3, .16, .05, .1, BIKE); },
  },
  car: {
    hx: .84, hz: 1.78, h: 1.5, rad: 2.5, top: 1.95, speed: 10.5, pull: 3.4, turn: 1.55, far: 6.6, tip: 'tip_belt', horn: true, seats: [[.36, .52, .12], [-.36, .5, .12], [.36, .54, -.72], [-.36, .54, -.72]], poses: ['sit', 'drive', 'sit', 'sit'], driver: 1, wheels: [[-.72, .31, -1.12], [.72, .31, -1.12], [-.72, .31, 1.14], [.72, .31, 1.14]], r: .31, two: true, tyre: () => wheel(.31, .18, STEEL, 6, true),
    body: B => {
      const c = CAR; B.add('box', 0, .2, 0, 1.44, .08, 3.2, 0x4a4038); for (const x of [-.74, .74]) { B.add('box', x, .24, .02, .08, .62, 1.62, c); B.add('box', x * 1.06, .58, 0, .03, .035, 2.9, STEEL); B.add('box', x * 1.07, .72, .28, .025, .03, .14, STEEL); arch(B, .31, 1.14, .46, .3, c, -1.5, 1.5, x * .98); arch(B, .31, -1.12, .46, .3, c, -1.5, 1.5, x * .98); }
      B.add('box', 0, .36, 1.28, 1.16, .44, .9, c); B.add('dome', 0, .76, 1.22, 1.2, .16, 1.12, c); B.add('box', 0, .34, 1.66, 1.3, .3, .1, c); for (let i = 0; i < 4; i++) B.add('box', 0, .4 + i * .06, 1.725, .62, .025, .03, STEEL); B.add('box', 0, .36, -1.24, 1.3, .44, .8, c); B.add('dome', 0, .77, -1.16, 1.34, .14, 1.06, c); B.add('box', 0, .24, 1.77, 1.5, .1, .07, STEEL); B.add('box', 0, .26, -1.7, 1.5, .1, .07, STEEL); B.add('box', 0, .42, -1.655, .42, .12, .02, 0xfaf3e2);
      for (const x of [-.5, .5]) { B.add('ball', x, .46, 1.68, .24, .24, .14, STEEL); B.add('ball', x, .485, 1.72, .19, .19, .12, 0xfff2c0, { face: LIGHT }); B.add('ball', x * 1.1, .48, -1.66, .12, .2, .08, 0xd6402f, { face: LIGHT }); B.add('ball', x * .7, .32, 1.76, .1, .08, .06, 0xf7a81b, { face: LIGHT }); }
      for (const x of [-.68, .68]) { bar(B, x, [.82, .82], [1.42, .42], .06, c); bar(B, x, [.82, -.2], [1.42, -.2], .05, c); bar(B, x, [.82, -1.1], [1.42, -.78], .07, c); } B.add('dome', 0, 1.4, -.18, 1.46, .16, 1.42, c); B.add('box', 0, 1.385, -.18, 1.4, .04, 1.26, c); B.add('box', 0, .78, .84, 1.36, .06, .1, c);
      for (const x of [-.36, .36]) { B.add('box', x, .28, .1, .52, .17, .5, 0x9a3b2c); B.add('box', x, .4, -.2, .52, .48, .11, 0x9a3b2c, { rx: -.14 }); } B.add('box', 0, .28, -.74, 1.3, .18, .46, 0x9a3b2c); B.add('box', 0, .4, -1.02, 1.3, .5, .11, 0x9a3b2c, { rx: -.14 }); B.add('box', 0, .62, .66, 1.34, .2, .16, 0x5a3a24); B.add('tyre', -.36, .8, .46, .36, .36, .04, BLACK, { rx: -.5 }); B.add('box', -.36, .79, .46, .32, .02, .02, BLACK); B.add('ball', .83, .84, .62, .05, .12, .16, STEEL); B.add('ball', -.83, .84, .62, .05, .12, .16, STEEL);
    },
  },
  auto: {
    hx: .68, hz: 1.32, h: 1.7, rad: 2.1, top: 2.15, speed: 7.6, pull: 2.8, turn: 2.1, far: 5.9, tip: 'tip_hold', horn: true, seats: [[.3, .68, -.66], [0, .62, .22], [-.3, .68, -.66]], poses: ['sit', 'drive', 'sit'], driver: 1, wheels: [[-.54, .24, -.84], [.54, .24, -.84], [0, .24, 1.02]], r: .24, front: [.24, 1.02], tyre: () => wheel(.24, .1, STEEL, 6, true),
    body: B => {
      B.add('box', 0, .2, -.1, 1.14, .07, 2.1, 0x33373c); B.add('box', 0, .26, -.98, 1.24, .5, .5, GREEN); for (const x of [-.6, .6]) { B.add('box', x, .26, -.62, .06, .5, .78, GREEN); arch(B, .24, -.84, .33, .2, GREEN, -1.4, 1.4, x); B.add('box', x * 1.05, .7, -.62, .03, .05, .8, YELLOW); }
      B.loft(0, .24, .86, [[.58, .22, 0], [.56, .25, .34], [.5, .1, .68]], GREEN); B.add('dome', 0, .22, 1.0, .44, .3, .5, GREEN); B.add('box', 0, .88, .9, 1.04, .05, .06, YELLOW); for (const x of [-.5, .5]) { bar(B, x, [.9, .9], [1.56, .68], .045, BLACK); bar(B, x, [.72, -.3], [1.56, -.3], .035, BLACK); } B.add('box', 0, 1.54, .69, 1.04, .05, .05, BLACK);
      B.add('dome', 0, 1.54, -.28, 1.3, .17, 2.08, YELLOW); B.add('box', 0, 1.53, -.28, 1.16, .03, 1.9, YELLOW); B.add('box', 0, .76, -1.17, 1.16, .8, .05, YELLOW); B.add('box', 0, 1.1, -1.2, .5, .22, .02, 0x3b4a52); for (const x of [-.59, .59]) B.add('box', x, .78, -1.02, .04, .78, .32, YELLOW);
      B.add('box', 0, .28, -.66, 1.1, .28, .46, 0x8a3b2c); B.add('box', 0, .56, -.91, 1.1, .46, .09, 0x8a3b2c, { rx: -.12 }); B.add('box', 0, .28, .2, .5, .24, .36, 0x2a1c14); B.add('box', 0, .5, .03, .46, .26, .06, 0x2a1c14); B.add('ball', 0, .52, 1.08, .2, .2, .12, 0xfff2c0, { face: LIGHT }); for (const x of [-.4, .4]) { B.add('ball', x, .6, 1.03, .1, .1, .07, 0xf7a81b, { face: LIGHT }); B.add('ball', x * 1.3, .46, -1.24, .1, .14, .05, 0xd6402f, { face: LIGHT }); bar(B, x * 1.3, [.95, .86], [1.1, .9], .02, BLACK); B.add('ball', x * 1.45, 1.06, .9, .14, .12, .04, STEEL); } B.add('box', 0, .34, -1.24, .4, .11, .02, 0xfaf3e2);
      ['ball', 'ball', 'ball', 'ball', 'ball', 'ball', 'ball'].forEach((n, i) => B.add(n, -.42 + i * .14, 1.42 - Math.sin(i / 6 * Math.PI) * .07, .74, .07, .07, .05, i % 2 ? 0xfffdf4 : 0xf7a81b));
    },
    steer: B => { bar(B, 0, [.1, -.1], [.68, -.36], .05, BLACK); B.add('tube', -.3, .7, -.4, .04, .6, .04, STEEL, { rz: -Math.PI / 2 }); for (const x of [-.29, .29]) B.add('box', x, .69, -.42, .1, .06, .06, BLACK); },
  },
};
/** A mudguard: a row of plates round a wheel, from angle a to b (0 is straight up, more is forward). */
function arch(B, y, z, r, w, c, a, b, x = 0) { const n = 7, s = (b - a) / n; for (let i = 0; i < n; i++) { const q = a + s * (i + .5); B.add('box', x, y + Math.cos(q) * r, z + Math.sin(q) * r, w, .025, r * s * 1.12, c, { rx: q }); } }
export const RIDES = Object.keys(KIND);

const helmet = () => build('helmet', B => { B.add('dome', 0, -.05, 0, .41, .26, .43, 0xd6402f); B.add('tube', 0, -.06, 0, .416, .035, .436, 0xfaf3e2); B.add('box', 0, -.03, .21, .24, .025, .1, 0xfaf3e2, { rx: .2 }); for (let i = 0; i < 9; i++) { const a = (i - 4) * .36; B.add('box', 0, -.055 + Math.cos(a) * .26, Math.sin(a) * .215, .055, .014, .095, 0xfaf3e2, { rx: a * .95 }); } });
function protect(a, on) { if (on && !a.helmet) { const m = a.helmet = helmet(); m.position.set(0, .06, -.01); m.rotation.x = -.1; if (!a.kid) m.scale.setScalar(1.06); a.b.head.add(m); } else if (!on && a.helmet) { a.helmet.removeFromParent(); a.helmet = null; } if (a.hat) a.hat.visible = !on; }
/** Hips go to the seat; the whole body hangs on them. */
function seat(a, [x, y, z], pose) { a.obj.updateMatrixWorld(true); const hip = a.hip ??= a.b.hips.getWorldPosition(v).y - a.pos.y - a.root.position.y * a.scale; a.root.position.set(x / a.scale, (y - hip) / a.scale, z / a.scale); a.pose = pose; a.speed = 0; a.air = 0; a.look = null; a.seated = true; }
function stand(a) { a.root.position.set(0, 0, 0); a.obj.rotation.z = 0; a.pose = 'idle'; a.seated = false; protect(a, false); }

/** Parks one of each where there is room, away from people, games and the traffic. */
export function parkRides(seed = 7) {
  const { world, addActor } = env(), r = rng(seed), busy = [...S.place ? S.place.spots : [], ...S.actors.map(a => ({ x: a.pos.x, z: a.pos.z, rad: 0 })), ...(world.walks || []).flatMap(w => w.line.map(([x, z]) => ({ x, z, rad: -.6 }))), ...(S.place ? [] : YARD)], start = S.place ? [0, 9] : [0, 1.5]; S.rides = [];
  const road = (x, z, q) => S.place?.kind === 'town' ? Math.abs(z - 13) < 2.9 + q : S.place?.kind === 'city' && Math.abs(Math.abs(x) - 5.9) < .5 + q * .5;
  for (const kind of RIDES) {
    const K = KIND[kind], q = K.hz + .25; let at = null; for (let i = 0; i < 500 && !at; i++) { const d = 3.5 + i * .05, a = r() * 6.283, x = start[0] + Math.sin(a) * d, z = start[1] + Math.cos(a) * d; if (Math.hypot(x, z) < 36 && roomy(world, x, z, q) && !road(x, z, q) && !busy.some(b => Math.hypot(b.x - x, b.z - z) < b.rad + K.rad + 1.2)) at = [x, z]; }
    if (!at) continue; busy.push({ x: at[0], z: at[1], rad: K.rad });
    const g = new THREE.Group(), body = new THREE.Group(), front = new THREE.Group(), R = { kind, K, g, front, wheels: [], rad: K.rad, top: K.top, act: 'a_' + kind, task: 't_' + kind, v: 0, turn: 0, box: null, ph: 0 }; g.add(body); body.add(build(kind, K.body));
    if (K.steer) { front.position.set(0, K.front[0], K.front[1]); front.add(build(kind + 'front', K.steer)); body.add(front); }
    K.wheels.forEach(([x, y, z]) => { const w = K.tyre(), turns = z > 0; if (turns && K.steer) front.add(w); else { const h = new THREE.Group(); h.position.set(x, y, z); h.add(w); body.add(h); if (turns) (R.hubs ||= []).push(h); } R.wheels.push(w); });
    world.group.add(g); R.run = () => getOn(R); if (!K.own) { const a = R.driver = addActor('gpa', { ...S.region.gpa, top: kind === 'auto' ? 0xb08a4e : kind === 'car' ? 0xf4f0e6 : 0x3f6f8c }, at[0], at[1], 0); seat(a, K.seats[K.driver], K.poses[K.driver]); if (K.helmet) protect(a, true); }
    place(R, at[0], at[1], open(world, at[0], at[1])); S.rides.push(R);
  }
}
const YARD = [[0, -2.2, 2.5], [14, 17, 6.8], [-.4, 6.2, 2], [0, 22, 4], [10.5, 0, 2], [-8.5, -5.5, 2], [-7, 10.5, 2], [1.7, -4.4, 1.5]].map(([x, z, rad]) => ({ x, z, rad }));
function roomy(world, x, z, q) { for (let i = 0; i < 9; i++) { const d = i ? q : 0, X = x + Math.sin(i * .785) * d, Z = z + Math.cos(i * .785) * d; if (!world.clear(X, Z, .45) || world.inBox(X, Z, .2, .45)) return false; probe.set(X, 0, Z); world.collide(probe, .3); if (Math.hypot(probe.x - X, probe.z - Z) > .01) return false; } return true; }
/** The way with the most free road ahead. */
function open(world, x, z) { let best = 0, far = -1; for (let i = 0; i < 16; i++) { const a = i * .3927; let d = 1; while (d < 16 && !world.inBox(x + Math.sin(a) * d, z + Math.cos(a) * d, .3, .8) && world.clear(x + Math.sin(a) * d, z + Math.cos(a) * d, .8)) d += .5; if (d > far + .6) { far = d; best = a; } } return best; }
function place(R, x, z, ry) { const { world } = env(), K = R.K; R.x = x; R.z = z; R.ry = ry; R.v = 0; R.g.position.set(x, 0, z); R.g.rotation.set(0, ry, 0); if (R.driver) { R.driver.pos.set(x, 0, z); R.driver.ry = ry; R.driver.obj.rotation.z = 0; } solid(world, R, true); R.box.hx = K.hx; }
function solid(world, R, on) { if (R.box) { const i = world.boxes.indexOf(R.box); if (i >= 0) world.boxes.splice(i, 1); R.box = null; } if (on) { R.box = { x: R.x, z: R.z, ry: R.ry, hx: R.K.hx, hz: R.K.hz, h: R.K.h }; world.boxes.push(R.box); } }

/** What the round button offers: getting on, or getting off while riding. Not in the live village, where other children could not see the ride. */
export function rideNear() {
  if (S.ride) return { act: 'a_getoff', task: 't_steer', run: getOff }; if (!S.rides?.length || ui().children > 0) return null; const P = S.player.pos;
  return S.rides.find(R => Math.hypot(R.x - P.x, R.z - P.z) < R.rad) ?? null;
}
async function getOn(R) {
  const { world } = env(), P = S.player, K = R.K; S.busy = true; setAct(null); const here = world, side = Math.cos(R.ry) * (P.pos.x - R.x) - Math.sin(R.ry) * (P.pos.z - R.z) < 0 ? -1 : 1, d = K.hx + .45; await walkTo(P, R.x + Math.cos(R.ry) * side * d, R.z - Math.sin(R.ry) * side * d, .45); if (env().world !== here) return;
  if (K.helmet) protect(P, true); toast(t(K.tip), 1900); play('click'); await wait(.35); if (env().world !== here) return; solid(world, R, false); S.moves = null;
  const free = K.seats.map((s, i) => i).filter(i => i && i !== K.driver), mates = S.follow.filter(f => f.kid && f.following).slice(0, free.length); R.mates = mates; R.left = S.follow.filter(f => f.following && !mates.includes(f)); if (!K.own) { for (const f of R.left) { f.following = false; f.speed = 0; } S.dogStay = true; }
  mates.forEach((f, i) => { f.following = false; seat(f, K.seats[free[i]], K.poses[free[i]]); if (K.helmet) protect(f, true); }); P.pos.set(R.x, 0, R.z); P.ry = R.ry; S.vy = 0; seat(P, K.seats[0], K.poses[0]); R.v = 0; R.turn = 0; R.ph = 0; S.ride = R; S.yaw = R.ry + Math.PI; S.pitch = .24; play(K.own ? 'bell' : 'pop'); motor(R.kind, 0); setUI({ riding: R.kind }); S.trail = null; input.act = input.jump = false; S.busy = false;
  const first = store.get('rode') || []; if (!first.includes(R.kind)) store.set('rode', [...first, R.kind]);
}
export async function getOff() {
  const R = S.ride; if (!R) return; const { world } = env(), P = S.player; S.ride = null; motor(null); setUI({ riding: null }); stand(P); R.mates.forEach(stand); R.g.rotation.z = 0; place(R, P.pos.x, P.pos.z, P.ry); S.dogStay = false;
  const c = Math.cos(R.ry), s = Math.sin(R.ry), out = [[1, 0], [-1, 0], [0, -1], [0, 1]].map(([a, b]) => [R.x + c * a * (R.K.hx + .5) + s * b * (R.K.hz + .5), R.z - s * a * (R.K.hx + .5) + c * b * (R.K.hz + .5)]), at = out.find(([x, z]) => { probe.set(x, 0, z); world.collide(probe, .26); return Math.hypot(probe.x - x, probe.z - z) < .05; }) ?? out[0];
  P.pos.set(at[0], 0, at[1]); P.ry = R.ry; P.speed = 0; S.trail = null; [...R.mates, ...R.left].forEach((f, i) => { f.following = true; if (Math.hypot(f.pos.x - at[0], f.pos.z - at[1]) > 5 || R.mates.includes(f)) { f.pos.set(at[0] - s * (.7 + i * .5) + c * (i % 2 ? .4 : -.4), 0, at[1] - c * (.7 + i * .5) - s * (i % 2 ? .4 : -.4)); world.collide(f.pos, .25); } });
  if (Math.hypot(S.dog.pos.x - at[0], S.dog.pos.z - at[1]) > 5) { S.dog.pos.set(at[0] + .8, 0, at[1] + .6); world.collide(S.dog.pos, .25); } play('land'); await wait(.25);
}
/** Forgets the ride when the world around it is taken down. */
export function dropRide() { if (S.ride) { motor(null); S.ride = null; S.dogStay = false; for (const a of S.actors) if (a.seated) stand(a); setUI({ riding: null }); } S.rides = []; }

/** Brings the vehicle that the child asked for to the nearest free place. */
export function bringRide(kind) {
  const R = S.rides?.find(r => r.kind === kind); if (!R || ui().children > 0) return false; if (S.ride === R) return true; const { world, fx } = env(), P = S.player; solid(world, R, false);
  for (let q = 0; q < 8; q++) for (const o of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const d = R.K.hz + 1.6 + q * 1.5, x = P.pos.x + Math.sin(P.ry + o) * d, z = P.pos.z + Math.cos(P.ry + o) * d; if (Math.hypot(x, z) < 38 && roomy(world, x, z, R.K.hz + .1)) { place(R, x, z, open(world, x, z)); play('pop'); horn(kind); fx.confetti(v.set(x, 1, z).clone(), 40); return true; } }
  solid(world, R, true); return false;
}

/** Moves the vehicle and everybody in it. The stick points where to go; people and animals always have the right of way. */
export function stepRide(dt, free) {
  const R = S.ride, K = R.K, P = S.player, { world, fx } = env(), [ix, iy] = free ? axis() : [0, 0], m = Math.hypot(ix, iy); let want = 0, steer = 0;
  if (m > .08) { const a = Math.atan2(ix * Math.cos(S.yaw) + iy * Math.sin(S.yaw), -ix * Math.sin(S.yaw) + iy * Math.cos(S.yaw)) - P.ry, d = Math.atan2(Math.sin(a), Math.cos(a)); steer = Math.max(-1, Math.min(1, d * 1.7)); want = K.speed * Math.min(1, m * 1.1) * (1 - .55 * Math.min(1, Math.abs(d) / 1.6)); }
  const sx = Math.sin(P.ry), cz = Math.cos(P.ry), all = [...S.actors.filter(a => !a.seated), S.dog]; let wait4 = false;
  for (const a of all) { const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, on = dx * sx + dz * cz - K.hz, off = Math.abs(dx * cz - dz * sx); if (on > -.3 && on < 1 + R.v * .55 && off < K.hx + .5) { want = Math.min(want, on < .9 ? 0 : 1.4); wait4 = true; } }
  if (wait4 && m > .3 && (R.beep = (R.beep || 0) - dt) < 0) { R.beep = 2.4; horn(R.kind); } if (input.jump) { horn(R.kind); R.beep = 1; }
  const k = want < R.v ? (wait4 ? 9 : 5) : K.pull; R.v += Math.max(-k * dt, Math.min(k * dt, want - R.v)); const w = steer * K.turn * (.3 + .7 * Math.min(1, R.v / 2.5)) * (m > .08 ? 1 : 0); R.turn += (w - R.turn) * Math.min(1, dt * 6); P.ry += R.turn * dt; P.pos.x += Math.sin(P.ry) * R.v * dt; P.pos.z += Math.cos(P.ry) * R.v * dt;
  // The nose and the tail must both stay clear of walls, trees and people.
  const c0 = R.v; let hit = 0; for (const o of [K.hz - K.hx, 0, K.hx - K.hz]) { const x = P.pos.x + Math.sin(P.ry) * o, z = P.pos.z + Math.cos(P.ry) * o; probe.set(x, 0, z); world.collide(probe, K.hx + .05); for (const a of all) { const dx = probe.x - a.pos.x, dz = probe.z - a.pos.z, d = Math.hypot(dx, dz), r = K.hx + .32; if (d < r && d > .01) { probe.x += dx / d * (r - d); probe.z += dz / d * (r - d); } } const mx = probe.x - x, mz = probe.z - z; P.pos.x += mx; P.pos.z += mz; hit = Math.max(hit, -(mx * Math.sin(P.ry) + mz * Math.cos(P.ry))); }
  if (hit > .2 * R.v * dt) { R.v = Math.max(0, R.v - hit / Math.max(dt, .004) * .5); if (c0 > 3.5 && R.v < 2) { play('land'); fx.dust(P.pos.x + Math.sin(P.ry) * K.hz, .2, P.pos.z + Math.cos(P.ry) * K.hz, 8, .8); } }
  // Turning leans, rolling shakes a little, and the wheels go round.
  R.ph += R.v * dt; const lean = -R.turn * (K.lean || -.03) * Math.min(1, R.v / 4), y = Math.abs(Math.sin(R.ph * 2.1)) * .012 * Math.min(1, R.v / 3) + (K.own || R.v > .5 ? 0 : Math.sin(S.t * 34) * .003); P.pos.y = y; R.x = P.pos.x; R.z = P.pos.z; R.g.position.set(R.x, y, R.z); R.g.rotation.set(0, P.ry, 0); R.g.rotation.order = 'YXZ'; R.g.rotation.z = lean;
  for (const q of R.wheels) q.rotation.x = R.ph / K.r; const s = Math.max(-.5, Math.min(.5, R.turn * .45 + steer * .12)); R.front.rotation.y = s; R.hubs?.forEach(h => { h.rotation.y = s; });
  for (const a of [P, R.driver, ...R.mates]) if (a) { if (a !== P) { a.pos.copy(P.pos); a.ry = P.ry; } a.obj.rotation.order = 'YXZ'; a.obj.rotation.z = lean; a.ride = R.ph; a.turn = s; }
  motor(R.kind, R.v / K.speed); if (R.v > 2.4 && Math.random() < dt * R.v * 1.5) fx.dust(P.pos.x - Math.sin(P.ry) * K.hz, .05, P.pos.z - Math.cos(P.ry) * K.hz, 1, .7); if (!input.dragT) { const back = Math.atan2(Math.sin(P.ry + Math.PI - S.yaw), Math.cos(P.ry + Math.PI - S.yaw)); S.yaw += back * Math.min(1, dt * 1.3) * Math.min(1, R.v / 2); }
}
