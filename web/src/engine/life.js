// Village life around the story: neighbours, pond, mango tree, swing, rain, and the memory album.
import * as THREE from 'three';
import { S, wait, until, tween, press, shot, slowmo, env, project, walkTo, dialog, keep, store, fade } from './game.js';
import { t, personName } from './i18n.js';
import { play, setRainSound } from './audio.js';
import { $, input, setTask, setAct, toast, hideToast, setControls } from './ui.js';
import * as L from './layout.js';
import { G, makeWater } from './engine.js';
import { GAMES } from './games.js';
import { lagori } from '../physics/lagoriGame';
import { STAGES } from '../chapters';
import { results } from '../online/hooks';
import { rideNear } from './rides.js';
import { ui } from '../store';
const V3 = THREE.Vector3, v = new V3(), rnd = (a, b) => a + Math.random() * (b - a);

// ---------- neighbours ----------
export function neighbours(add, R) {
  const { world, geo } = env(), far = { hide: [6] };
  const carry = add('amma', { ...R.amma, top: 0x2f5f8f, bottom: 0xe7c25a, trim: 0x2f5f8f, pat: [0, 3, 5], hide: [6] }, 13, 2.6, 1.5, { skin: 0xb0744c, scale: .97 }); const pot = new THREE.Mesh(geo.pot, world.prop); pot.scale.setScalar(.82); pot.position.set(0, .20, -.01); pot.castShadow = true; carry.b.head.add(pot);
  const farmer = add('gpa', { ...R.gpa, top: 0xd9c7a0, trim: 0xb5482a, hide: [1] }, -5.2, -19.6, Math.PI, { skin: 0x8f5a3a }); const artist = add('amma', { ...R.amma, top: 0x8c2f5a, bottom: 0x3f8f6a, trim: 0xf0b83a, pat: [0, 1, 5], ...far }, 12.0, -5.9, 2.6, { skin: 0xc08a62, scale: .98 });
  carry.home = [[13.2, 2.8], [21.4, 2.4]]; carry.leg = 1; carry.rest = 0; farmer.pose = 'give'; artist.pose = 'give';
  S.folk = [{ a: carry, line: 'd_v1', who: 'aunty' }, { a: farmer, line: 'd_v2', who: 'uncle', ry: Math.PI }, { a: artist, line: 'd_v3', who: 'aunty', ry: 2.6 }];
}
export function stepFolk(dt) {
  if (!S.folk) return; const c = S.folk[0].a; if (S.talkTo === c || S.mode === 'title') { c.speed = 0; return; }
  c.pose = 'carryHead'; if (c.rest > 0) { c.rest -= dt; c.speed = 0; return; } const [x, z] = c.home[c.leg], dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz); if (d < .1) { c.leg ^= 1; c.rest = 3.5; return; }
  c.face(x, z, Math.min(1, dt * 4)); const p = S.player.pos, block = Math.hypot(p.x - c.pos.x - dx / d * .7, p.z - c.pos.z - dz / d * .7) < .7; c.speed += ((block ? 0 : 1.05) - c.speed) * Math.min(1, dt * 5); const s = Math.min(d, c.speed * dt); c.pos.x += dx / d * s; c.pos.z += dz / d * s;
}
async function chat(f) { S.talkTo = f.a; const sit = f.a.pose === 'sit', ry = f.ry ?? f.a.ry; if (sit) S.player.face(f.a.pos.x, f.a.pos.z); await dialog(f.a, [f.line], t(f.who), sit); f.a.ry = ry; S.talkTo = null; }

// ---------- things to do nearby, any time of the day ----------
export const SPOT = { frond: { x: -.4, z: 6.2, rad: 1.5 }, pond: { x: -12.6, z: 14.6, rad: 1.4 } };
const SPOTS = [
  { id: 'frond', ...SPOT.frond, act: 'a_ride', task: 't_frond', run: () => frondRide(), all: true },
  { id: 'pond', ...SPOT.pond, act: 'a_dive', task: 't_pond', run: () => pondPlay(), all: true },
  { id: 'skip', x: -13.2, z: 12.3, rad: 1.25, act: 'a_throw', task: 't_skip', run: skipStones },
  { id: 'mango', x: L.MANGO.x + 1.3, z: L.MANGO.z - .4, rad: 1.5, act: 'a_catch', task: 't_mango', run: mangoes },
  { id: 'swing', x: L.SWING.x, z: L.SWING.z, rad: 1.7, act: 'a_swing', task: 't_swing', run: swing },
];
const PLAY = [['marbles', 0, 0], ['gilli', -3.6, -3.4], ['hide', 3.6, 2.6], ['kite', -1.6, 4.6], ['lagori', 3.8, -3.2]].map(([id, x, z]) => ({ id, x: L.GREEN.x + x, z: L.GREEN.z + z, rad: 1.4, act: 'a_play', task: 't_' + id, run: () => id === 'lagori' ? lagori() : GAMES[id]() }));
const spots = () => S.free ? SPOTS.concat(PLAY) : SPOTS.filter(s => s.all ? S.stage > 5 : s.id !== 'skip' || S.stage !== 5);
export function nearby() {
  const P = S.player; if (P.carry || S.tick || S.side || S.busy) return null; const q = S.free && rideNear(); if (S.ride) return q; if (S.place) return S.place.near(P.pos) ?? q; const near = (x, z, r) => Math.hypot(P.pos.x - x, P.pos.z - z) < r;
  const folk = S.folk.concat({ a: S.gpa, line: 'd_gpa', who: 'gpa' }, S.free || S.stage < STAGES.length - 1 ? { a: S.granny, line: 'd_gran', who: 'granny' } : []); for (const f of folk) if (near(f.a.pos.x, f.a.pos.z, 1.7)) return { act: 'a_talk', run: () => chat(f) };
  for (const s of spots()) if (near(s.x, s.z, s.rad)) return s; return q || null;
}
export function spotMarks(scene) {   // small pale diamonds over every optional activity
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.10).scale(1, 1.4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.4, 1.15), fog: false }), 20); m.frustumCulled = false; scene.add(m); const M = new THREE.Matrix4();
  return () => { const { cam } = env(), on = S.mode === 'play' && !S.cam && !S.busy && !S.side && !S.tick && !S.player.carry && !S.ride; m.visible = on; if (!on) return; const l = (S.place ? S.place.spots : spots()).concat(ui().children > 0 ? [] : S.rides || []); m.count = l.length; l.forEach((s, i) => { const q = Math.min(1, Math.max(0, (Math.hypot(s.x - cam.position.x, s.z - cam.position.z) - 2.5) / 3)); M.makeRotationY(S.t * 1.6).scale(v.setScalar(q)).setPosition(s.x, (s.top || 1.75) + Math.sin(S.t * 2.4 + i) * .07, s.z); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; };
}
const best = (k, n) => { results.report?.(k, n); const r = store.get('rec') || {}; if (!(r[k] >= n)) { r[k] = n; store.set('rec', r); } };
const party = (id, n = 70) => { const { fx } = env(); fx.confetti(v.copy(S.player.pos).setY(1.2).clone(), n); play('win'); };

async function skipStones() {
  const { world, fx, geo } = env(), P = S.player; S.busy = true; setControls(false); await walkTo(P, -13.75, 12.15, .5); P.ry = -Math.PI / 2; P.pose = 'swing'; P.act = 0; shot(new V3(-10.9, 1.85, 13.7), new V3(-15.8, .35, 12.4), { f: 52, foc: [4, 22, .7] }); toast(t('h_skip'), 0, true); const st = new THREE.Mesh(geo.stone, world.prop); st.scale.set(.30, .16, .30); st.visible = false; world.group.add(st); const R = $('ring'), rr = $('rr'); let top = 0;
  for (let k = 0; k < 3; k++) {
    P.act = 0; setTask('t_skip', `${k + 1}/3`); await wait(.35); await press('a_throw'); P.act = 1; play('whoosh'); await wait(.12); st.visible = true; const c = new V3(-14.1, .75, 12.1); let hops = 0, dead = false, dz = rnd(-.05, .09); const cam = { p: new V3(-10.9, 1.85, 13.7), t: c.clone(), f: 48, k: 3.5, foc: [5, 22, .6] }; S.cam = cam;
    while (!dead) {
      const T = hops ? Math.max(.40, .74 - hops * .035) : .5, D = hops ? 1.45 * Math.pow(.955, hops) : 1.7, y0 = hops ? -.28 : .75, a = c.clone(); let q = 0, hit = null, sink = c.x - D < L.POND.x - L.POND.r + .7; input.act = false; R.style.display = 'block'; setAct('a_throw');
      await until(dt => { q += dt; const u = Math.min(1, q / T); c.set(a.x - D * u, y0 + (-.28 - y0) * u + (hops ? 1 : .35) * 1.5 * u * (1 - u), a.z + dz * D * u); st.position.copy(c); st.rotation.y += dt * 24; cam.t.set(c.x + .3, .15, c.z); cam.p.x = -10.9 + (c.x + 14) * .72; if (input.act) { input.act = false; if (hit === null) hit = q - T; } const [x, y] = project(c), w = T - q; R.style.transform = `translate(${x}px,${y}px)`; rr.setAttribute('r', Math.max(9, 14 + w * 62)); R.classList.toggle('ok', Math.abs(w) < .17); return q >= T && (hit !== null || q > T + .15); });
      world.ripple(c.x, c.z); play('splash'); if (sink || hit === null || Math.abs(hit) > .19) { dead = true; fx.splash(v.set(c.x, -.25, c.z), sink ? 40 : 16, sink ? .9 : .5); } else { hops++; fx.splash(v.set(c.x, -.25, c.z), 9, .35); play('pop'); toast(new Intl.NumberFormat(document.documentElement.lang).format(hops), 600); }
    }
    R.style.display = 'none'; setAct(null); st.visible = false; top = Math.max(top, hops); toast(hops > 2 ? t('good') : t('miss'), 1100, hops <= 2); await wait(1);
  }
  st.removeFromParent(); best('skip', top); P.pose = 'cheer'; P.ry = .9; shot(new V3(-11.4, 1.45, 14.6), new V3(-13.9, .85, 12.2), { f: 46, foc: [3.5, 14, .9], cut: true }); party(); await wait(.8); keep('skip'); await wait(1.1); end();
}
const end = () => { S.player.pose = 'idle'; S.cam = null; S.busy = false; S.side = null; setControls(true); setAct(null); setTask(S.free ? 't_free' : S.taskKey, S.free ? '' : S.taskN); hideToast(); };

async function mangoes() {
  const { world, fx, geo } = env(), P = S.player, M = L.MANGO; S.side = 'mango'; S.target = null; setAct(null); P.carry = 'carry'; const b = new THREE.Mesh(geo.basket, world.prop); b.position.set(0, .10, .27); b.scale.setScalar(.85); b.castShadow = true; P.b.spine.add(b); toast(t('h_mango'), 2600, true); const N = 12, list = []; let made = 0, next = .8, got = 0, done = 0, ang = Math.random() * 6; setTask('t_mango', `0/${N}`);
  const sm = new THREE.MeshBasicMaterial({ color: 0x1a0d05, transparent: true, opacity: .42, depthWrite: false }), sg = new THREE.CircleGeometry(.30, 24).rotateX(-Math.PI / 2), rm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.1, .2), transparent: true, opacity: .9, depthWrite: false }), rg = new THREE.RingGeometry(.44, .52, 32).rotateX(-Math.PI / 2);
  await until(dt => {
    next -= dt; if (made < N && next < 0) { made++; next = Math.max(.95, 1.55 - made * .05); ang += rnd(.7, 1.7) * (Math.random() < .5 ? -1 : 1); const r = rnd(1.4, 2.9), x = M.x + Math.cos(ang) * r, z = M.z + Math.sin(ang) * r, o = new THREE.Mesh(geo.mangofruit, world.prop); o.scale.setScalar(1.7); o.position.set(x, 3.5, z); o.castShadow = true; const s = new THREE.Group(); s.add(new THREE.Mesh(sg, sm), new THREE.Mesh(rg, rm)); s.position.set(x, .03, z); world.group.add(o, s); list.push({ o, s, q: 0, vy: 0 }); play('creak'); }
    for (const m of list) { if (m.end) continue; m.q += dt; m.s.scale.setScalar(Math.min(1, .35 + m.q * .5)); if (m.q < .75) { m.o.rotation.z = Math.sin(m.q * 30) * .22; continue; } m.vy += 6.4 * dt; m.o.position.y -= m.vy * dt; m.o.rotation.x += dt * 5; const d = Math.hypot(P.pos.x - m.o.position.x, P.pos.z - m.o.position.z); if (d < .78 && m.o.position.y < 1.25 && m.o.position.y > .25) { m.end = 1; got++; done++; m.o.removeFromParent(); m.s.removeFromParent(); play('flower'); fx.spark(v.copy(m.o.position), 12, [1.8, 1.0, .2]); const i = new THREE.Mesh(geo.mangofruit, world.prop); i.scale.setScalar(1.15); i.position.set(rnd(-.09, .09), .08 + got * .008, rnd(-.09, .09)); i.rotation.set(rnd(-1, 1), rnd(0, 6), rnd(-1, 1)); b.add(i); setTask('t_mango', `${got}/${N}`); } else if (m.o.position.y < .05) { m.o.position.y = .03; m.o.rotation.set(0, 1, 1.4); m.end = 1; done++; m.s.removeFromParent(); play('land'); fx.dust(m.o.position.x, 0, m.o.position.z, 6, .7); } }
    return done >= N;
  });
  best('mango', got); S.busy = true; P.pose = 'carry'; const y = P.ry; shot(new V3(P.pos.x + Math.sin(y + .3) * 2.5, 1.35, P.pos.z + Math.cos(y + .3) * 2.5), new V3(P.pos.x, .85, P.pos.z), { f: 42, foc: [2.8, 10, 1], cut: true }); S.follow.forEach((f, i) => { f.cheer = 2; }); party(); toast(`${got}/${N}`, 1700); await wait(.9); keep('mango'); await wait(1.1); b.removeFromParent(); P.carry = null; list.forEach(m => m.o.removeFromParent()); end();
}

async function swing() {
  const { world, fx } = env(), P = S.player, W = L.SWING, fw = new V3(Math.sin(W.ry), 0, Math.cos(W.ry)), sd = new V3(fw.z, 0, -fw.x), seat = world.seat; S.busy = true; setControls('jump'); setAct('a_push'); setTask('t_swing', ''); toast(t('h_swing'), 3600, true); S.follow.forEach((f, i) => { f.following = false; f.speed = 0; f.pos.set(W.x - sd.x * 2.3 + fw.x * (i - 1) * .95, 0, W.z - sd.z * 2.3 + fw.z * (i - 1) * .95); f.face(W.x + fw.x, W.z + fw.z); f.look = null; f.pose = 'idle'; }); S.dogStay = true; S.dog.pos.set(W.x - sd.x * 1.7 + fw.x * 2.2, 0, W.z - sd.z * 1.7 + fw.z * 2.2); S.dog.speed = 0; P.pose = 'sit'; P.obj.rotation.order = 'YXZ'; let th = 0, w = .5, top = 0, sky = false, tm = 0; input.jump = false; input.act = false;
  S.cam = { p: new V3(W.x + fw.x * 3.2 + sd.x * 2.9, 1.35, W.z + fw.z * 3.2 + sd.z * 2.9), t: new V3(W.x, 1.25, W.z), f: 52, k: 3, foc: [5, 20, .8] };
  await until(dt => {
    tm += dt; const n = Math.ceil(dt / .01); for (let i = 0; i < n; i++) { w += (-4.4 * Math.sin(th) - .10 * w) * dt / n; th += w * dt / n; } if (th > 1.12 || th < -1.12) { th = Math.sign(th) * 1.12; w *= -.2; } setAct('a_push'); if (input.act) { input.act = false; if (w > .05) { w += .42; play('whoosh'); } else w *= .88; } top = Math.max(top, th);
    P.ry = W.ry; P.obj.rotation.x = -th; const r = 2.56; P.pos.set(W.x + fw.x * Math.sin(th) * r, 2.6 - Math.cos(th) * r, W.z + fw.z * Math.sin(th) * r); seat.rotation.x = -th; if (P.sw) P.sw.vx -= w * dt * 6;
    if (!sky && th > .92) { sky = true; S.follow.forEach(f => { f.pose = 'cheer'; }); play('win'); toast(t('m_swing'), 1600); fx.confetti(P.headPos(v).clone(), 50); keep('swing'); slowmo(.7, .35); } if (input.jump) { input.jump = false; return tm > .5; }
  });
  S.follow.forEach(f => { f.following = true; f.pose = 'idle'; }); S.dogStay = false; P.obj.rotation.x = 0; best('swing', Math.round(top * 57)); P.pos.set(W.x + fw.x * 1.5, 0, W.z + fw.z * 1.5); P.speed = 0; S.trail = null; fx.dust(P.pos.x, 0, P.pos.z, 8); play('land'); let a = 0; S.jobs.push({ f: dt => { a += dt; seat.rotation.x = -th * Math.exp(-a * .8) * Math.cos(a * 2.1); return a > 6 || (S.busy && a > 1); }, res() { seat.rotation.x = 0; } }); end();
}

// ---------- the palm leaf ride: pull your friends, then ride while they pull ----------
const seatOn = (a, x, z, ry, k, side = 0) => { const s = Math.sin(ry), c = Math.cos(ry); a.pos.set(x - s * k + c * side, -.40 * a.scale, z - c * k - s * side); a.ry = ry; a.speed = 0; a.pose = 'floor'; };
export async function frondRide() {
  const { world, fx, geo } = env(), P = S.player, [A, B, C] = S.friends, gate = [[0, 11.6], [5.2, 14.4], [9.4, 13.4], [13.6, 15.4], [15.4, 18.6]]; S.side = 'frond'; S.target = null; setAct(null); const leaf = new THREE.Mesh(geo.frond, world.prop); leaf.castShadow = leaf.receiveShadow = true; world.group.add(leaf); S.dogStay = false;
  P.pos.set(-.3, 0, 7); P.ry = 0; S.yaw = Math.PI * .84; S.pitch = .50; S.dist = 6.3; P.carry = 'drag'; for (const f of [A, B]) { f.following = false; f.look = null; f.cheer = 0; } C.following = true; S.trail = null; let tx = P.pos.x, tz = P.pos.z - 2.9, n = 0, whee = 0, lean = 0; setTask('t_pull2', `0/${gate.length}`); S.target = { x: gate[0][0], z: gate[0][1], y: 1.5 };
  const place = (hx, hz, riders, sp, dt) => { const dx = hx - tx, dz = hz - tz, d = Math.hypot(dx, dz) || 1; if (d > 2.9) { tx = hx - dx / d * 2.9; tz = hz - dz / d * 2.9; } const ry = Math.atan2(hx - tx, hz - tz); leaf.position.set(hx, .02, hz); leaf.rotation.y = ry; const on = Math.min(1, sp / 2.2); riders.forEach((a, i) => { seatOn(a, hx, hz, ry, 2.30 + i * .52); a.pos.y += Math.abs(Math.sin(S.t * 13 + i * 2)) * .025 * on; a.act = on; a.smile = 1; }); if (sp > 1 && Math.random() < dt * 22) fx.dust(tx + (Math.random() - .5) * .6, 0, tz + (Math.random() - .5) * .6, 2, 1.1); whee -= dt; if (sp > 2.4 && whee < 0) { whee = 2.6; play('giggle'); } if (sp > 1 && Math.random() < dt * 6) play('step'); return ry; };
  await until(dt => { place(P.pos.x, P.pos.z, [A, B], P.speed, dt); const g = gate[n]; if (Math.hypot(P.pos.x - g[0], P.pos.z - g[1]) < 1.7) { n++; play('flower'); fx.spark(v.set(g[0], 1, g[1]), 18); setTask('t_pull2', `${n}/${gate.length}`); if (n < gate.length) S.target = { x: gate[n][0], z: gate[n][1], y: 1.5 }; } return n >= gate.length; });
  // your turn: two friends run ahead and the village slides by
  S.target = null; S.busy = true; S.dist = 4.3; setControls(false); P.carry = null; C.following = false; toast(t('good'), 1400); play('win'); const path = new THREE.CatmullRomCurve3([[15.6, 18.4], [11.4, 16.8], [6.2, 14.6], [1.4, 12.6], [-.2, 8.4], [0, 3.4], [.4, 0]].map(p => new V3(p[0], 0, p[1]))), len = path.getLength(); let q = 0, sp = 0; const a = path.getPointAt(0), b = path.getPointAt(.02); tx = a.x - (b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z) * 2.9; tz = a.z - (b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z) * 2.9; const cam = { p: new V3(), t: new V3(), f: innerWidth < innerHeight ? 60 : 46, k: 60, foc: [5, 18, .9] }; S.cam = cam; let shotDone = false; S.scale = 1;
  await until(dt => { sp += (3.3 - sp) * Math.min(1, dt * 1.4); q = Math.min(1, q + sp * dt / len); const h = path.getPointAt(q), w = path.getTangentAt(q), ry = place(h.x, h.z, [P, C], sp, dt), s = Math.sin(ry), c = Math.cos(ry); [A, B].forEach((f, i) => { const o = i ? .34 : -.34; f.pos.set(h.x + c * o + s * (.05 + i * .1), 0, h.z - s * o + c * (.05 + i * .1)); f.ry = Math.atan2(w.x, w.z); f.speed = sp; f.pose = 'drag'; }); const e = Math.sin(q * 2.6) * .5; cam.p.set(h.x + s * (2.1 - e) + c * (1.55 + e), 1.45, h.z + c * (2.1 - e) - s * (1.55 + e)); cam.t.set(h.x - s * 1.5, .52, h.z - c * 1.5); if (q > .30 && !shotDone) { shotDone = true; keep('frond'); } return q >= 1; });
  // a happy tumble
  slowmo(.8, .35); play('land'); play('giggle'); fx.dust(tx, 0, tz, 22, 1.6); const g0 = P.pos.clone(); [P, C].forEach((a, i) => { a.pos.set(g0.x + (i ? .8 : -.4), 0, g0.z + .3 + i * .3); a.pose = 'cheer'; a.act = 0; }); [A, B].forEach(f => { f.speed = 0; f.pose = 'cheer'; }); shot(new V3(g0.x + 3.2, 1.3, g0.z + 3.4), new V3(g0.x, .7, g0.z + .7), { f: 48, foc: [4.4, 16, 1] }); party(); await wait(2); leaf.removeFromParent(); for (const f of S.friends) { f.pos.y = 0; f.pose = 'idle'; f.following = true; f.act = 0; } S.trail = null; S.yaw = P.ry + Math.PI; end();
}

// ---------- splashing in the pond ----------
let foamT; const foamTex = () => { if (foamT) return foamT; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, r = 62 + (Math.random() + Math.random() + Math.random() - 1.5) * 26 + 8 * Math.sin(a * 5) + 6 * Math.sin(a * 9 + 1), s = 1 + Math.random() * 4.5; x.fillStyle = `rgba(255,255,255,${.12 + Math.random() * .5})`; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, s, 0, 7); x.fill(); } return foamT = new THREE.CanvasTexture(c); };
export async function pondPlay() {
  const { world, fx, scene } = env(), P = S.player, F = S.friends, W = -.30, D = -.84; S.busy = true; setControls(false); setTask('t_pond', '0/8'); const me = new V3(-16.5, D, 13.6), at = [[-18.5, 14.6], [-19.1, 12.7], [-17.7, 11.4]]; F.forEach(f => { f.following = false; f.look = null; }); P.look = null; S.dogStay = true; S.dog.pos.set(-13.0, 0, 13.6); S.dog.ry = -1.6;
  // run and jump in, one after another
  shot(new V3(-12.7, 1.55, 16.2), new V3(-16.6, .1, 12.9), { f: 56, foc: [5, 24, .6], cut: true }); const all = [...F, P], ends = [...at.map(p => new V3(p[0], D, p[1])), me];
  const jump = async (a, e, i) => { const s = new V3(-13.4 + i * .1, 0, 12.0 + i * .5); a.pos.copy(s); a.face(e.x, e.z); a.pose = 'idle'; await wait(i * .42); a.air = 1; let q = 0; await until(dt => { q = Math.min(1, q + dt / .85); a.pos.set(s.x + (e.x - s.x) * q, s.y + (e.y - s.y) * q + 1.35 * 4 * q * (1 - q) * .55, s.z + (e.z - s.z) * q); return q >= 1; }); a.air = 0; a.pose = 'splash'; play('splash'); fx.splash(v.set(e.x, W, e.z), 46, 1.5); world.ripple(e.x, e.z); if (i % 2) play('giggle'); };
  await Promise.all(all.map((a, i) => jump(a, ends[i], i)));
  const foam = all.map(a => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, opacity: .2, depthWrite: false })); m.position.y = W + .012; world.group.add(m); return m; });
  const spray = (from, to, n = 30) => { const dx = to.pos.x - from.pos.x, dz = to.pos.z - from.pos.z, d = Math.hypot(dx, dz); for (let i = 0; i < n; i++) { const s = rnd(.75, 1.15) * d / .62; fx.add(from.pos.x + dx / d * .35 + rnd(-.15, .15), W + rnd(.05, .3), from.pos.z + dz / d * .35 + rnd(-.15, .15), { c: [.88, .95, 1], s: rnd(.04, .13), k: 3, vx: dx / d * s + rnd(-.6, .6), vz: dz / d * s + rnd(-.6, .6), vy: rnd(1.8, 3.4), g: 7.2, l: rnd(.6, .85), a: .9 }); } play('splash'); };
  all.forEach(a => { const o = a === P ? F[1] : P; a.face(o.pos.x, o.pos.z); }); let tm = 0; const act = new Map(all.map(a => [a, 0])); S.tick = dt => { tm += dt; all.forEach((a, i) => { act.set(a, Math.max(0, act.get(a) - dt * 2.6)); a.act = Math.min(1, act.get(a)); foam[i].position.x = a.pos.x; foam[i].position.z = a.pos.z; const k = (tm * .7 + i * .37) % 1; foam[i].scale.setScalar(.7 + k * 1.1); foam[i].material.opacity = .75 * (1 - k); }); if (Math.random() < dt * 1.1) { const a = F[Math.random() * 3 | 0], b = F[Math.random() * 3 | 0]; if (a !== b) { act.set(a, 1); spray(a, b, 12); } } };
  S.cam = { p: new V3(-13.2, 1.25, 15.4), t: new V3(-17.9, .10, 12.95), f: innerWidth < innerHeight ? 64 : 44, k: 2.2, foc: [6.5, 26, .5] }; toast(t('h_pond'), 0, true); await wait(1); const R = $('ring'), rr = $('rr'); let hits = 0, turn = 0;
  while (hits < 8) {
    const f = F[turn++ % 3], T = 1.25 - hits * .05; let q = 0, res = null; f.face(P.pos.x, P.pos.z); P.face(f.pos.x, f.pos.z); input.act = false; R.style.display = 'block'; await until(dt => { q += dt; const w = T - q, [x, y] = project(f.headPos(v)); R.style.transform = `translate(${x}px,${y}px)`; rr.setAttribute('r', Math.max(9, 16 + w * 30)); const ok = Math.abs(w) < .22; R.classList.toggle('ok', ok); S.aimOn = ok; setAct('a_splash'); if (input.act) { input.act = false; res = ok; return true; } return w < -.24; }); R.style.display = 'none'; S.aimOn = false; setAct(null);
    if (res) { hideToast(); hits++; setTask('t_pond', `${hits}/8`); act.set(P, 1.5); spray(P, f, 90); await wait(.35); fx.splash(f.headPos(v), 22, .9); world.ripple(f.pos.x, f.pos.z); play('giggle'); f.pose = 'cheer'; if (hits % 4 === 0) slowmo(.6, .3); await wait(.5); f.pose = 'splash'; } else { act.set(f, 1.5); spray(f, P, 80); await wait(.35); fx.splash(P.headPos(v), 18, .8); if (res === false) toast(t('miss'), 900, true); await wait(.35); }
  }
  all.forEach(a => { a.pose = 'cheer'; a.face(-13.2, 15.4); fx.splash(v.set(a.pos.x, W, a.pos.z), 40, 1.7); }); play('win'); play('splash'); toast(t('good'), 1500); slowmo(1.2, .4); await wait(.5); keep('pond'); await wait(1.5); S.tick = null; foam.forEach(m => m.removeFromParent()); best('pond', 8);
  await fade(1); all.forEach((a, i) => { a.pos.set(-12.4 + (i % 2) * .8, 0, 12.4 + i * .8); a.pose = 'idle'; a.act = 0; a.speed = 0; a.ry = 1.4; }); P.pos.set(-11.6, 0, 13.4); S.dogStay = false; F.forEach(f => { f.following = true; }); S.trail = null; S.yaw = P.ry + Math.PI; S.cut = true; end(); fade(0); play('splash');
}

// ---------- group photograph ----------
export async function groupShot(id) {
  const { world, fx } = env(), P = S.player; S.busy = true; setAct(null); let a = P.ry; for (const o of [0, .8, -.8, 1.6, -1.6, 2.4, 3.1]) { const x = P.pos.x + Math.sin(P.ry + o) * 3.6, z = P.pos.z + Math.cos(P.ry + o) * 3.6; if (!world.inBox(x, z, 1, .3) && world.clear(x, z, .5)) { a = P.ry + o; break; } }
  const sx = Math.cos(a), sz = -Math.sin(a); P.ry = a; P.speed = 0; S.friends.forEach((f, i) => { const s = [-.78, .78, 1.5][i], b = [-.05, -.1, -.35][i]; f.following = false; f.pos.set(P.pos.x + sx * s + Math.sin(a) * b, 0, P.pos.z + sz * s + Math.cos(a) * b); f.ry = a - s * .18; f.speed = 0; f.pose = 'cheer'; f.look = null; }); P.pose = 'cheer'; S.dog.happy = 3;
  shot(new V3(P.pos.x + Math.sin(a) * 3.7 + sx * .3, 1.3, P.pos.z + Math.cos(a) * 3.7 + sz * .3), new V3(P.pos.x + sx * .3, .86, P.pos.z + sz * .3), { f: innerWidth < innerHeight ? 52 : 40, k: 6, foc: [4.2, 14, 1], cut: true }); fx.confetti(v.copy(P.pos).setY(1.3).clone(), 40); await wait(1.1); keep(id); await wait(.9); S.friends.forEach(f => { f.following = true; f.pose = 'idle'; }); P.pose = 'idle'; S.trail = null; S.cam = null; S.busy = false;
}

// ---------- rain ----------
export class Rain {
  constructor(scene) {
    const n = 2400, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random() * 20, Math.random() * 10, Math.random() * 20]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.u = { uTime: G.uTime, k: { value: 0 } }; this.drops = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute float e; uniform float uTime,k; varying float a; void main(){vec3 p=position; float s=11.+fract(p.x*7.3)*4.; p.y=mod(p.y-uTime*s,10.); p.xz=mod(p.xz-cameraPosition.xz,20.)-10.+cameraPosition.xz; p.y+=e*.42; p.x+=e*.05; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; a=k*mix(.8,.0,e)*smoothstep(.6,2.,-m.z)*step(fract(position.z*3.1),k);}', fragmentShader: 'varying float a; void main(){gl_FragColor=vec4(.86,.93,1.,a);}' })); this.drops.frustumCulled = false; this.drops.renderOrder = 6; scene.add(this.drops);
    this.bow = new THREE.Mesh(new THREE.RingGeometry(66, 76, 80, 1, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying float r; varying float h; void main(){r=(length(position.xy)-66.)/10.; h=position.y/70.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float r,h; uniform float k; void main(){vec3 c=clamp(abs(mod((1.-r)*4.6+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); float a=smoothstep(0.,.25,r)*smoothstep(1.,.75,r)*k*.40*smoothstep(-.02,.22,h); gl_FragColor=vec4(c*.9+.12,a);}' })); this.bow.position.set(88, -8, -58); this.bow.lookAt(0, -8, 0); this.bow.renderOrder = -5; scene.add(this.bow);
    this.v = 0; this.to = 0; this.wet = 0; this.bowTo = 0; this.mat = makeWater();
    this.pud = L.PUDDLES.map(([x, z, r], i) => { const g2 = new THREE.CircleGeometry(r, 40), a = g2.attributes.position; for (let j = 1; j < a.count; j++) { const q = Math.atan2(a.getY(j), a.getX(j)), s = 1 + .13 * Math.sin(q * 2 + i) + .08 * Math.sin(q * 3 + i * 2); a.setXY(j, a.getX(j) * s, a.getY(j) * s * .8); } g2.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g2, this.mat); m.position.set(x, .022, z); m.visible = false; scene.add(m); return { m, x, z, r, rad: r + .25, y: 1.0 }; });
  }
  step(dt, sky, water, fx, hour) {
    const o = this.v; this.v += Math.max(-dt * .16, Math.min(dt * .30, this.to - this.v)); this.wet = Math.max(0, Math.min(1, this.wet + dt * (this.v > .15 ? .22 : -.012))); this.u.k.value = this.v; this.drops.visible = this.v > .01; G.uWet.value = this.wet; const B = this.bow.material.uniforms.k; B.value += Math.max(-dt * .1, Math.min(dt * .3, this.bowTo - B.value)); this.bow.visible = B.value > .01;
    const s = Math.min(1, this.wet * 1.7); for (const p of this.pud) { p.m.visible = s > .05 && !S.place; p.m.scale.set(s, 1, s); } if (o !== this.v) { sky.rain = this.v; sky.set(hour, water); setRainSound(this.v); } if (this.wet > 0) { this.mat.uniforms.uTop.value.copy(sky.o.top); this.mat.uniforms.uHor.value.copy(sky.o.hor); }
    if (this.v > .1) { const P = S.player.pos; for (let i = 0; i < 3; i++) if (Math.random() < this.v * dt * 26) { const x = P.x + rnd(-5, 5), z = P.z + rnd(-5, 5); fx.add(x, .04, z, { c: [.85, .93, 1], s: .05, k: 3, vy: .9, g: 7, l: .24, a: .7 }); } }
  }
  clear(sky, water, hour) { this.v = this.to = this.wet = this.bowTo = 0; this.bow.material.uniforms.k.value = 0; G.uWet.value = 0; sky.rain = 0; sky.set(hour, water); setRainSound(0); }
}
export async function rainChapter() {
  const { fx, world } = env(), P = S.player, rain = S.rain, near = S.friends.slice().sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; S.busy = true; setTask(''); setAct(null); play('thunder'); rain.to = 1; const up = new V3(P.pos.x - 6, 9, P.pos.z - 9); [P, ...S.friends].forEach(a => { a.look = up; });
  await wait(2.4); [P, ...S.friends].forEach(a => { a.look = null; }); await dialog(near, ['d_rain'], personName(near.name)); let n = 0, left = rain.pud.slice(); setTask(S.taskKey = 't_puddle', S.taskN = '0/5');
  while (n < 5) {
    const p = await new Promise(res => { let air = false, hit; S.jobs.push({ f: () => { if (S.busy || S.side) return false; const q = nearby(); setAct(q ? q.act : null); if (q && input.act) { input.act = false; q.run(); return false; } input.act = false; let b = 1e9; S.target = null; for (const k of left) { const d = Math.hypot(P.pos.x - k.x, P.pos.z - k.z); if (d < b) { b = d; S.target = k; } } const land = air && !P.air; air = !!P.air; if (land) { hit = left.find(k => Math.hypot(P.pos.x - k.x, P.pos.z - k.z) < k.r + .3); return !!hit; } return false; }, res: () => res(hit) }); });
    left = left.filter(k => k !== p); n++; setTask('t_puddle', S.taskN = `${n}/5`); play('splash'); play('giggle'); fx.splash(v.set(P.pos.x, .1, P.pos.z), 46, 1.5); p.m.material.uniforms.uRip.value.set(p.x, p.z, G.uTime.value, 1); S.friends.forEach(f => { f.cheer = 1.2; }); if (n < 5) toast(t('good'), 700); if (n === 3) play('thunder');
  }
  S.target = null; setTask(''); slowmo(.8, .3); await groupShot('rain'); rain.to = 0; rain.bowTo = 1; await wait(1.4); const f = S.friends[1]; await dialog(f, ['d_smell'], personName(f.name));
  S.busy = true; const L2 = new V3(60, 14, -40); [P, ...S.friends].forEach(a => { a.face(60, -40); a.look = L2; }); S.cam = { p: new V3(P.pos.x - 2.9, 1.0, P.pos.z + 2.5), t: new V3(P.pos.x + 3, 2.7, P.pos.z - 2), f: 62, k: 1.6, foc: [30, 90, .1] }; play('win'); await wait(4.4); [P, ...S.friends].forEach(a => { a.look = null; }); S.cam = null; S.busy = false; setTimeout(() => { rain.bowTo = 0; }, 45000);
}

