// Games in every country: skipping rope, penalty kicks, a race, music by ear, a market stall, and a tree that stays.
import * as THREE from 'three';
import { S, wait, until, tween, press, shot, env, walkTo, store } from './game.js';
import { t } from './i18n.js';
import { play, playDrum, playNote } from './audio.js';
import { input, setTask, setAct, toast, hideToast, setControls } from './ui.js';
import { Builder, solidMaterial } from './solids.js';
import { setUI } from '../store';
import { mine, planted, played } from '../kid/treasures';
import { rng } from './place.js';
const V3 = THREE.Vector3, v = new V3(); let mat;
const solid = (parent, rows, x = 0, y = 0, z = 0) => { const B = new Builder(); for (const [s, a, b, c, w, h, d, col, o] of rows) B.add(s, a, b, c, w, h, d, col, o); const m = B.mesh(mat ||= solidMaterial()); m.position.set(x, y, z); parent.add(m); env().world.own?.push(m.geometry); return m; };
const record = (k, n, less) => { const r = store.get('rec') || {}; if (r[k] === undefined || (less ? n < r[k] : n > r[k])) { r[k] = n; store.set('rec', r); } };
const num = n => new Intl.NumberFormat(document.documentElement.lang).format(n);

/** What can be played in each kind of place; two of the first list and the tree are always there. */
const DRUMS = [0xc8452f, 0xe8a13a, 0x1f8a5b, 0x2f6fa8];
const HERE = { village: ['rope', 'race', 'music', 'goal', 'market'], town: ['market', 'music', 'goal', 'rope', 'race'], city: ['goal', 'market', 'race', 'music', 'rope'] };
const SPACE = { rope: 2.5, goal: 3.7, race: 1.2, music: 1.7, market: 1.9, tree: 1.1 }, RUN = { rope, goal, race, music, market, tree };
/** Finds room for four games, so that two places rarely offer the same ones. */
export function playSpots(place, kind, code) {
  const r = rng(code.charCodeAt(0) * 31 + code.charCodeAt(1) * 7 + kind.length), all = HERE[kind], third = 2 + Math.floor(r() * 3), list = [all[0], all[1], all[third], 'tree'], out = [], used = [[0, 10.5, 2]];
  const line = (x, z, pad) => place.people.some(({ line: l, x: px, z: pz }) => { const [a, b] = l || [[px, pz], [px, pz]], u = b[0] - a[0], w = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * w) / (u * u + w * w || 1))); return Math.hypot(x - a[0] - u * k, z - a[1] - w * k) < pad; });
  const road = (x, z, q) => kind === 'town' ? Math.abs(z - 13) < 3 + q : kind === 'city' && Math.abs(Math.abs(x) - 5.9) < .8 + q && z > -33 && z < 25;
  for (const id of list) {
    const q = SPACE[id]; let at = null; for (let i = 0; i < 260 && !at; i++) { const d = 4.5 + i * .09, a = r() * 6.283, x = Math.sin(a) * d, z = 4 + Math.cos(a) * d; if (Math.hypot(x, z) < 36 && place.free(x, z, q) && !line(x, z, q * .7) && !road(x, z, q * .6) && !used.some(([X, Z, R]) => Math.hypot(X - x, Z - z) < R + q + .6)) at = [x, z]; }
    if (at) { used.push([...at, q]); const s = { id, x: at[0], z: at[1], rad: id === 'goal' ? 2.4 : 1.6, act: 'a_' + id, task: id === 'tree' ? 't_sapling' : 't_' + id }; s.run = async () => { const here = S.place; await RUN[id](s); if (S.place === here && id !== 'tree' && played()) toast(t('g_bonus'), 3600, true); }; out.push(s); }
  }
  const tree = out.find(s => s.id === 'tree'), name = `${code}-${kind}`; if (tree) { tree.name = name; if (mine().trees.includes(name)) { grow(place, tree); out.splice(out.indexOf(tree), 1); } } furnish(place, out); return out;
}
/** What stands there before anybody plays. */
function furnish(place, list) {
  for (const s of list) {
    const g = s.g = new THREE.Group(); g.position.set(s.x, 0, s.z); place.group.add(g);
    if (s.id === 'goal') { const c = 0xfaf3e2; solid(g, [['post', -1.8, 0, -2.6, .1, 1.7, .1, c], ['post', 1.8, 0, -2.6, .1, 1.7, .1, c], ['box', 0, 1.66, -2.6, 3.7, .1, .1, c], ...Array.from({ length: 13 }, (_, i) => ['box', -1.8 + i * .3, 0, -3.1, .02, 1.5, .02, 0xd9c2a0]), ...Array.from({ length: 6 }, (_, i) => ['box', 0, .2 + i * .25, -3.1, 3.6, .02, .02, 0xd9c2a0])]); }
    if (s.id === 'market') { solid(g, [['box', 0, 0, -.5, 2.3, .8, .9, 0xa8703c], ...[-1.1, 1.1].flatMap(x => [-.9, -.1].map(z => ['post', x, 0, z, .07, 2.1, .07, 0x7a4a28])), ...[0, 1, 2, 3, 4, 5].map(i => ['box', -.95 + i * .38, 2.08, -.5, .38, .05, 1.3, i % 2 ? 0xfaf3e2 : 0xc8452f]), ...[[-.78, 0xf28a1c], [-.26, 0xf2c94c], [.26, 0xd6402f], [.78, 0x5fae4e]].flatMap(([x, c]) => [['box', x, .8, -.45, .46, .1, .6, 0x7a5234], ...[0, 1, 2, 3, 4, 5].map(k => ['leaf', x - .11 + (k % 2) * .22, .88, -.62 + (k >> 1) * .18, .18, .18, .18, c])])]); place.boxes.push({ x: s.x, z: s.z - .5, ry: 0, hx: 1.2, hz: .55, h: 2 }); }
    if (s.id === 'music') s.pads = DRUMS.map((c, i) => solid(g, [['tube', 0, 0, 0, .36, .34 - i * .04, .36, c], ['tube', 0, .34 - i * .04, 0, .38, .04, .38, 0xfaf3e2]], -.75 + i * .5, 0, -.9));
    if (s.id === 'tree') solid(g, [['tube', 0, 0, 0, .8, .05, .8, 0x8a5230], ['tube', 0, .03, 0, .6, .04, .6, 0x5f3519]]);
    if (s.id === 'rope') solid(g, [['post', -1.5, 0, 0, .12, 1.15, .12, 0x8a5230], ['post', 1.5, 0, 0, .12, 1.15, .12, 0x8a5230]]);
    if (s.id === 'race') solid(g, [['post', -.6, 0, -.6, .06, 1.7, .06, 0x8a5230], ['box', -.28, 1.2, -.6, .62, .42, .03, 0xfaf3e2], ...[0, 1, 2, 3, 4, 5].map(i => ['box', -.49 + (i % 3) * .2, 1.2 + (i % 2 ? .21 : 0), -.58, .2, .21, .03, 0x3b2415])]);
  }
}
const start = (x, z, ry) => { const P = S.player; S.busy = true; S.target = null; setControls(false); setAct(null); return walkTo(P, x, z, .6).then(() => { P.ry = ry; P.speed = 0; }); };
const end = () => { const P = S.player; S.dogStay = false; P.pose = 'idle'; S.cam = null; S.busy = false; S.side = null; setUI({ pads: null }); setControls(true); setAct(null); setTask(''); hideToast(); if (S.friend) { S.friend.following = true; S.friend.pose = 'idle'; } S.trail = null; };
const party = (text, n = 70) => { const { fx } = env(); S.player.pose = 'cheer'; if (S.friend) S.friend.pose = 'cheer'; fx.confetti(v.copy(S.player.pos).setY(1.2).clone(), n); play('win'); toast(text, 1900); };
/** The friend and the dog wait where they see everything and hide nothing. */
export const park = (x, z, fx, fz, dx = .7, dz = -.5) => { S.dogStay = true; S.dog.pos.set(x + dx, 0, z + dz); S.dog.speed = 0; S.dog.ry = Math.atan2(fx - x - dx, fz - z - dz); const f = S.friend; if (!f) return; f.following = false; f.speed = 0; f.pos.set(x, 0, z); f.face(fx, fz); f.pose = 'idle'; };
/** A camera place round (x, z) with nothing in front of it: as wanted, else turned to a side or a little nearer. */
export function view(x, z, dx, dy, dz) {
  const { world } = env(), D = Math.hypot(dx, dz), a0 = Math.atan2(dx, dz); let best = null, least = 1e9;
  for (const k of [1, .85, .72]) for (const o of [0, .3, -.3, .6, -.6, .9, -.9, 1.25, -1.25]) {
    const a = a0 + o, d = D * k, sx = Math.sin(a), sz = Math.cos(a); let bad = 0; for (let q = .8; q <= d + .3; q += .35) { const X = x + sx * q, Z = z + sz * q, Y = Math.max(.7, dy * q / d); if (world.inBox(X, Z, Y, .2)) bad += 3; if (world.inLeaf(X, Z, Y)) bad += 2; if (q > 1.2 && world.circles.some(c => Math.hypot(X - c[0], Z - c[1]) < c[2] + .22)) bad += 2; }
    bad += Math.abs(o) * .5 + (1 - k); if (bad < least) { least = bad; best = new V3(x + sx * d, dy, z + sz * d); }
  }
  return best;
}
const wideShot = (x, z, dx, dy, dz, ty, f = 48) => shot(view(x, z, dx, dy, dz), new V3(x, ty, z), { f: innerWidth < innerHeight ? f + 10 : f, foc: [5, 22, .6], cut: true });

// ---------- skipping rope ----------
async function rope(s) {
  const P = S.player, { fx } = env(), here = S.place; await start(s.x, s.z, .25); park(s.x + 1.9, s.z + .9, s.x, s.z); wideShot(s.x, s.z, 1.2, 1.6, 4.9, .85, 44); toast(t('t_rope'), 2600, true);
  const pts = Array.from({ length: 21 }, (_, i) => { const u = i / 10 - 1; return new V3(u * 1.48, -1.04 * (1 - u * u * u * u * .9 - .1 * u * u), 0); }), rg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .022, 6), rm = new THREE.MeshStandardMaterial({ color: 0xf2c94c, roughness: .8 }), r = new THREE.Mesh(rg, rm); r.position.y = 1.1; r.castShadow = true; s.g.add(r);
  let a = Math.PI, n = 0, lives = 3, vy = 0, sp = 2.9, rest = 1.2; input.act = input.jump = false; S.hop = true; setTask('t_rope', '0'); setControls('jump');
  await until(dt => {
    if (S.place !== here) return true; setAct('a_jump'); if ((input.act || input.jump) && P.pos.y <= 0) { vy = 3.5; play('jump'); } input.act = input.jump = false; if (vy || P.pos.y > 0) { P.pos.y += vy * dt; vy -= 12.5 * dt; P.air = 1; if (P.pos.y <= 0) { P.pos.y = vy = 0; P.air = 0; play('step'); } }
    if ((rest -= dt) > 0) return false; const b = a; a += sp * dt; r.rotation.x = a; const turn = Math.floor(a / 6.283), before = Math.floor(b / 6.283); if (turn > before) { play('whoosh'); if (P.pos.y > .1) { n++; sp = Math.min(6.2, sp + .16); setTask('t_rope', String(n)); playNote(n % 8, .5); fx.dust(P.pos.x, 0, P.pos.z, 3, .6); } else { lives--; rest = 1; a = Math.PI + turn * 6.283 + 6.283; r.rotation.x = a; play('land'); toast(lives ? t('miss') : num(n), 800, true); } } return lives < 1 || n >= 30;
  });
  S.hop = false; if (S.place !== here) return; P.pos.y = 0; P.air = 0; r.removeFromParent(); rg.dispose(); rm.dispose(); record('rope', n); party(num(n)); await wait(1.7); end();
}

// ---------- five kicks ----------
async function goal(s) {
  const P = S.player, { fx, world } = env(), here = S.place, f = S.friend; await start(s.x, s.z + 1.75, Math.PI); park(s.x, s.z - 2.3, s.x, s.z + 2, 2.4, .3); const ball = solid(world.group, [['ball', 0, 0, 0, .34, .34, .34, 0xfaf3e2], ['ball', 0, .01, .02, .2, .33, .33, 0x3b2415]], s.x, 0, s.z + 1), mark = solid(world.group, [['cone', 0, 0, 0, .3, .4, .3, 0xffc23a, { face: 3 }]], s.x, 1.9, s.z - 2.6);
  wideShot(s.x, s.z - .6, 1.5, 2.2, 6.2, .7, 46); toast(t('t_goal'), 2400, true); let got = 0;
  for (let k = 0; k < 5; k++) {
    setTask('t_goal', `${got}/5`); ball.position.set(s.x, 0, s.z + 1); P.pose = 'idle'; await walkTo(P, s.x, s.z + 1.75, .4); P.ry = Math.PI; let q = k * 1.3, x = 0, kx = 0; input.act = false; mark.visible = true;
    await until(dt => { q += dt; x = Math.sin(q * (1.9 + k * .2)) * 1.55; kx = Math.sin(q * 1.25 + 1) * 1.15; mark.position.x = s.x + x; if (f) { const o = f.pos.x; f.pos.x = s.x + kx; f.ry = 0; f.speed = Math.abs(f.pos.x - o) / Math.max(dt, .001) * .5; } setAct('a_goal'); if (input.act) { input.act = false; return true; } return S.place !== here; }); setAct(null); if (S.place !== here) return;
    mark.visible = false; if (f) f.speed = 0; await walkTo(P, s.x, s.z + 1.35, .2); P.ry = Math.PI; play('clack'); fx.dust(s.x, 0, s.z + 1, 6, .8); const save = Math.abs(kx - x) < .52, far = save ? .76 : 1; if (f) f.pose = save ? 'give' : 'cheer'; await tween(.55, u => { ball.position.set(s.x + x * u * far, Math.sin(u * 3.14 * .8) * .75, s.z + 1 - 3.9 * u * far); ball.rotation.x = -u * 14; }); if (f) f.pose = 'idle';
    if (save) { play('land'); toast(t('miss'), 900, true); } else { got++; play('win'); fx.spark(ball.position, 18); toast(t('good'), 900); } setTask('t_goal', `${got}/5`); await wait(.8);
  }
  ball.removeFromParent(); mark.removeFromParent(); ball.geometry.dispose(); mark.geometry.dispose(); record('goal', got); party(`${num(got)}/${num(5)}`); await wait(1.7); end();
}

// ---------- a run through the place ----------
async function race(s) {
  const P = S.player, { fx, world } = env(), here = S.place, gates = []; let [x, z, a] = [s.x, s.z, Math.atan2(-s.x, 4 - s.z)];
  for (let i = 0; i < 6; i++) for (let k = 0; k < 40; k++) { const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .3, d = k > 24 ? 3.6 : 5.6, X = x + Math.sin(a + o) * d, Z = z + Math.cos(a + o) * d; if (Math.hypot(X, Z) < 34 && world.free(X, Z, .9) && !world.inBox((x + X) / 2, (z + Z) / 2, .5, .3)) { gates.push([X, Z]); a += o + .55; x = X; z = Z; break; } }
  gates.push([s.x, s.z]); const ring = solid(world.group, [['ring', 0, .1, 0, 1.7, 1.7, .5, 0xffc23a, { face: 3 }]]); await start(s.x, s.z, Math.atan2(gates[0][0] - s.x, gates[0][1] - s.z)); S.yaw = P.ry + Math.PI; toast(t('t_race'), 1600, true); await wait(1); for (const n of [3, 2, 1]) { toast(num(n), 600); play('tap'); await wait(.6); } if (S.place !== here) return; play('whoosh'); S.busy = false; S.side = 'race'; setControls(true);
  let n = 0, tm = 0; setTask('t_race', `0/${gates.length}`); await until(dt => { if (S.place !== here) return true; tm += dt; const [gx, gz] = gates[n]; S.target = { x: gx, z: gz, y: 1.9 }; ring.position.set(gx, 0, gz); ring.rotation.y = Math.atan2(P.pos.x - gx, P.pos.z - gz); if (Math.hypot(P.pos.x - gx, P.pos.z - gz) < 1.25) { n++; playNote(n, .6); fx.spark(v.set(gx, 1, gz), 16); setTask('t_race', `${n}/${gates.length}`); } return n >= gates.length || tm > 150; });
  ring.removeFromParent(); ring.geometry.dispose(); if (S.place !== here) return; S.target = null; S.busy = true; const sec = Math.round(tm * 10) / 10; record('race', sec, true); shot(new V3(P.pos.x + 1.1, 1.3, P.pos.z + 2.9), new V3(P.pos.x, .8, P.pos.z), { f: 46, foc: [3, 12, .8] }); P.ry = .35; party(t('seconds', { n: num(sec) })); await wait(1.9); end();
}

// ---------- listen and play it back ----------
async function music(s) {
  const P = S.player, { fx } = env(), here = S.place; await start(s.x, s.z - 1.55, 0); park(s.x + 1.3, s.z - 1.1, s.x, s.z); P.pose = 'crouch'; wideShot(s.x, s.z - .5, .9, 2, 3.9, .3, 44); toast(t('t_music'), 2600, true); const seq = [], items = [1, 2, 3, 4].map(n => ({ label: num(n), color: `#${DRUMS[n - 1].toString(16)}` })), pads = lit => setUI({ pads: { items, lit } }), hit = i => { playNote([0, 2, 3, 5][i], 1); playDrum(i % 2 ? 't' : 'D'); const m = s.pads[i]; fx.spark(v.set(s.x + m.position.x, .5, s.z - .9), 5); m.scale.y = .7; void wait(.16).then(() => { m.scale.y = 1; }); }; let n = 0; pads(-1); await wait(1.5);
  for (let tries = 3; n < 6 && tries > 0;) {
    while (seq.length < n + 2) seq.push(Math.random() * 4 | 0); setTask('t_music', `${n}/6`); for (const i of seq) { pads(i); hit(i); await wait(.42); pads(-1); await wait(.14); } pads(-2); let ok = true;
    for (const i of seq) { input.pad = -1; await until(() => input.pad >= 0 || S.place !== here); if (S.place !== here) return; const got = input.pad; hit(got); if (got !== i) { ok = false; break; } }
    pads(-1); await wait(.5); if (ok) { n++; toast(t('good'), 700); } else { tries--; toast(t('miss'), 900, true); play('land'); } await wait(.7);
  }
  if (S.place !== here) return; record('music', n); setUI({ pads: null }); party(`${num(n)}/${num(6)}`); await wait(1.7); end();
}

// ---------- a market stall ----------
const FRUIT = ['🍊', '🍌', '🍎', '🥬'];
async function market(s) {
  const P = S.player, here = S.place; await start(s.x, s.z + .75, Math.PI); park(s.x + .1, s.z - 1.3, s.x, s.z); wideShot(s.x, s.z - .2, 1.1, 1.95, 4.4, .75, 44); toast(t('t_market'), 2600, true); let served = 0;
  for (let k = 0; k < 4; k++) {
    const order = [0, 0, 0, 0], kinds = [0, 1, 2, 3].sort(() => Math.random() - .5).slice(0, Math.min(3, 1 + (k + 1 >> 1) + (k > 2 ? 1 : 0))); for (const i of kinds) order[i] = 1 + Math.floor(Math.random() * 4); const wish = kinds.map(i => `${FRUIT[i]} × ${num(order[i])}`).join('   '), have = [0, 0, 0, 0], pads = (lit = -2) => setUI({ pads: { lit, wish, items: FRUIT.map((icon, i) => ({ icon, label: num(have[i]) })) } }); setTask('t_market', `${k}/4`); pads(); input.pad = -1;
    for (; ;) { await until(() => input.pad >= 0 || S.place !== here); if (S.place !== here) return; const i = input.pad; input.pad = -1; have[i]++; play('pop'); P.act = 1; P.pose = 'give'; pads(i); await wait(.14); pads(); if (have[i] > order[i]) { toast(t('miss'), 900, true); play('land'); have.fill(0); await wait(.5); pads(); continue; } if (have.every((n, j) => n === order[j])) break; }
    served++; play('flower'); toast(t('good'), 800); setTask('t_market', `${served}/4`); await wait(.8);
  }
  setUI({ pads: null }); record('market', served); P.ry = .3; party(t('good')); await wait(1.7); end();
}

// ---------- a tree that is still there next time ----------
function grow(place, s, k = 1) { const g = new THREE.Group(); g.position.set(s.x, 0, s.z); solid(g, [['tube', 0, 0, 0, .8, .05, .8, 0x8a5230], ['tube', 0, 0, 0, .2, 1.3, .2, 0x7a4a28], ['ball', 0, 1, 0, 1.7, 1.3, 1.7, 0x4a9640], ['ball', .35, 1.6, .15, 1.1, .95, 1.1, 0x5fae4e], ['ball', -.35, 1.7, -.1, 1.15, 1, 1.15, 0x57a344]]); g.scale.setScalar(k); place.group.add(g); place.circles.push([s.x, s.z, .35]); return g; }
async function tree(s) {
  const P = S.player, { fx, world } = env(), here = S.place; await start(s.x + .15, s.z + 1.1, Math.PI); P.pose = 'crouch'; park(s.x + 1.2, s.z + .2, s.x, s.z); wideShot(s.x, s.z, -1.6, 1.7, 3.5, .7, 44); toast(t('t_sapling'), 2400, true); const g = s.g;
  for (let i = 0; i < 3; i++) { setTask('t_sapling', `${i}/6`); await press('v_dig'); if (S.place !== here) return; play('land'); fx.dust(s.x, .1, s.z, 12, 1); P.pose = 'give'; await wait(.25); P.pose = 'crouch'; }
  setTask('t_sapling', '3/6'); await press('v_plant'); if (S.place !== here) return; play('pop'); const young = solid(g, [['tube', 0, .04, 0, .05, .4, .05, 0x7a4a28], ['ball', 0, .34, 0, .3, .3, .3, 0x5fae4e]]); await tween(.3, k => young.scale.setScalar(.2 + .8 * k));
  for (let i = 0; i < 2; i++) { setTask('t_sapling', `${4 + i}/6`); await press('v_water'); if (S.place !== here) return; play('splash'); fx.splash(v.set(s.x, .7, s.z), 26, .6); await wait(.3); }
  setTask('t_sapling', '6/6'); young.removeFromParent(); const big = grow(world, s, .2); P.pose = 'cheer'; await tween(1.4, k => big.scale.setScalar(.2 + .8 * k)); planted(s.name); S.place.spots.splice(S.place.spots.indexOf(s), 1); party(t('x_grown'), 50); await wait(2.4); if (S.place === here) { end(); toast(t('x_grown'), 2200, true); }
}
