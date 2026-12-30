import type { Vector3 } from 'three';

export interface Stone { x: number; y: number; z: number; /** It has left the tower. */ out: boolean; carried: boolean }

export interface TowerApi {
  stones(): Stone[];
  /** Launch the cloth ball from a point with a velocity in metres per second. */
  throwBall(from: Vector3, velocity: Vector3): void;
  /** Everything has come to rest. */
  settled(): boolean;
  /** Put stone i back on level k of the tower. */
  place(i: number, level: number): void;
  pickUp(i: number): void;
  /** Rebuild the whole tower and take the ball away. */
  reset(): void;
}

/** The one place where the engine and the Rapier world meet. */
export const physics: { tower: TowerApi | null; failed: boolean; step: ((dt: number) => void) | null } = { tower: null, failed: false, step: null };
