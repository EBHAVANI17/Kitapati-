import * as THREE from 'three';
import { env, S, shot, slowmo, until, wait } from '../engine/game.js';
import { around, cheer, done, start } from '../engine/games.js';
import { play } from '../engine/audio.js';
import { t } from '../engine/i18n.js';
import { GREEN as C } from '../engine/layout.js';
import { hideToast, input, setAct, setControls, setTask, toast } from '../engine/ui.js';
import { setUI } from '../store';
import { FEEL, lob, onTarget, STONES, stoneY, TOWER_HEIGHT } from './aim';
import { physics } from './bridge';

const DISTANCE = 4.6, SPEED = FEEL.speed, SWEEP = .17;

/** Lagori, or seven stones: knock the tower down with one throw, gather what flew out, and stack it again. */
export async function lagori(): Promise<void> {
  const { world, fx } = env(), P = S.player; start(); setTask('t_lagori'); setUI({ physics: true });
  P.pos.set(C.x, 0, C.z + DISTANCE); P.ry = Math.PI; P.pose = 'swing'; P.act = 0; around([[C.x - 2.1, C.z + .4], [C.x + 2.2, C.z + .1], [C.x + 1.3, C.z - 2.2]]);
  S.dogStay = true; S.dog.pos.set(C.x - 1.7, 0, C.z + 3.9); S.dog.speed = 0;
  shot(new THREE.Vector3(C.x + .95, 1.8, C.z + DISTANCE + 2.7), new THREE.Vector3(C.x, .45, C.z + .7), { f: innerWidth < innerHeight ? 54 : 42, foc: [6.5, 22, .7] });
  await until(() => physics.tower || physics.failed); const tower = physics.tower;
  if (!tower) { setUI({ physics: false }); done(); return; }

  const aim = new THREE.Mesh(new THREE.PlaneGeometry(.07, DISTANCE - 1).rotateX(-Math.PI / 2).translate(0, 0, -(DISTANCE - 1) / 2 - .5), new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false }));
  aim.position.set(C.x, .03, C.z + DISTANCE); world.group.add(aim); toast(t('h_lagori'), 0, true); await wait(.7);

  let time = 0;
  for (;;) {
    let angle = 0, good = false; aim.visible = true; P.act = 0; input.act = false;
    S.tick = (dt: number) => { time += dt; angle = Math.sin(time * 1.2) * SWEEP; aim.rotation.y = angle; good = S.aimOn = onTarget(DISTANCE, angle); (aim.material as THREE.MeshBasicMaterial).color.setRGB(...(good ? [.3, 2.2, .5] : [1.8, 1.1, .2]) as [number, number, number]); };
    await until(() => { setAct('a_throw'); if (!input.act) return false; input.act = false; return true; });
    S.tick = null; S.aimOn = false; setAct(null); hideToast(); aim.visible = false; P.act = 1; play('whoosh'); await wait(.16);
    if (good) angle *= .6; // steady the hand on a good aim
    const from = new THREE.Vector3(C.x - Math.sin(angle) * .4, .95, C.z + DISTANCE - .4), { up } = lob(DISTANCE - .4, TOWER_HEIGHT * .5 - from.y, SPEED);
    tower.throwBall(from, new THREE.Vector3(-Math.sin(angle) * SPEED, up, -Math.cos(angle) * SPEED));
    if (good) { await wait(.36); void slowmo(1, .22); }
    let rolled = 0; await until((dt: number) => { rolled += dt; return rolled > .6 && tower.settled() || rolled > 4; });
    if (tower.stones().filter(s => s.out).length >= 2) break;
    toast(t('miss'), 1100, true); await wait(.7); tower.reset();
  }
  aim.removeFromParent(); play('win'); toast(t('good'), 1200); S.friends.forEach(f => { f.pose = 'cheer'; }); await wait(.9); S.friends.forEach(f => { f.pose = 'idle'; });

  // Free to walk: gather the scattered stones, then go back to the circle.
  const loose = tower.stones().map((s, i) => ({ ...s, i })).filter(s => s.out), total = loose.length; let held = 0;
  S.side = 'lagori'; S.busy = false; S.cam = null; S.yaw = 0; S.pitch = .42; P.pose = 'idle'; setControls(true); setTask('t_stones', `0/${total}`);
  await until(() => {
    const at = tower.stones(); let best = Infinity; S.target = null;
    for (const s of loose) { const p = at[s.i]!; if (p.carried) continue; const d = Math.hypot(P.pos.x - p.x, P.pos.z - p.z); if (d < .75) { tower.pickUp(s.i); held++; play('pop'); fx.dust(p.x, .05, p.z, 5, .6); setTask('t_stones', `${held}/${total}`); } else if (d < best) { best = d; S.target = { x: p.x, z: p.z, y: .75, rad: .7 }; } }
    return held >= total;
  });
  setTask('t_stack'); S.target = { x: C.x, z: C.z, y: 1, rad: 1.2 }; await until(() => Math.hypot(P.pos.x - C.x, P.pos.z - C.z) < 1.25);

  S.target = null; S.side = null; S.busy = true; setControls(false); P.speed = 0; P.pos.set(C.x - .62, 0, C.z + .35); P.face(C.x, C.z); P.pose = 'give';
  shot(new THREE.Vector3(C.x + 1.3, 1.25, C.z + 2.9), new THREE.Vector3(C.x - .34, .55, C.z + .1), { f: innerWidth < innerHeight ? 52 : 40, foc: [3, 12, 1] });
  for (let i = 0; i < STONES; i++) tower.pickUp(i);
  for (let i = 0; i < STONES; i++) { P.act = 1; tower.place(i, i); play('clack'); setTask('t_stack', `${i + 1}/${STONES}`); fx.dust(C.x, stoneY(i), C.z, 2, .35); await wait(.26); }
  S.dogStay = false; await cheer('lagori'); setTask(''); setUI({ physics: false }); done();
}
