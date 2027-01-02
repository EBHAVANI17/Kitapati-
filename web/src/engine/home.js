// What the child has put in the yard of the first village.
import * as THREE from 'three';
import { Builder, solidMaterial } from './solids.js';
import { GLOW, SPOTS, thing } from '../world/home';
let mat;
export function furnish(world, code) {
  clearYard(world); const g = new THREE.Group(), circles = []; world.group.add(g);
  String(code || '').split('.').forEach((n, i) => { const q = thing(+n), s = SPOTS[i]; if (!q || !s) return; const B = new Builder(); for (const p of q.parts) B.add(p.shape, p.x, p.y, p.z, p.w, p.h, p.d, p.color, { ry: p.turn * Math.PI / 180, ...(p.color === GLOW && { face: 3 }) }); const m = B.mesh(mat ||= solidMaterial()); m.position.set(s[0], 0, s[1]); m.rotation.y = s[2]; g.add(m); circles.push([s[0], s[1], q.rad]); });
  world.circles.push(...circles); world.yard = { g, circles };
}
export function clearYard(world) { if (!world?.yard) return; const { g, circles } = world.yard; world.circles = world.circles.filter(c => !circles.includes(c)); for (const m of g.children) m.geometry.dispose(); g.removeFromParent(); world.yard = null; }
