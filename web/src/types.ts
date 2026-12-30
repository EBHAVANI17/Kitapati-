import type { Vector3 } from 'three';

/** A person in the village. */
export interface Actor { pos: Vector3; ry: number; pose: string; speed: number; act: number; talk: number; following?: boolean; face(x: number, z: number, amount?: number): void }
export interface Place { x: number; z: number; y?: number; rad?: number }
export interface CameraShot { p: Vector3; t: Vector3; f: number; k: number; foc: number[] }

/** Live state of the running day. Fields used only inside the engine are left open. */
export interface GameState {
  mode: 'load' | 'title' | 'fly' | 'play' | 'end';
  hour: number; hourTo: number; scale: number; t: number; stage: number; best: number; yaw: number; pitch: number; dist: number;
  player: Actor; friends: Actor[]; dog: Actor; dogStay: boolean; gold: Set<number>;
  busy: boolean; side: string | null; target: Place | null; cam: CameraShot | null; aimOn: boolean; tick: ((dt: number) => void) | null;
  [internal: string]: any;
}
