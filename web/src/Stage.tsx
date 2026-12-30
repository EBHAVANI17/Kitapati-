import { Component, lazy, memo, Suspense, useEffect, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { boot, frame, resize } from './engine/game.js';
import { physics } from './physics/bridge';
import { setUI, useUI } from './store';

const VillagePhysics = lazy(() => import('./physics/VillagePhysics'));

/** Hands React Three Fiber's renderer to the village engine, then lets the engine draw each frame. */
function Engine() {
  const gl = useThree(s => s.gl), scene = useThree(s => s.scene), camera = useThree(s => s.camera), size = useThree(s => s.size), setDpr = useThree(s => s.setDpr);
  useEffect(() => {
    gl.info.autoReset = false;
    boot({ gl, scene, camera, setDpr }).catch((e: unknown) => { console.error(e); setUI({ failed: true }); });
  }, [gl, scene, camera, setDpr]);
  useEffect(() => { resize(); }, [size]);
  // A priority above zero switches off the automatic render: the engine has its own shadow, mirror and film passes.
  useFrame(() => frame(performance.now()), 1);
  return null;
}

/** If the physics module cannot load, the game skips that chapter instead of stopping. */
class PhysicsBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch(error: unknown) { console.warn('Physics is unavailable', error); physics.failed = true; }
  override render() { return this.state.broken ? null : this.props.children; }
}

function PhysicsSlot() {
  const on = useUI(s => s.physics);
  return on ? <PhysicsBoundary><Suspense fallback={null}><VillagePhysics /></Suspense></PhysicsBoundary> : null;
}

export const Stage = memo(function Stage() {
  return (
    <div id="stage" aria-label="Mitti village">
      <Canvas linear flat shadows={{ type: THREE.PCFSoftShadowMap }} dpr={1} camera={{ fov: 50, near: .12, far: 520 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }} resize={{ scroll: false, debounce: 60 }} fallback={null}>
        <Engine />
        <PhysicsSlot />
      </Canvas>
    </div>
  );
});
