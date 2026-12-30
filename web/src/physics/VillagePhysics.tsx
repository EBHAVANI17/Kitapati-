import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BallCollider, CapsuleCollider, CuboidCollider, CylinderCollider, Physics, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { env, S } from '../engine/game.js';
import { play } from '../engine/audio.js';
import { makeMaterial } from '../engine/engine.js';
import { BUSHES, GREEN, TREES } from '../engine/layout.js';
import { BALL_RADIUS, FEEL, GRAVITY, STONES, isOut, stoneSize, stoneY } from './aim';
import { physics } from './bridge';

const near = (x: number, z: number) => Math.hypot(x - GREEN.x, z - GREEN.z) < 16;
const levels = Array.from({ length: STONES }, (_, i) => i), FLAT = { x: 0, y: 0, z: 0, w: 1 }, STILL = { x: 0, y: 0, z: 0 };

/** Rapier world for the playground: ground, trunks and children are solid; the stones and the ball are free. */
export default function VillagePhysics() {
  // Paused, because the engine steps it with game time: slow motion and the pause menu then apply to it too.
  return <Physics paused gravity={[0, -GRAVITY, 0]} timeStep={1 / 90} numSolverIterations={8} maxCcdSubsteps={2}><Stepper /><Ground /><People /><Tower /></Physics>;
}

function Stepper() {
  const { step } = useRapier();
  useEffect(() => { physics.step = step; return () => { physics.step = null; }; }, [step]);
  return null;
}

const Ground = () => (
  <RigidBody type="fixed" colliders={false}>
    <CuboidCollider args={[22, .5, 22]} position={[GREEN.x, -.5, GREEN.z]} friction={1} restitution={.15} />
    {(TREES as [string, number, number, number][]).filter(([, x, z]) => near(x, z)).map(([, x, z], i) => <CylinderCollider key={i} args={[2, .22]} position={[x, 2, z]} />)}
    {(BUSHES as [number, number][]).filter(([x, z]) => near(x, z)).map(([x, z], i) => <BallCollider key={i} args={[.5]} position={[x, .3, z]} />)}
  </RigidBody>
);

/** Capsules that follow the children, so a stray ball bounces off them. */
function People() {
  const bodies = useRef<(RapierRigidBody | null)[]>([]);
  useFrame(() => { [S.player, ...S.friends].forEach((a, i) => bodies.current[i]?.setNextKinematicTranslation({ x: a.pos.x, y: .55 + a.pos.y, z: a.pos.z })); });
  return <>{[S.player, ...S.friends].map((a, i) => <RigidBody key={i} ref={b => { bodies.current[i] = b; }} type="kinematicPosition" colliders={false} position={[a.pos.x, .55, a.pos.z]}><CapsuleCollider args={[.36, .17]} /></RigidBody>)}</>;
}

/** Scale a Blender model so that it fills the collider exactly. */
function fit(geometry: THREE.BufferGeometry, w: number, h: number, d: number) {
  geometry.computeBoundingBox(); const b = geometry.boundingBox!, size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3()), scale = new THREE.Vector3(w / size.x, h / size.y, d / size.z);
  return { scale, position: mid.multiply(scale).negate() };
}

function Tower() {
  const { geo } = env() as { geo: Record<string, THREE.BufferGeometry> };
  const bodies = useRef<(RapierRigidBody | null)[]>([]), groups = useRef<(THREE.Group | null)[]>([]), ball = useRef<RapierRigidBody>(null), ballMesh = useRef<THREE.Mesh>(null), carried = useRef(new Set<number>()), clack = useRef(0);
  const looks = useMemo(() => {
    const tones = [0xd9c3a4, 0xb98f6c, 0xa7a29a, 0xcfa47c, 0x9b8470, 0xc6b8a2, 0xb0785a];
    return { stones: levels.map(k => ({ ...fit(geo.stone!, stoneSize(k).radius * 2, stoneSize(k).height, stoneSize(k).radius * 2), material: makeMaterial({ tints: { 0: tones[k] } }) as THREE.Material })), ball: { ...fit(geo.marble!, BALL_RADIUS * 2, BALL_RADIUS * 2, BALL_RADIUS * 2), material: makeMaterial({ tints: { 9: 0xc23b22 } }) as THREE.Material } };
  }, [geo]);
  useEffect(() => () => { looks.stones.forEach(l => l.material.dispose()); looks.ball.material.dispose(); }, [looks]);

  useEffect(() => {
    const place = (i: number, level: number) => { const b = bodies.current[i]; if (!b) return; carried.current.delete(i); b.setEnabled(true); b.setTranslation({ x: GREEN.x, y: stoneY(level), z: GREEN.z }, true); b.setRotation(FLAT, true); b.setLinvel(STILL, true); b.setAngvel(STILL, true); groups.current[i]!.visible = true; };
    const hideBall = () => { ball.current?.setEnabled(false); if (ballMesh.current) ballMesh.current.visible = false; };
    physics.tower = {
      stones: () => bodies.current.map((b, i) => { const p = b!.translation(); return { x: p.x, y: p.y, z: p.z, out: isOut(p.x - GREEN.x, p.z - GREEN.z), carried: carried.current.has(i) }; }),
      throwBall(from, v) { const b = ball.current; if (!b) return; b.setEnabled(true); b.setTranslation(from, true); b.setLinvel(v, true); b.setAngvel({ x: -14, y: 0, z: 0 }, true); ballMesh.current!.visible = true; },
      settled: () => [...bodies.current, ball.current].every(b => { if (!b || !b.isEnabled()) return true; const v = b.linvel(); return Math.hypot(v.x, v.y, v.z) < .12; }),
      place,
      pickUp(i) { carried.current.add(i); bodies.current[i]?.setEnabled(false); groups.current[i]!.visible = false; },
      reset() { levels.forEach(i => place(i, i)); hideBall(); },
    };
    hideBall();
    return () => { physics.tower = null; };
  }, []);

  const knock = () => { const now = performance.now(); if (now - clack.current > 70) { clack.current = now; play('clack'); } };
  return <>
    {levels.map(i => (
      <RigidBody key={i} ref={b => { bodies.current[i] = b; }} colliders={false} position={[GREEN.x, stoneY(i), GREEN.z]} linearDamping={FEEL.stoneDamping} angularDamping={FEEL.stoneSpin} onCollisionEnter={e => { if (e.other.rigidBody === ball.current) { knock(); } }}>
        <group ref={g => { groups.current[i] = g; }}><mesh geometry={geo.stone} material={looks.stones[i]!.material} scale={looks.stones[i]!.scale} position={looks.stones[i]!.position} castShadow receiveShadow /></group>
        <CylinderCollider args={[stoneSize(i).height / 2, stoneSize(i).radius]} mass={FEEL.stoneMass} friction={FEEL.stoneFriction} restitution={.05} />
      </RigidBody>
    ))}
    <RigidBody ref={ball} colliders={false} ccd linearDamping={FEEL.ballDamping} angularDamping={1.2} position={[GREEN.x, 1, GREEN.z + 5]}>
      <mesh ref={ballMesh} geometry={geo.marble} material={looks.ball.material} scale={looks.ball.scale} position={looks.ball.position} castShadow />
      <BallCollider args={[BALL_RADIUS]} mass={FEEL.ballMass} friction={FEEL.ballFriction} restitution={FEEL.ballBounce} />
    </RigidBody>
  </>;
}
