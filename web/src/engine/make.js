// Hands-on work with the inspiring people: after the story, the child makes a small version of what they did.
import * as THREE from 'three';
import { S, wait, until, tween, press, shot, env, project, walkTo } from './game.js';
import { t } from './i18n.js';
import { play } from './audio.js';
import { $, input, setTask, setAct, toast, hideToast, setControls } from './ui.js';
import { Builder, solidMaterial } from './solids.js';
import { park, view } from './fun.js';
import { RECIPES } from './recipes.js';
import { made } from '../kid/treasures';
const V3 = THREE.Vector3, v = new V3();

const HOW = { v_shape: 'time', v_tie: 'time', v_cut: 'time', v_stack: 'time', v_water: 'hold', v_fill: 'hold', v_turn: 'hold' }, SOUND = { v_dig: 'dust', v_water: 'splash', v_fill: 'splash', v_write: 'tap', v_paint: 'pop', v_shape: 'pop', v_cut: 'clack' };

/** Press when the ring closes. Early or late only means another try. */
async function onTime(act, at) {
  const R = $('ring'), rr = $('rr'); for (; ;) {
    let q = 0, good = false; const T = 1.15; input.act = false; R.style.display = 'block';
    await until(dt => { q += dt; const w = T - q, [x, y] = project(at), ok = Math.abs(w) < .24; R.style.transform = `translate(${x}px,${y}px)`; rr.setAttribute('r', Math.max(9, 16 + w * 34)); R.classList.toggle('ok', ok); setAct(act); if (input.act) { input.act = false; good = ok; return true; } return w < -.3; });
    R.style.display = 'none'; R.classList.remove('ok'); setAct(null); if (good) return; toast(t('miss'), 700, true); await wait(.35);
  }
}
/** Keep the button down until it is full. */
async function filling(act, each) {
  const g = $('gauge'), lift = $('lift').firstElementChild; let k = 0, tick = 0; $('zone').style.display = $('needle').style.display = 'none'; g.style.display = 'block'; lift.style.height = '0%';
  await until(dt => { setAct(act); if (input.held) { k = Math.min(1, k + dt / 1.5); if ((tick -= dt) < 0) { tick = .22; each(); } } lift.style.height = `${k * 100}%`; input.act = false; return k >= 1; });
  g.style.display = 'none'; $('zone').style.display = $('needle').style.display = ''; setAct(null);
}
let mat;
/** Builds the recipe in front of the child. Resolves false when the child has travelled on. */
export async function make(id, near) {
  const steps = RECIPES[id], { world, fx, scene } = env(), P = S.player, here = S.place; S.busy = true; setControls(false); mat ||= solidMaterial(); let at = null;
  for (let d = 1.7; d < 4.5 && !at; d += .5) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = near.x + Math.sin(a) * d, z = near.z + Math.cos(a) * d; if (!here.spots.some(s => Math.hypot(s.x - x, s.z - z) < 2.4) && world.free(x, z, .85) && world.free(x + Math.sin(a) * .2, z + 1.35, .3)) { at = [x, z]; break; } }
  const [x, z] = at || [P.pos.x, P.pos.z - 1.4], group = new THREE.Group(), eye = view(x, z, -1.1, 1.9, 3.4), a = Math.atan2(eye.x - x, eye.z - z); group.position.set(x, .01, z); group.rotation.y = a; world.group.add(group);
  // The child kneels behind the work and looks at us over it, so that nothing hides what grows there.
  const spot = o => [x - Math.sin(a + o) * 1.12, z - Math.cos(a + o) * 1.12], [cx, cz] = spot([.2, -.35, .7, -.8, 1.2, -1.2].find(o => world.free(...spot(o), .15)) ?? .2);
  await walkTo(P, cx, cz, .8); P.ry = Math.atan2(x - cx, z - cz); P.speed = 0; P.pose = 'crouch'; const [px, pz] = spot(-.8); park(px, pz, x, z, -Math.sin(a) * .6 + Math.cos(a) * .3, -Math.cos(a) * .6 - Math.sin(a) * .3);
  shot(eye, new V3(x, .5, z), { f: innerWidth < innerHeight ? 50 : 38, foc: [3, 10, .8], cut: true }); setTask('a_make', ''); const total = steps.reduce((n, s) => n + s[1].length, 0); let n = 0; const mid = new V3(x, .55, z);
  for (const [act, goes] of steps) for (const rows of goes) {
    if (S.place !== here) return false; setTask('a_make', `${n}/${total}`); const how = HOW[act], drip = () => { fx.splash(v.set(x, .9, z), 5, .3); play('splash'); };
    if (how === 'time') await onTime(act, mid); else if (how === 'hold') await filling(act, act === 'v_turn' ? () => { play('creak'); fx.dust(x, .1, z, 2, .5); } : drip); else await press(act);
    const B = new Builder(); for (const [shape, a, b, c, w, h, d, color, o] of rows) B.add(shape, a, b, c, w, h, d, color, o); const m = B.mesh(mat); group.add(m); world.own.push(m.geometry); play(SOUND[act] === 'dust' ? 'land' : SOUND[act] || 'pop'); if (act === 'v_dig') fx.dust(x, .1, z, 10, .9); else fx.spark(v.set(x, .5, z), 8);
    P.pose = 'give'; await tween(.28, k => { m.scale.setScalar(.2 + .8 * k); m.position.y = (1 - k) * .35; }); P.pose = 'crouch'; n++;
  }
  setTask('a_make', `${total}/${total}`); P.pose = 'cheer'; if (S.friend) S.friend.pose = 'cheer'; play('win'); fx.confetti(v.set(x, 1.1, z).clone(), 70); made(id); toast(t('m_' + id), 4200, true); await wait(2.6); if (S.place !== here) return false;
  P.pose = 'idle'; world.circles.push([x, z, .7]); S.dogStay = false; if (S.friend) S.friend.following = true; S.trail = null; S.cam = null; S.busy = false; setControls(true); hideToast(); toast(t('m_' + id), 2600, true); return true;
}
