import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ui, setUI } from '../store';
import { store } from '../storage';
import { STAGES, HOURS, chapterIndex } from '../chapters';
import { physics } from '../physics/bridge';
import { lagori } from '../physics/lagoriGame';
import { visitors } from './visitors.js';
import { live } from '../online/hooks';
import { Place, START } from './place.js';
import { Things } from './things.js';
import { MODELS } from '../world/models';
import { COUNTRIES, country, countryName, snowy } from '../world/countries';
import { dayNumber, hourOf, worldDate } from '../world/calendar';
import { greeting } from '../world/styles';
import { w } from '../world/words';
import { speak, hush as stopSpeaking } from '../companion/speech';
import { REGIONS } from './regions.js';
import * as L from './layout.js';
import { t, setLang, lang, personName } from './i18n.js';
import { startAudio, play, setMuted, isMuted, setNight, setScale, setStyle, setVolumes, hush } from './audio.js';
import { G, Post, Mirror, TEX, loadTextures } from './engine.js';
import { Actor, Beast } from './actor.js';
import { World, Sky, Particles, prepare } from './world.js';
import { $, input, initInput, axis, setTask, setAct, toast, hideToast, setControls, retell } from './ui.js';
import { GAMES } from './games.js';
import { outfit, wear } from './wardrobe.js';
import { clearYard, furnish } from './home.js';
import { playSpots, view } from './fun.js';
import { bringRide, dropRide, getOff, parkRides, RIDES, stepRide } from './rides.js';
import { make } from './make.js';
import { SPOTS as YARD } from '../world/home';
import { met as hasMet, mine, visited } from '../kid/treasures';
import { neighbours, stepFolk, nearby, spotMarks, groupShot, rainChapter, frondRide, pondPlay, SPOT, Rain } from './life.js';

const DBG = window.MITTI_DEBUG || {}, V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp;
/** Tells the browser tests what the game is busy with, so that a stall can be traced. */
const mark = DBG.marks ? s => console.debug('mitti', s) : () => { };
export { store };

/** @type {import('../types').GameState} */
export const S = { mode: 'load', hour: 0, hourTo: 0, scale: 1, t: 0, actors: [], follow: [], gold: new Set(), best: 0, stage: 0, target: null, cam: null, yaw: 0, pitch: .30, dist: 4.3, jobs: [] };
let r, scene, cam, post, sky, world, geo, chars, fx, marker, spot, marks, mirror;
const cp = new V3(0, 3, 8), ct = new V3(), want = new V3(), look = new V3(), tmp = new V3(), tmp2 = new V3();
let fovTo = 50, camK = 5, focus = [7, 26, .8];

// ---------- async helpers driven by game time ----------
export const wait = s => new Promise(res => S.jobs.push({ t: s, res }));
export const until = f => new Promise(res => S.jobs.push({ f, res }));
export const tween = (s, f) => { let a = 0; return until(dt => { a = Math.min(1, a + dt / s); f(a * a * (3 - 2 * a)); return a >= 1; }); };
export const press = k => { setAct(k); input.act = false; return until(() => { setAct(k); if (input.act) { input.act = false; return true; } }).then(() => setAct(null)); };
const say = (actor, key, who) => new Promise(res => {
  const s = t(key), g = [...new (Intl.Segmenter || class { segment(q) { return [...q].map(segment => ({ segment })); } })(lang(), { granularity: 'grapheme' }).segment(s)].map(x => x.segment); let n = 0, shown = 0, done = false; const voice = actor.kid ? 420 : actor.kind === 'gpa' ? 150 : 270; play('voice', voice);
  const put = line => { if (ui().talk) setUI({ talk: { who, line } }); };
  setUI({ hud: false, talk: { who, line: '' }, advance: () => { if (n < g.length) { n = g.length; done = true; put(s); return; } play('tap'); setUI({ talk: null, advance: null, hud: true }); res(); } });
  until(dt => { if (done) return true; n = Math.min(g.length, n + dt * 34); if ((n | 0) !== shown) { shown = n | 0; put(g.slice(0, shown).join('')); } if (n < g.length) { actor.talk = .15; if (Math.random() < dt * 8) play('voice', voice + 10); } return n >= g.length; });
});
export async function dialog(actor, lines, who, sit) {
  const P = S.player, old = actor.pose, op = P.pose; S.busy = true; setAct(null); P.speed = 0; actor.look = P.headPos(); P.look = actor.headPos(); if (!sit) { P.face(actor.pos.x, actor.pos.z); const a = Math.atan2(P.pos.x - actor.pos.x, P.pos.z - actor.pos.z); await until(dt => { let d = a - actor.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); actor.ry += d * Math.min(1, dt * 7); return Math.abs(d) < .1; }); }
  actor.pose = sit ? 'sitTalk' : 'talk'; for (const k of lines) { closeUp(actor); await say(actor, k, who); } actor.pose = old === 'wave' ? 'idle' : old; P.pose = op; actor.look = P.look = null; S.cam = null; S.busy = false;
}
function closeUp(a) {
  const h = a.headPos(new V3()), P = S.player.pos; let an = Math.atan2(P.x - h.x, P.z - h.z); const d = a.kid ? 1.62 : 1.85, sd = .42; let best = an + sd; for (const o of [sd, -sd, .9, -.9]) { const x = h.x + Math.sin(an + o) * d, z = h.z + Math.cos(an + o) * d; if (!world.inBox(x, z, h.y, .15)) { best = an + o; break; } }
  const c = new V3(h.x + Math.sin(best) * d, h.y + .06, h.z + Math.cos(best) * d), T = new V3(h.x, h.y - .20, h.z); S.cam = { p: c, t: T, f: 34, k: 4.2, foc: [d + .4, 9, 1] };
}
// Walk to a target, then press the action button.
export function goAndDo(task, targets, act, rad = 1.5, n = '') {
  setTask(S.taskKey = task, S.taskN = n); const list = [].concat(targets); S.targets = list; input.act = false;
  return until(() => { if (S.side || S.busy) { S.target = null; return false; } const P = S.player.pos; let b = null, bd = 1e9; for (const q of list) { const p = q.pos || q, d = Math.hypot(P.x - p.x, P.z - p.z); if (d < bd) { bd = d; b = q; } } S.target = b; const ok = bd < (b.rad || rad); S.near = ok; setAct(ok ? act : null); if (ok && input.act) { input.act = false; S.hit = b; return true; } const q = ok ? null : nearby(); if (q) { setAct(q.act); if (input.act) { input.act = false; S.target = null; q.run(); } } input.act = false; }).then(() => { setAct(null); S.target = null; S.near = false; play('pop'); return S.hit; });
}
// Keep a small photograph of this moment for the album.
export const keep = id => { S.snap = id; play('shutter'); setTimeout(() => toast(t('kept'), 1300, true), 650); };
export const fade = to => { const a = post.u.fade.value; return tween(.45, k => { post.u.fade.value = a + (to - a) * k; }); };
export const slowmo = async (s = .9, k = .22) => { S.scale = k; await wait(s * k); S.scale = 1; };
export const shot = (p, tt, o = {}) => { if (o.cut) S.cut = true; S.cam = { p: p.clone ? p.clone() : p, t: tt, f: o.f || 46, k: o.k || 4, foc: o.foc || [8, 26, .7] }; };
export const env = () => ({ world, scene, fx, cam, geo, r, addActor });
export const project = v => { tmp.copy(v).project(cam); return [(tmp.x * .5 + .5) * innerWidth, (-tmp.y * .5 + .5) * innerHeight, tmp.z < 1]; };
const setHour = h => { S.hourTo = h; };
const hold = (a, name, s, bone, p, ro = [0, 0, 0]) => { const o = new THREE.Mesh(geo[name], world.prop); o.castShadow = true; o.scale.setScalar(s); o.position.set(...p); o.rotation.set(...ro); a.b[bone].add(o); return o; };

// ---------- people ----------
function addActor(kind, look, x, z, ry, opt) { const a = new Actor(chars[kind], kind, look, opt); a.pos.set(x, 0, z); a.ry = ry; world.group.add(a.obj); S.actors.push(a); return a; }
function buildWorld(id) {
  S.things?.clear(); S.place = S.friend = null; if (S.things) S.things.lying = S.things.snowTo = 0; if (ui().place) setUI({ place: null }); const R = REGIONS.find(x => x.id === id); S.region = R; if (world) { clearYard(world); world.dispose(); } S.actors = []; S.follow = []; S.trail = null;
  world = new World(scene, geo, chars, R, S.hq); scene.fog.color.set(0xffffff); sky.set(S.hour, world.water.material); setScale(id); furnish(world, mine().home);
  makePlayer(); S.amma = addActor('amma', R.amma, L.AMMA.x, L.AMMA.z, .1); S.granny = addActor('granny', R.granny, -3.1, -4.45, .1); S.granny.pose = 'sit'; S.granny.pos.y = -.26; S.gpa = addActor('gpa', R.gpa, L.CART.x + 1.95, L.CART.z - 1.1, 1.9);
  const skins = [0xb27b55, 0xc9966f, 0xa2704c], alt = [[0x3f6f9c, 0x2f6b45, 0x2f5578], [0xe8a13a, 0x9a2f6b, 0x2f8f6a], [0xe2a922, 0x9c2b36, 0xc98f18]];
  S.friends = R.friends.map((n, i) => { const g = R.fsex[i] === 'g', c = alt[i], base = g ? R.girl : R.boy, f = addActor(g ? 'girl' : 'boy', { top: c[0], bottom: c[1], trim: c[2], pat: g ? base.pat : [[2, 0, 0], 0, [0, 0, 0]][i] }, ...L.FRIENDS[i], { skin: skins[i], scale: [.97, .95, 1.04][i], hide: g ? base.hide : [1, 2, 3] }); f.name = n; f.home = L.FRIENDS[i]; f.pose = 'wave'; return f; });
  neighbours((kind, look, x, z, ry, o) => addActor(kind, look, x, z, ry, o), R);
  S.dog = new Beast(chars.dog, 'dog'); S.dog.pos.set(-1.4, 0, -2.6); S.dog.ry = .5; world.group.add(S.dog.obj);
}
visitors.connect((kind, look, opt) => addActor(kind, look, 0, 0, 0, opt), a => { a.obj.removeFromParent(); a.mesh.material.dispose(); S.actors = S.actors.filter(o => o !== a); }, () => S.region);
function makePlayer() { const R = S.region, k = S.who; if (S.player) { S.player.obj.removeFromParent(); S.actors = S.actors.filter(a => a !== S.player); } const d = outfit(R[k], mine().look), p = S.player = addActor(k, d.look, .1, -2.6, 0, d.skin && { skin: d.skin }); wear(p, mine().look); S.vy = 0; return p; }
function join(f, quick) { f.pose = 'idle'; f.following = true; if (!S.follow.includes(f)) S.follow.push(f); if (quick) f.pos.set(S.player.pos.x + (Math.random() - .5) * 2, 0, S.player.pos.z - 1 - S.follow.length * .7); }

// ---------- the day ----------
const DAY = {
  async water(first) {
    const P = S.player, A = S.amma; A.pose = 'wave'; await goAndDo('t_amma', A, 'a_talk', 1.9); await dialog(A, ['d_wake', 'd_water'], t('amma'));
    const pot = hold(P, 'pot', .82, 'head', [0, .165, -.01]); P.carry = 'carryHead'; play('pop'); await goAndDo('t_well', { x: L.WELL.x, z: L.WELL.z, y: 1.6, rad: 2.3 }, 'a_draw'); await drawWater(P, pot); await goAndDo('t_back', A, 'a_give', 1.9);
    P.carry = null; pot.removeFromParent(); const p2 = world.put('pot', A.pos.x + .85, A.pos.z - .15, 0, .9); fx.splash(tmp2.set(p2.position.x, .4, p2.position.z), 14, .5); play('splash'); fx.hearts(A.headPos(tmp2), 14); play('win'); navigator.vibrate?.(30); await dialog(A, ['d_thanks', 'd_cow'], t('amma'));
  },
  async cow() {
    const P = S.player, C = world.cow; await goAndDo('t_hay', { x: L.HAY.x + 1.6, z: L.HAY.z + 1, y: 1.2, rad: 1.9 }, 'a_take'); const b = hold(P, 'bundle', .62, 'spine', [0, .16, .24]); P.carry = 'carry'; fx.dust(P.pos.x, .4, P.pos.z, 8, .8);
    const mx = C.pos.x + Math.sin(C.ry) * 1.7, mz = C.pos.z + Math.cos(C.ry) * 1.7; await goAndDo('t_cow', { x: mx, z: mz, y: 2.0, rad: 1.7 }, 'a_feed'); S.busy = true; P.carry = null; await walkTo(P, mx + Math.cos(C.ry) * .35, mz - Math.sin(C.ry) * .35, .9); P.face(C.pos.x, C.pos.z); b.removeFromParent(); const f = world.put('bundle', C.pos.x + Math.sin(C.ry) * 1.42, C.pos.z + Math.cos(C.ry) * 1.42, C.ry, .7);
    const n = tmp2.set(C.pos.x + Math.sin(C.ry) * 1.1, 1.0, C.pos.z + Math.cos(C.ry) * 1.1).clone(), sx = Math.cos(C.ry), sz = -Math.sin(C.ry); shot(new V3(n.x + sx * 2.7 + Math.sin(C.ry) * 1.3, 1.45, n.z + sz * 2.7 + Math.cos(C.ry) * 1.3), n, { f: 42, foc: [3.6, 10, 1] }); C.eat = 4.4; P.pose = 'give'; play('moo'); await wait(1); play('bell'); for (let i = 0; i < 4; i++) { f.scale.multiplyScalar(.8); fx.dust(f.position.x, .25, f.position.z, 3, .5); await wait(.6); } f.visible = false; P.pose = 'idle'; await press('a_pet'); P.pose = 'give'; fx.hearts(n.clone().setY(1.6), 20); play('moo'); play('win'); S.dog.happy = 3; await wait(.7); keep('cow'); await wait(1.5); P.pose = 'idle'; S.cam = null; S.busy = false;
  },
  async friends() {
    let left = S.friends.slice(); while (left.length) { const f = await goAndDo('t_friends', left, 'a_talk', 1.9, `${3 - left.length}/3`); const i = S.friends.indexOf(f); await dialog(f, ['d_f' + (i + 1)], personName(f.name)); if (i === 0) { const w = tmp2.set(L.POND.x + 3.4, -.25, L.POND.z - 1.6).clone(); fx.splash(w, 16, .7); world.ripple(w.x, w.z); play('splash'); } left = left.filter(x => x !== f); join(f); f.cheer = 1.4; play('giggle'); fx.hearts(f.headPos(tmp2), 8); }
    await groupShot('friends');
  },
  async frond() { const f = S.friends[2]; await goAndDo('t_frond', { ...SPOT.frond, y: 1.5 }, 'a_talk'); await dialog(f, ['d_frond'], personName(f.name)); await frondRide(); },
  async pond() { const f = S.friends[0]; await goAndDo('t_pond', { ...SPOT.pond, y: 1.4 }, 'a_talk'); await dialog(f, ['d_pond'], personName(f.name)); await pondPlay(); },
  async marbles() { await toGreen('t_marbles', 1, 'd_marbles'); await GAMES.marbles(); },
  async gilli() { await toGreen('t_gilli', 0, 'd_gilli'); await GAMES.gilli(); },
  async lagori() { await toGreen('t_lagori', 2, 'd_lagori'); await lagori(); },
  async hide() { await toGreen('t_hide', 1, 'd_hide'); await GAMES.hide(); },
  async rain() { await rainChapter(); },
  async kite() { await toGreen('t_kite', 2, 'd_kite'); await GAMES.kite(); },
  async story() {
    const P = S.player, g = S.granny, B = L.BANYAN; seatGranny(); S.amma.pos.set(1.4, 0, 14.4); S.amma.ry = Math.PI * .85; if (!S.resumed) { S.amma.pos.set(P.pos.x + 2.4, 0, P.pos.z - .6); world.collide(S.amma.pos); await dialog(S.amma, ['d_evening'], t('amma')); }
    S.amma.following = true; S.follow.push(S.amma); await goAndDo('t_tree', { x: -.2, z: B.z - 2.9, y: 2.2, rad: 2.2 }, 'a_sit'); S.busy = true; setTask(''); setHour(3); await tween(.6, k => post.u.fade.value = k);
    const seat = (a, an, face = an) => { a.following = false; a.pose = 'sit'; a.pos.set(B.x + Math.sin(an) * 2.22, .02 + (a.kid ? .06 : -.20), B.z + Math.cos(an) * 2.22); a.ry = face; a.speed = 0; a.look = null; }; S.follow = []; seat(g, Math.PI); seat(P, Math.PI - .34, Math.PI - .1); S.friends.forEach((f, i) => seat(f, Math.PI + [-.62, .30, .58][i], Math.PI + [-.3, .1, .3][i])); seat(S.amma, Math.PI + .95, Math.PI + .5); S.dog.pos.set(.1, 0, B.z - 3.5); S.dog.ry = 2.5; S.dogStay = true; S.hour = Math.max(S.hour, 2.75); const gh = g.headPos(new V3()); [P, ...S.friends, S.amma].forEach(a => a.look = gh); g.look = P.headPos(new V3());
    const wide = new V3(1.1, 1.25, B.z - 7.2), wt = new V3(.1, 1.15, B.z - 2.2); cp.copy(wide); ct.copy(wt); shot(wide, wt, { f: 48, k: 1.2, foc: [8, 30, .5] }); await tween(1.2, k => post.u.fade.value = 1 - k); await wait(1);
    const near = { p: new V3(gh.x + .30, gh.y + .05, gh.z - 1.95), t: new V3(gh.x + .05, gh.y - .22, gh.z), f: 36, k: 2.2, foc: [2.3, 8, 1] }, two = { p: new V3(1.55, 1.35, B.z - 5.0), t: new V3(.25, .85, B.z - 2.2), f: 40, k: 1.4, foc: [4, 14, .8] }, sk = { p: new V3(.3, 1.0, B.z - 6.8), t: new V3(-3.6, 5.0, B.z - 16), f: 58, k: .9, foc: [60, 90, 0] }; g.pose = 'sitTalk';
    for (const [k, c] of [['s1', near], ['s2', sk], ['s3', near], ['s4', two], ['s5', near], ['s6', sk]]) { S.cam = c; if (k === 's2' || k === 's6') { for (const f of [P, ...S.friends]) f.look = new V3(-3, 9, B.z - 12); } else [P, ...S.friends].forEach(a => a.look = gh); if (k === 's5') fx.hearts(gh, 6); await say(g, k, t('granny')); }
    g.pose = 'sit'; S.cam = { p: new V3(.9, 2.2, B.z - 8.4), t: new V3(.1, -.35, B.z - 2.2), f: 54, k: .9, foc: [12, 30, .4] }; play('win'); await wait(1.7); keep('story'); await wait(1.4); finish();
  },
};
function seatGranny() { const g = S.granny, B = L.BANYAN; g.pose = 'sit'; g.pos.set(B.x, -.18, B.z - 2.22); g.ry = Math.PI; }
async function toGreen(task, i, line) { const f = S.friends[i]; await goAndDo(task, { x: L.GREEN.x, z: L.GREEN.z, y: 1.9, rad: 2.6 }, 'a_play'); if (Math.hypot(f.pos.x - S.player.pos.x, f.pos.z - S.player.pos.z) > 3) { f.pos.set(S.player.pos.x + 1.3, 0, S.player.pos.z + .6); } f.following = false; await dialog(f, [line], personName(f.name)); }
export async function walkTo(a, x, z, tm = 1.4) { const sx = a.pos.x, sz = a.pos.z, d = Math.hypot(x - sx, z - sz); if (d > .1) { a.speed = Math.min(4, d / tm); await until(dt => { a.face(x, z, Math.min(1, dt * 9)); const q = Math.hypot(x - a.pos.x, z - a.pos.z), s = Math.max(1.4, d / tm) * dt; if (q <= s) { a.pos.x = x; a.pos.z = z; return true; } a.pos.x += (x - a.pos.x) / q * s; a.pos.z += (z - a.pos.z) / q * s; }); a.speed = 0; } }
async function drawWater(P, pot) {
  S.busy = true; P.carry = null; const W = L.WELL, a = Math.atan2(P.pos.x - W.x, P.pos.z - W.z), x = W.x + Math.sin(a) * 1.75, z = W.z + Math.cos(a) * 1.75; await walkTo(P, x, z, .7); P.face(W.x, W.z); pot.removeFromParent(); const pp = world.put('pot', x + Math.cos(a) * .55, z - Math.sin(a) * .55, 0, .82);
  shot(new V3(x + Math.sin(a) * 1.7 + Math.cos(a) * 1.9, 2.45, z + Math.cos(a) * 1.7 - Math.sin(a) * 1.9), new V3(W.x + Math.sin(a) * 1.35, .72, W.z + Math.cos(a) * 1.35), { f: 62, foc: [5, 14, .8] }); world.bucket.visible = world.rope.visible = true; P.pose = 'pull'; P.act = 0; let by = .3; const set = y => { by = y; world.bucket.position.y = y; world.rope.scale.y = Math.max(.1, 2.05 - y - .25); }; set(1.1); await tween(.9, k => set(1.1 - k * 1.9)); play('splash'); fx.splash(tmp2.set(W.x, .75, W.z), 14, .4); setTask('t_pull', '0/5');
  for (let i = 0; i < 5; i++) { await press('a_pull'); play('creak'); const y0 = by; P.act = 1; await tween(.34, k => set(y0 + .42 * k)); P.act = 0; if (i > 1) fx.splash(tmp2.set(W.x, by, W.z), 5, .3); setTask('t_pull', `${i + 1}/5`); }
  await tween(.5, k => { const k2 = Math.sin(k * Math.PI) * .25; world.bucket.position.set(W.x + (pp.position.x - W.x) * k, by - .35 * k + k2, W.z + (pp.position.z - W.z) * k); world.bucket.rotation.x = k * 1.2; world.rope.visible = false; }); play('splash'); fx.splash(tmp2.set(pp.position.x, .5, pp.position.z), 34); toast(t('good')); await wait(.25); keep('water'); await wait(1); world.bucket.visible = false; world.bucket.rotation.x = 0; world.bucket.position.set(W.x, .9, W.z); pp.removeFromParent(); P.b.head.add(pot); P.pose = 'idle'; P.carry = 'carryHead'; P.wet = 1; S.cam = null; S.busy = false;
}
async function runFrom(i) {
  S.free = false; const my = S.run = Symbol(); for (; i < STAGES.length; i++) { S.stage = i; setHour(HOURS[i]); store.set('save', { v: 3, at: STAGES[i], stage: i, region: S.region.id, who: S.who, gold: [...S.gold], best: S.best }); await DAY[STAGES[i]](); S.resumed = false; if (S.run !== my) return; }
}
async function roam() {
  const my = S.run = Symbol(); S.free = true; S.stage = 99; S.target = null; seatGranny();
  while (S.run === my) { let q; const idle = () => S.place ? S.place.title() : 't_free'; setTask(S.taskKey = idle(), S.taskN = ''); await until(dt => { if (S.place) { S.target = S.busy ? null : S.place.goal(); if ((S.place.sparkle -= dt) < 0) { S.place.sparkle = 40; S.things.fireworks(S.player.pos, 2); } } if (S.busy || S.side) return false; q = nearby(); setAct(q ? q.act : null); setTask(q && q.task ? q.task : idle()); if (q && input.act) { input.act = false; return true; } input.act = false; }); setAct(null); await q.run(); }
}
function finish() { S.run = null; store.set('save', null); S.mode = 'end'; setUI({ phase: 'end', hud: false, best: S.best, marigolds: S.gold.size }); }

// ---------- opening flight, title ----------
export async function begin(resume, free) {
  startAudio(); setNight(0); play('win'); S.mode = 'fly'; setUI({ phase: 'fly', free: !!free, hour: '0' }); S.gold = new Set(resume ? resume.gold : []); S.best = resume ? resume.best : 0; world.gold.forEach((g, i) => { g.visible = !S.gold.has(i); }); goldUI(); const i = resume ? resume.stage : 0; S.resumed = !!resume; S.hour = S.hourTo = HOURS[i]; sky.set(S.hour, world.water.material); store.set('set', { region: S.region.id, lang: lang(), who: S.who });
  S.player.pos.set(.1, 0, -2.2); S.player.ry = 0; S.player.pose = 'idle'; S.player.look = null; S.trail = null; if (i > 2 || free) S.friends.forEach(f => join(f, true)); if (i > 2) { S.player.pos.set(6, 0, 13); S.friends.forEach((f, k) => f.pos.set(5 - k * .8, 0, 12 - k * .5)); }
  if (!resume && !free) {
    const pts = [[26, 17, 46], [-8, 10, 32], [-30, 7, 16], [-17, 5, 2], [-4, 4.2, 5], [1.2, 2.4, 1.8]].map(p => new V3(...p)), tg = [[0, 2, 8], [-10, 1, 12], [-16, 0, 9], [-3, 1, -4], [0, 1.4, -8], [.3, 1.0, -3]].map(p => new V3(...p)), C = new THREE.CatmullRomCurve3(pts), D = new THREE.CatmullRomCurve3(tg); let skip = false; setUI({ skip: () => { skip = true; } }); let a = 0; const c = { p: new V3(), t: new V3(), f: 52, k: 60, foc: [30, 90, .55] }; C.getPoint(0, cp); D.getPoint(0, ct); S.cam = c; play('whoosh');
    await until(dt => { a = Math.min(1, a + dt / 13); const e = a * a * (3 - 2 * a) * .5 + a * .5; C.getPoint(e, c.p); D.getPoint(e, c.t); return a >= 1 || skip; }); setUI({ skip: null }); S.cam = null;
  } else { S.cam = null; }
  S.yaw = 0; S.pitch = .28; S.mode = 'play'; setUI({ phase: 'play', hud: true }); S.busy = false; if (free) { parkRides(); roam(); } else runFrom(i);
}
function goldUI() { setUI({ marigolds: S.gold.size }); }

// ---------- what the title screen, menus and album can ask for ----------
export const resume = () => { const s = store.get('save'); if (!s) return; s.stage = chapterIndex(s.at); if (S.region.id !== s.region || S.who !== s.who) { S.who = s.who; buildWorld(s.region); titlePose(); setUI({ region: s.region, who: s.who }); } begin(s); };
export const chooseRegion = id => { startAudio(); play('tap'); const l = REGIONS.find(x => x.id === id).lang; setLang(l); buildWorld(id); titlePose(); setUI({ region: id, lang: l }); followTongue(); };
export const chooseLang = l => { startAudio(); play('tap'); setLang(l); setUI({ lang: l }); followTongue(); if (S.mode !== 'title') store.set('set', { region: S.region.id, lang: l, who: S.who }); retell(); };
export const chooseWho = w => { startAudio(); play('tap'); S.who = w; makePlayer(); titlePose(); setUI({ who: w }); };
export const toggleMute = () => { startAudio(); const m = !isMuted(); setMuted(m); store.set('mute', m); setUI({ muted: m }); };
export const choosePicture = k => { store.set('pic', k); S.lock = k !== 'auto'; S.q = { smooth: 1, fine: 3 }[k] ?? store.get('q') ?? 2; quality(); play('tap'); };
export const chooseVolume = (music, effects) => { setVolumes(music, effects); store.set('vol', [music, effects]); };
export const chooseHour = h => { S.rain.to = h === 'r' ? 1 : 0; if (h === 'r') S.rain.wet = Math.max(S.rain.wet, .3); else S.hour = S.hourTo = +h; if (h === 'r' && S.hourTo > 2) S.hour = S.hourTo = 1; sky.set(S.hour, world.water.material); setNight(G.uNight.value); setUI({ hour: h }); };
export const openTogether = () => { startAudio(); play('tap'); setUI({ together: true }); };
/** The online copy brought a story to continue. */
export const refreshResume = () => setUI({ canResume: (store.get('save')?.stage || 0) > 0 });
export const waveHand = () => { const P = S.player; if (S.mode !== 'play' || S.busy) return; play('tap'); P.wave = 2.2; };
/** The child's own pages. The look and the yard change before the child's eyes. */
export const openPanel = p => { startAudio(); play('tap'); setUI({ panel: p }); if (p === 'home') lookAtYard(0); };
export const closePanel = () => { play('tap'); setUI({ panel: null }); S.pick = null; S.yard = false; if (S.mode === 'title') { S.cam = null; S.player.ry = .12; } };
export const dressUp = behind => { if (S.mode !== 'title') return; makePlayer(); titlePose(); S.player.pose = 'idle'; if (behind) S.player.ry = 2.5; };
export const arrangeYard = () => { if (S.mode === 'title') furnish(world, mine().home); };
export const lookAtYard = i => { if (S.mode !== 'title') return; const [x, z] = YARD[i], port = innerHeight > innerWidth; S.yard = true; S.pick = { x, z, y: 2.2 }; const d = port ? 5.6 : 5.2; const at = view(x, z, -x * .09 * d, port ? 2.9 : 2.3, d), far = Math.hypot(x - at.x, z - at.z) || 1, side = port ? 0 : 2.5 / far; S.cam = { p: at, t: new V3(x - (z - at.z) * side, port ? -.9 : .3, z + (x - at.x) * side), f: port ? 54 : 42, k: 3, foc: [7, 40, .4] }; };
/** Shows the first lesson again. */
export const teach = () => { store.set('tour', null); setUI({ tour: 0 }); unpause(); };
export const openAlbum = () => { startAudio(); setUI({ album: true }); };
export const closeAlbum = () => { setUI({ album: false }); if (S.paused) hush(true); };
export const leave = () => { unpause(); toTitle(); };
/** Back button on Android: close what is open, else pause. False lets the app close. */
export const back = () => { if (ui().panel) { closePanel(); return true; } if (ui().exploring) { setUI({ exploring: false }); return true; } if (ui().together) { setUI({ together: false }); return true; } if (ui().album) { closeAlbum(); return true; } if (S.paused) { unpause(); return true; } if (S.mode === 'play' || S.mode === 'fly') { pause(); return true; } if (S.mode === 'end') { toTitle(); return true; } return false; };
function titlePose() { const P = S.player; P.pos.set(.05, 0, -.4); P.ry = .12; P.pose = 'wave'; S.dog.pos.set(-.75, 0, -.55); S.dog.ry = .5; S.poseT = 3.5; S.amma.pose = 'idle'; }
export function toTitle() { mark('to title'); live.leave?.(); S.mode = 'title'; S.run = null; S.jobs = []; S.moves = null; S.scale = 1; S.dist = 4.3; S.tick = S.side = S.talkTo = S.target = null; S.free = S.aimOn = false; input.jump = input.act = false; S.player.obj.rotation.x = 0; tidy(); $('count').style.opacity = 0; setControls(true); setAct(null); setTask(''); hideToast(); S.rain.clear(sky, null, 0); S.hour = S.hourTo = 0; S.busy = false; S.cam = null; S.dogStay = false; setUI({ phase: 'title', hud: false, talk: null, advance: null, skip: null, free: false, physics: false, canResume: (store.get('save')?.stage || 0) > 0 }); post.u.fade.value = 0; buildWorld(S.region.id); mark('village built'); sky.set(0, world.water.material); titlePose(); }

/** Puts away what a small game had on the screen. */
function tidy() { dropRide(); for (const k of ['ring', 'gauge']) $(k).style.display = 'none'; $('zone').style.display = $('needle').style.display = ''; S.hop = false; setUI({ pads: null }); }

// ---------- the wide world ----------
export const openExplore = () => { startAudio(); play('tap'); unpause(); setUI({ exploring: true }); };
export const chooseTongue = tag => { S.tongue = tag; store.set('tongue', tag); setUI({ tongue: tag }); };
/** The language of talking follows the language of the screens until the child picks another. */
export const followTongue = () => { if (!S.tongue) setUI({ tongue: lang() }); };
/** Goes to a village, a town or a city in any country, from the title or from free play. */
export async function travel(kind, code, guest) {
  const c = country(code); if (!c || S.mode === 'fly' || S.travelling || S.side && S.side !== 'race' || S.tick || S.aimOn || ui().physics || S.mode === 'play' && !S.free) return false; S.travelling = true; live.leave?.(); startAudio(); store.set('place', { kind, country: code }); setUI({ exploring: false }); unpause(); const first = S.mode !== 'play';
  let days, folks; try { [days, folks] = await Promise.all([import('../world/days'), import('../world/people')]); } catch (e) { S.travelling = false; throw e; }
  S.busy = true; S.moves = null; play('whoosh'); if (!first) await fade(1); else post.u.fade.value = 1; const bonus = visited(code);
  const now = worldDate(), party = days.celebration(now, code, lang()), person = folks.PEOPLE.find(p => p.id === guest) || folks.personOf(dayNumber(now), code), who = S.friends.find(f => f.following) || S.friends[1]; S.things.clear(); S.things.lying = snowy(c, now) ? .85 : 0; S.things.snowTo = 0; const old = world, dog = S.dog; dog.obj.removeFromParent(); const mate = who ? { kind: who.kind, name: who.name, look: S.region[who.kind === 'girl' ? 'girl' : 'boy'] } : S.mate; S.mate = mate; mark('travel ' + kind + code); old.dispose(); S.actors = []; S.follow = []; S.trail = null; S.folk = null; S.friends = []; S.target = null;
  tidy(); S.side = null; setControls(true); hideToast(); const p = world = new Place(scene, geo, c, kind, S.hq, true, person.parts); makePlayer(); S.player.pos.set(START.x, 0, START.z); S.player.ry = Math.PI; world.group.add(dog.obj); dog.pos.set(-1.4, 0, START.z + .6);
  const f = addActor(mate.kind, { ...mate.look, top: 0xe8a13a }, 1.3, START.z + .4, Math.PI, { skin: 0xc9966f, scale: .96, hide: mate.kind === 'girl' ? mate.look.hide : [1, 2, 3] }); f.name = mate.name; S.friends = [f]; join(f); S.friend = f;
  const locals = p.people.map(q => { const a = addActor(q.kind, q.look, q.x, q.z, q.ry, q.opt); a.ry = q.ry; if (q.line) p.walks.push({ a, line: q.line, leg: 1, rest: 0 }); return a; });
  const teller = locals[p.people.indexOf(p.guide)]; let heard = false; if (party.big) for (const [i, a] of locals.entries()) if (!p.people[i].line && a !== teller && i % 2) a.pose = 'dance';
  S.place = {
    kind, code, title: () => `${countryName(code, ui().tongue)} · ${new Intl.DateTimeFormat(ui().tongue, { day: 'numeric', month: 'long', year: 'numeric' }).format(worldDate())}`,
    person: person.id, spots: playSpots(p, kind, code), goal: () => teller && !heard ? { x: teller.pos.x, z: teller.pos.z, y: 2.3 } : null, sparkle: 30,
    near: at => { if (teller && Math.hypot(teller.pos.x - at.x, teller.pos.z - at.z) < 2) return { act: 'a_talk', run: async () => { heard = true; await meet(folks, person, teller); } }; const a = locals.find(o => Math.hypot(o.pos.x - at.x, o.pos.z - at.z) < 1.7); if (!a) return S.place.spots.find(s => Math.hypot(s.x - at.x, s.z - at.z) < s.rad) ?? null; return { act: 'a_talk', run: async () => { a.busy = true; const ry = a.ry; void speak(greeting(c.lang), c.lang); await dialog(a, [greeting(c.lang)], countryName(code, ui().tongue)); a.busy = false; a.ry = ry; a.pose = 'wave'; void wait(1.6).then(() => { a.pose = 'idle'; }); } }; },
  };
  S.free = true; S.stage = 99; S.yaw = 0; S.pitch = .2; S.cam = null; S.cut = true; S.dogStay = false; S.vy = 0; S.mode = 'play'; S.rain.clear(sky, null, 0); S.hour = S.hourTo = hourOf(now); sky.set(S.hour, world.water.material); setNight(G.uNight.value); setStyle(c.style); resize(); setUI({ phase: 'play', hud: true, free: true, place: { kind, country: code }, hour: '' });
  mark('place built'); if (first) { S.run = null; } S.jobs = []; setUI({ talk: null, advance: null }); setTask(''); S.busy = false; parkRides(code.charCodeAt(0) * 13 + code.charCodeAt(1) + kind.length); void roam(); await fade(0); S.travelling = false; toast(countryName(code, ui().tongue), 2600); S.things.fireworks(S.player.pos, party.big ? 9 : 4); setTimeout(() => { if (S.place?.code === code) toast(bonus ? t('g_bonus') : party.name, 3600, true); }, 2800); return true;
}
/** A neighbour tells the story of the person who works here, on the screen and aloud. */
async function meet(folks, person, teller) {
  const s = folks.story(person.id, lang()), who = folks.label('teller', s.lang), here = S.place;
  for (const line of s.lines) { void speak(line, s.lang); await dialog(teller, [line], who); if (S.place !== here) return; } stopSpeaking();
  const bonus = hasMet(person.id), met = mine().met; setUI({ met }); play('win'); fx.confetti(teller.headPos(tmp2), 50); if (S.friend) S.friend.cheer = 1.4; toast(`${s.name} · ${met.length}/${folks.PEOPLE.length}`, 2200, true); await wait(1.4); if (S.place !== here) return;
  if (await make(person.id, teller.pos) && bonus) toast(t('g_bonus'), 3600, true);
}
const TIME = { morning: 0, afternoon: 1.2, evening: 2.1, night: 3 };
let still; const move = (pose, s) => { clearTimeout(still); S.moves = null; const P = S.player, all = () => [P, ...S.follow]; for (const a of all()) a.pose = 'idle'; if (!pose) return; let left = s; S.moves = dt => { left -= dt; const stop = left <= 0 || P.speed > .6 && pose !== 'run' || S.busy || S.mode !== 'play'; if (pose === 'jump') { if (!P.air && Math.random() < dt * 5) input.jump = true; } else if (pose !== 'run') for (const a of all()) a.pose = pose === 'sit' && a !== P ? 'idle' : pose; if (stop) { S.moves = null; input.run = 0; for (const a of all()) a.pose = 'idle'; } else input.run = pose === 'run' ? 1 : 0; }; };
/** Does one thing that the friend understood. Returns false when it cannot be done here. */
export async function act(a) {
  if (S.mode !== 'play' || !S.free) return false; const P = S.player, here = ui().place;
  switch (a.do) {
    case 'place': return travel(a.kind, here?.country || 'IN');
    case 'country': return travel(here?.kind || 'village', a.code);
    case 'time': chooseHour(String(TIME[a.time])); return true;
    case 'weather': S.things.snowTo = a.weather === 'snow' ? 1 : 0; S.rain.to = a.weather === 'rain' ? 1 : 0; if (a.weather === 'rain') { S.rain.wet = Math.max(S.rain.wet, .3); if (S.hourTo > 2.5) S.hour = S.hourTo = 1.5; } if (a.weather === 'clear' && S.hourTo > 2.4) S.hour = S.hourTo = 1; sky.set(S.hour, world.water.material); setNight(G.uNight.value); return true;
    case 'move': if (S.ride) { if (a.move !== 'stop') return false; void getOff(); return true; } if (a.move === 'wave') { P.wave = 2.4; return true; } move(a.move === 'stop' ? null : a.move, { dance: 9, jump: 4, sit: 20, run: 5 }[a.move]); return true;
    case 'bring': if (RIDES.includes(a.thing) && bringRide(a.thing)) return true; if (!MODELS[a.thing] && a.thing !== 'fireworks') return false; if (a.thing === 'fireworks') { if (S.hourTo < 2) chooseHour('3'); S.things.fireworks(P.pos); return true; } return place3d(MODELS[a.thing], a.thing);
    case 'build': return place3d(a.parts, '');
    case 'clear': S.things.clear(); play('pop'); return true;
    case 'language': chooseTongue(a.tag); return true;
  }
  return false;
}
function place3d(parts, name) { const i = S.things.add(parts, S.player, world, name); if (!i) return false; play('pop'); fx.confetti(tmp2.set(i.x, i.h * .6, i.z), 40); return true; }
/** The friend beside the child moves their mouth while speaking. */
export const friendTalks = on => { const f = S.friend || S.friends?.find(o => o.following) || S.friends?.[0]; if (f) { f.talk = on ? 60 : 0; f.look = on ? S.player.headPos() : null; } };

// ---------- pause, settings, album ----------
export function pause() { if (S.mode !== 'play' && S.mode !== 'fly' || S.paused) return; play('tap'); S.paused = true; input.x = input.y = 0; input.held = false; setUI({ paused: true }); hush(true); }
export function unpause() { S.paused = false; last = performance.now(); setUI({ paused: false }); hush(false); }

// ---------- per frame ----------
/** Marigolds are picked by walking or riding over them. */
function gather() { const P = S.player; world.gold.forEach((g, i) => { if (g.visible && Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z) < .85) { g.visible = false; S.gold.add(i); goldUI(); play('flower'); fx.spark(tmp2.copy(g.position).setY(.6), 18); $('gold').classList.remove('hit'); void $('gold').offsetWidth; $('gold').classList.add('hit'); toast(`${S.gold.size}/12`, 900, true); const sv = store.get('save'); if (sv) store.set('save', { ...sv, gold: [...S.gold] }); } }); }
function stepPlayer(dt) {
  if (S.ride) { stepRide(dt, S.mode === 'play' && !S.busy); gather(); input.jump = false; G.uPlayer.value.copy(S.player.pos); return; }
  const P = S.player; const free = S.mode === 'play' && !S.busy; const [ix, iy] = free ? axis() : [0, 0], m = Math.hypot(ix, iy); if (!free && !S.keepSpeed) { if (S.mode !== 'play') P.speed = 0; }
  if (free) {
    const tv = m < .08 ? 0 : (m < .55 ? 1.7 : 4.3) * (P.carry === 'carryHead' ? .84 : 1); P.speed += (tv - P.speed) * Math.min(1, dt * 9); if (m > .08) { let d = Math.atan2(ix * Math.cos(S.yaw) + iy * Math.sin(S.yaw), -ix * Math.sin(S.yaw) + iy * Math.cos(S.yaw)) - P.ry; d = Math.atan2(Math.sin(d), Math.cos(d)); P.ry += d * Math.min(1, dt * 11); const s = P.speed * dt; P.pos.x += Math.sin(P.ry) * s; P.pos.z += Math.cos(P.ry) * s; if (S.mode === 'play' && !input.dragT) { const back = Math.atan2(Math.sin(P.ry + Math.PI - S.yaw), Math.cos(P.ry + Math.PI - S.yaw)); S.yaw += back * Math.min(1, dt * .38) * (Math.abs(back) < 2.4 ? 1 : .15); } }
    P.wave = Math.max(0, (P.wave || 0) - dt); P.pose = P.carry || (P.cheer > 0 ? 'cheer' : P.wave > 0 ? 'wave' : 'idle'); P.cheer = Math.max(0, (P.cheer || 0) - dt); if (input.jump && P.pos.y <= world.ground_y(P.pos.x, P.pos.z, P.pos.y) + .02) { S.vy = 4.7; P.air = 1; play('jump'); fx.dust(P.pos.x, P.pos.y, P.pos.z, 4); }
    P.pos.y += S.vy * dt; S.vy -= 12.5 * dt; world.collide(P.pos); const gy = world.ground_y(P.pos.x, P.pos.z, P.pos.y); if (P.pos.y <= gy) { if (P.air && S.vy < -1) { play('land'); fx.dust(P.pos.x, gy, P.pos.z, 7); } P.pos.y = gy; S.vy = 0; P.air = 0; } else if (P.pos.y > gy + .05) P.air = 1;
    S.stepT = (S.stepT || 0) + P.speed * dt; if (!P.air && S.stepT > .95) { S.stepT = 0; play('step'); if (P.speed > 3) fx.dust(P.pos.x, P.pos.y, P.pos.z, 2, .8); if (P.carry === 'carryHead' && P.wet) fx.splash(P.headPos(tmp2).setY(P.pos.y + 1.5), 2, .3); }
    gather();
  } else if (S.mode === 'play' && P.pos.y > 0 && P.pose !== 'sit' && !S.hop) { P.pos.y = Math.max(0, P.pos.y - 3 * dt); P.air = 0; S.vy = 0; }
  if (P.hat) P.hat.visible = P.carry !== 'carryHead'; input.jump = false; G.uPlayer.value.copy(P.pos);
}
function stepFollow(dt) {
  const P = S.player.pos, T = S.trail = S.trail || [[P.x, P.z]]; const h = T[0]; if (Math.hypot(P.x - h[0], P.z - h[1]) > .25) { T.unshift([P.x, P.z]); if (T.length > 60) T.pop(); }
  const go = (a, x, z, stop, dog) => { const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); if (d > 16) { a.pos.x = x; a.pos.z = z; return; } let v = d > stop ? Math.min(5.2, 1.2 + d * 1.9) : 0; if (d < stop + .3) v *= .5; a.speed += (v - a.speed) * Math.min(1, dt * 7); if (a.speed > .08 && d > .05) { a.face(x, z, Math.min(1, dt * 9)); const s = Math.min(d, a.speed * dt); a.pos.x += dx / d * s; a.pos.z += dz / d * s; const y = a.pos.y; a.pos.y = 0; world.collide(a.pos, .2); a.pos.y = y; } else a.speed = 0; };
  let i = 0; for (const f of S.follow) { i++; if (!f.following) continue; const q = T[Math.min(T.length - 1, i * 4 + 1)]; const sd = (i % 2 ? 1 : -1) * .35; go(f, q[0] + sd, q[1] + sd * .5, .45); for (const o of S.follow) if (o !== f) { const dx = f.pos.x - o.pos.x, dz = f.pos.z - o.pos.z, d = Math.hypot(dx, dz); if (d < .62 && d > .001) { f.pos.x += dx / d * (.62 - d) * .5; f.pos.z += dz / d * (.62 - d) * .5; } } const dp = Math.hypot(f.pos.x - P.x, f.pos.z - P.z); if (dp < .6 && dp > .01) { f.pos.x += (f.pos.x - P.x) / dp * (.6 - dp); f.pos.z += (f.pos.z - P.z) / dp * (.6 - dp); } if (f.speed < .1 && !S.busy) f.face(P.x, P.z, dt * 2); f.cheer = Math.max(0, (f.cheer || 0) - dt); f.pose = f.cheer > 0 ? 'cheer' : 'idle'; }
  if (S.mode === 'play' && !S.dogStay) { const q = T[Math.min(T.length - 1, 6)], s = Math.sin(S.t * .3) * .8; go(S.dog, q[0] + s, q[1] - .5, .8, true); if (Math.random() < dt * .03) { play('bark'); S.dog.happy = 1.4; } }
}
function stepCamera(dt) {
  const P = S.player; const drag = Math.abs(input.lx) + Math.abs(input.ly) > 0; if (drag) input.dragT = 1.6; else input.dragT = Math.max(0, (input.dragT || 0) - dt);
  if (S.mode === 'title' && !S.yard) { const a = .10 + Math.sin(S.t * .25) * .16; want.set(P.pos.x + Math.sin(a) * 2.75, 1.05, P.pos.z + Math.cos(a) * 2.75); const port = innerHeight > innerWidth; look.set(P.pos.x + (port ? 0 : .55), port ? .56 : .8, P.pos.z); fovTo = port ? 44 : 34; camK = 3; focus = [3.2, 12, 1]; }
  else if (S.cam) { want.copy(S.cam.p); look.copy(S.cam.t); fovTo = S.cam.f; camK = S.cam.k; focus = S.cam.foc; }
  else {
    S.yaw -= input.lx * .0062; S.pitch = clamp(S.pitch + input.ly * .0045, .02, 1.05); let d = S.ride ? S.ride.K.far : S.dist; const h = P.pos.y + 1.05; look.set(P.pos.x, h + .12, P.pos.z); const cx = Math.sin(S.yaw) * Math.cos(S.pitch), cz = Math.cos(S.yaw) * Math.cos(S.pitch), cy = Math.sin(S.pitch); for (let q = .8; q <= d; q += .3) if (world.inBox(P.pos.x + cx * q, P.pos.z + cz * q, h + cy * q, .25) || world.inLeaf(P.pos.x + cx * q, P.pos.z + cz * q, h + cy * q + .1)) { d = Math.max(.9, q - .35); break; } S.dd = S.dd === undefined ? d : S.dd + (d - S.dd) * Math.min(1, dt * (d < S.dd ? 14 : 2.5)); want.set(P.pos.x + cx * S.dd, Math.max(.35, h + cy * S.dd + .1), P.pos.z + cz * S.dd); fovTo = innerHeight > innerWidth ? 60 : 48; camK = 11; focus = S.place ? [9, 70, .5] : [6.5, 30, .75];
  }
  input.lx = input.ly = 0; const k = S.cut ? 1 : 1 - Math.exp(-dt * camK); if (S.cut) { cam.fov = fovTo - .02; S.cut = false; } cp.lerp(want, k); ct.lerp(look, k); cam.position.copy(cp); const fov = cam.fov + (fovTo - cam.fov) * (1 - Math.exp(-dt * 4)); if (Math.abs(fov - cam.fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.lookAt(ct); cam.updateMatrixWorld(); const f = post.u.foc.value, fk = 1 - Math.exp(-dt * 5); f.x += (focus[0] - f.x) * fk; f.y += (focus[1] - f.y) * fk; f.z += (focus[2] - f.z) * fk;
}
function stepMarker(dt) {
  const T = S.pick || (S.mode === 'play' && !S.busy ? S.target : null), e = $('edge'); marker.visible = spot.visible = !!T; if (!T || S.pick && (marker.position.set(T.x, T.y + Math.sin(S.t * 3) * .09, T.z), marker.rotation.y += dt * 2, spot.position.set(T.x, .03, T.z), true)) { e.style.display = 'none'; return; } const p = T.pos || T, y = T.y || (T.kid === undefined ? 1.6 : T.kid ? 1.65 : 2.05); marker.position.set(p.x, y + .22 + Math.sin(S.t * 3) * .09, p.z); marker.rotation.y += dt * 2; spot.position.set(p.x, .03, p.z); spot.scale.setScalar(1 + Math.sin(S.t * 3) * .08);
  const [x, yy, front] = project(marker.position), W = innerWidth, H = innerHeight, on = front && x > 24 && x < W - 24 && yy > 70 && yy < H - 60, d = Math.round(Math.hypot(p.x - S.player.pos.x, p.z - S.player.pos.z)); if (on && d < 30) { e.style.display = 'none'; return; }
  let dx = x - W / 2, dy = yy - H / 2; if (!front) { dx = -dx; dy = Math.abs(dy) + 60; } const a = Math.atan2(dy, dx), sx = (W / 2 - 40) / Math.abs(Math.cos(a) || 1e-3), sy = (H / 2 - 190) / Math.abs(Math.sin(a) || 1e-3), q = on ? Math.hypot(dx, dy) : Math.min(sx, sy); e.style.display = 'grid'; e.style.transform = `translate(${W / 2 + Math.cos(a) * q}px,${H / 2 + Math.sin(a) * q - 10}px)`; e.firstElementChild.style.transform = `rotate(${on ? Math.PI : a + Math.PI / 2}rad)`; e.lastElementChild.textContent = t('metres', { n: d });
}
function step(rdt) {
  const dt = rdt * S.scale; S.t += dt; G.uTime.value = S.t;
  for (const j of S.jobs.slice()) { let ok; if (j.f) ok = j.f(dt); else ok = (j.t -= dt) <= 0; if (ok) { S.jobs.splice(S.jobs.indexOf(j), 1); j.res(); } }
  if (Math.abs(S.hour - S.hourTo) > .001) { S.hour += clamp(S.hourTo - S.hour, -dt * .22, dt * (S.hourTo > 1.9 ? .20 : .03)); sky.set(S.hour, world.water.material); setNight(G.uNight.value); }
  if (S.mode === 'title') { S.poseT -= dt; if (S.poseT < 0) { S.player.pose = S.player.pose === 'wave' ? 'idle' : 'wave'; S.poseT = S.player.pose === 'wave' ? 2.6 : 5; } }
  stepPlayer(dt); if (S.mode === 'play') stepFollow(dt); stepFolk(dt); S.rain.step(dt, sky, world.water.material, fx, S.hour); if (S.tick) S.tick(dt); S.things.step(dt, fx, play, S.f || 600); if (S.moves) S.moves(dt); physics.step?.(dt); visitors.step(dt); for (const a of S.actors) { const far = a !== S.player && Math.hypot(a.pos.x - cam.position.x, a.pos.z - cam.position.z) > 60; a.detail(Math.hypot(a.pos.x - cam.position.x, a.pos.y + 1 - cam.position.y, a.pos.z - cam.position.z), a.pose.startsWith('sit') ? 4 : cam.fov < 40 ? 1.2 : 1); if (!far) a.update(dt); a.mesh.visible = a === S.player || (S.cam && !(S.place && a.speed > .1 && a !== S.friend && Math.hypot(a.pos.x - cam.position.x, a.pos.z - cam.position.z) < 3)) || S.mode !== 'play' || Math.hypot(a.pos.x - cam.position.x, a.pos.z - cam.position.z) > 1.15; } S.dog.mesh.visible = !!S.cam || Math.hypot(S.dog.pos.x - cam.position.x, S.dog.pos.z - cam.position.z) > 1.1; S.dog.update(dt); world.update(dt, S.t, S.hour, S.player.pos, cam, cam.position); fx.update(dt);
}
let last = 0, slow = 0, frames = 0, px = 1;
/** One picture. React Three Fiber calls this from its own loop. */
export function frame(now) {
  if (!world) return; const raw = Math.min(.25, (now - last) / 1000 || .016); last = now; let left = S.paused ? 0 : raw * (DBG.speed || 1); const mx = DBG.speed ? .05 : .05; left = DBG.speed ? left : Math.min(left, .1); while (left > 1e-4) { const d = Math.min(mx, left); step(d); left -= d; } stepCamera(DBG.speed ? raw * DBG.speed : Math.min(raw, .1)); stepMarker(raw); marks(); if (frames % 12 === 0) world.detail(cam, [.55, .75, 1, 1.35][S.q]); sky.follow(S.cam || S.mode === 'title' ? tmp2.copy(ct) : S.player.pos, cam);
  const f = r.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); S.f = f; fx.u.uPx.value = f; world.fu.uPx.value = f; if (!DBG.norender || (frames % DBG.norender) === 0) { r.shadowMap.autoUpdate = false; r.shadowMap.enabled = S.q > 0; if (S.q === 3 || frames % 2 === 0) r.shadowMap.needsUpdate = true; const pd = Math.hypot(cam.position.x - L.POND.x, cam.position.z - L.POND.z), wm = world.water; if (S.q > 0 && pd < 24 && cam.position.y > -.2) { if (S.q === 3 || frames % 2 === 1 || !wm.material.uniforms.uOn.value) mirror.render(r, scene, cam, wm, r.domElement.width, r.domElement.height); } else wm.material.uniforms.uOn.value = 0; const t0 = performance.now(); if (post.on) post.render(scene, cam); else { r.setRenderTarget(null); r.render(scene, cam); } const ms = performance.now() - t0; if (ms > 1500) mark(`slow frame ${frames}: ${ms | 0} ms, ${r.info.programs.length} programs, ${r.info.render.calls} calls`); if (S.snap) snapshot(); } frames++; S.frames = frames;
  if (!DBG.fixed && !S.lock && !S.paused && frames > 60) { slow += ((raw > .029 ? 1 : 0) - slow) * .02; if (slow > .75 && S.q > 0) { S.q--; slow = .2; store.set('q', S.q); quality(); } }
}
function quality() { const base = [.8, 1.05, 1.4, 1.75][S.q]; px = Math.min(devicePixelRatio || 1, base); host.setDpr(px); r.shadowMap.enabled = S.q > 0; scene.traverse(o => { if (S.q === 0 && o.material) o.material.needsUpdate = true; }); post.a.samples = S.q > 1 ? 4 : 2; post.a.dispose(); resize(); }
function snapshot() {
  const id = S.snap, c = r.domElement; S.snap = null; const o = document.createElement('canvas'); o.width = 270; o.height = 360; let w = c.width, h = w * 4 / 3; if (h > c.height) { h = c.height; w = h * .75; } o.getContext('2d').drawImage(c, (c.width - w) / 2, (c.height - h) * .55, w, h, 0, 0, 270, 360); const m = store.get('mem') || {}; m[id] = o.toDataURL('image/jpeg', .8); store.set('mem', m); const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
/** React Three Fiber sizes the canvas; the film-finish buffers and the camera follow it. */
export function resize() { if (!post) return; const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); post.size(Math.round(w * px), Math.round(h * px)); }

async function load(url, a, b) { const q = await fetch(url); if (!q.ok) throw new Error(url + ' ' + q.status); const tot = b, rd = q.body.getReader(), ch = []; let n = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); n += value.length; prog[url] = Math.min(1, n / tot); bar(); } return new GLTFLoader().parseAsync(await new Blob(ch).arrayBuffer(), ''); }
const prog = {}, bar = () => { setUI({ progress: Object.values(prog).reduce((x, y) => x + y, 0) / 3 }); };
let host;
/** Start the engine on the renderer, scene and camera that React Three Fiber owns. */
export async function boot(h) {
  host = h; r = h.gl; scene = h.scene; cam = h.camera;
  const set = store.get('set') || {}; S.who = set.who || 'girl'; const R0 = REGIONS.find(x => x.id === set.region) || REGIONS[0]; setLang(set.lang || R0.lang); S.tongue = store.get('tongue') || null; setUI({ tongue: S.tongue || lang(), region: R0.id, lang: lang(), who: S.who, muted: !!store.get('mute') });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
  post = new Post(r); const saved = store.get('pic') || 'auto'; S.lock = saved !== 'auto'; S.q = DBG.q ?? { smooth: 1, fine: 3 }[saved] ?? store.get('q') ?? (matchMedia('(pointer:coarse)').matches ? 2 : 3); S.hq = S.q > 1 && (navigator.hardwareConcurrency || 4) >= 6; sky = new Sky(scene, r); fx = new Particles(); scene.add(fx.obj);
  const [cg, wg] = await Promise.all([ load('assets/chars.glb', 0, 4236008), load('assets/world.glb', 0, 2370484), loadTextures(() => { prog.tex = (prog.tex || 0) + 1 / 3; bar(); })]); geo = prepare(wg); prepare(cg); chars = {}; const lod = await (await fetch('assets/lod.bin')).arrayBuffer(), hl = new DataView(lod).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(lod, 4, hl))), low = (n, g) => { const [o, c, b] = head[n], q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new (b === 4 ? Uint32Array : Uint16Array)(lod, 4 + hl + o, c), 1)); q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q; }; geo.low = {}; for (const n in head) if (geo[n]) geo.low[n] = low(n, geo[n]); for (const n of ['ground', 'hen', 'lotus']) geo[n] = geo.low[n], delete geo.low[n]; for (const n of ['boy', 'girl', 'amma', 'granny', 'gpa', 'cow', 'dog']) { chars[n] = cg.scene.getObjectByName(n); chars[n].traverse(o => { if (o.isSkinnedMesh && head[n]) o.geometry.userData.low = low(n, o.geometry); }); }
  const mg = new THREE.OctahedronGeometry(.17).scale(1, 1.45, 1); marker = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.15, .12), fog: false })); spot = new THREE.Mesh(new THREE.RingGeometry(.52, .66, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.05, .2), transparent: true, opacity: .8, depthWrite: false })); mirror = new Mirror(-.30); scene.add(marker, spot); marks = spotMarks(scene); S.rain = new Rain(scene); S.things = new Things(scene);
  initInput(r.domElement); buildWorld(R0.id); quality(); setVolumes(...(store.get('vol') || [1, 1])); if (store.get('mute')) setMuted(true);
  S.mode = 'title'; titlePose(); cp.set(.6, 1.2, 3.2); ct.set(0, .5, 0); r.compile(scene, cam); last = performance.now(); setUI({ phase: 'title', canResume: (store.get('save')?.stage || 0) > 0, tour: store.get('tour') ? null : 0 });
  addEventListener('keydown', e => { if (e.key === 'Escape') back(); }); window.mittiBack = back;
  window.__mitti = { make, countries: COUNTRIES, makePlace: (k, c, parts) => new Place(scene, geo, country(c), k, true, true, parts), act, explore: openExplore, ui, live, physics,  S, world: () => world, info: () => r.info, input, begin, STAGES, cam, sky, visitors, rec: () => store.get('rec'), nearby };
  document.addEventListener('visibilitychange', () => { last = performance.now(); if (document.hidden && !DBG.fixed) pause(); });
}
