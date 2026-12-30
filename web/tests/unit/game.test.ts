import { describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { chapterIndex, HOURS, MEMORIES, STAGES } from '../../src/chapters';
import { REGIONS } from '../../src/engine/regions.js';
import { BALL_RADIUS, FEEL, GRAVITY, isOut, lob, onTarget, STONES, stoneSize, stoneY, TOWER_HEIGHT } from '../../src/physics/aim';

describe('the day', () => {
  it('never runs backwards', () => { expect([...HOURS].sort((a, b) => a - b)).toEqual(HOURS); });
  it('finds saved chapters by name and falls back to the start', () => { expect(STAGES[chapterIndex('kite')]).toBe('kite'); expect(chapterIndex('gone')).toBe(0); });
  it('keeps one album page per memory', () => { expect(new Set(MEMORIES).size).toBe(MEMORIES.length); });
  it('gives each region three friends and full outfits', () => { expect(REGIONS).toHaveLength(7); for (const r of REGIONS) { expect(r.friends).toHaveLength(3); for (const who of ['girl', 'boy', 'amma', 'granny', 'gpa'] as const) expect((r as any)[who], `${r.id} ${who}`).toBeTruthy(); } });
});

describe('seven stones', () => {
  it('reaches the height it aims for', () => { const { time, up } = lob(4, -.7, 8.5); expect(up * time - GRAVITY * time * time / 2).toBeCloseTo(-.7, 6); });

  /** The same throw as in the game, played out in a bare Rapier world. */
  async function thrown(angle: number) {
    await RAPIER.init(); const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 }); world.timestep = 1 / 90; world.integrationParameters.numSolverIterations = 8;
    world.createCollider(RAPIER.ColliderDesc.cuboid(20, .5, 20).setTranslation(0, -.5, 0).setFriction(1));
    const stones = Array.from({ length: STONES }, (_, i) => { const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, stoneY(i), 0).setLinearDamping(.5).setAngularDamping(1.4)); world.createCollider(RAPIER.ColliderDesc.cylinder(stoneSize(i).height / 2, stoneSize(i).radius).setMass(FEEL.stoneMass).setFriction(FEEL.stoneFriction).setRestitution(.05), b); return b; });
    for (let i = 0; i < 90; i++) world.step(); const standing = stones.every((b, i) => Math.abs(b.translation().y - stoneY(i)) < .02);
    const { up } = lob(4.2, TOWER_HEIGHT * .5 - .95, FEEL.speed), ball = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(-Math.sin(angle) * .4, .95, 4.2).setLinvel(-Math.sin(angle) * FEEL.speed, up, -Math.cos(angle) * FEEL.speed).setCcdEnabled(true).setLinearDamping(.35)); world.createCollider(RAPIER.ColliderDesc.ball(BALL_RADIUS).setMass(FEEL.ballMass).setRestitution(FEEL.ballBounce).setFriction(FEEL.ballFriction), ball);
    for (let i = 0; i < 360; i++) world.step(); const at = stones.map(b => b.translation()), out = at.filter(p => isOut(p.x, p.z)); world.free();
    return { standing, out: out.length, farthest: Math.max(0, ...out.map(p => Math.hypot(p.x, p.z))) };
  }
  it('stands still until it is hit', async () => { expect((await thrown(.5)).standing).toBe(true); });
  it('falls to every throw the guide shows as good, and the stones stay in reach', async () => { for (let a = -.17; a <= .17; a += .01) if (onTarget(4.6, a)) { const r = await thrown(a); expect(r.out, `angle ${a.toFixed(2)}`).toBeGreaterThanOrEqual(2); expect(r.farthest).toBeLessThan(6); } });
  it('is missed by a throw well off to the side', async () => { expect((await thrown(.17)).out).toBeLessThan(2); });
});
