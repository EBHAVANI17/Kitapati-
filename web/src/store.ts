import type { PlaceKind } from '@mitti/shared';
import { create } from 'zustand';

export type Phase = 'loading' | 'title' | 'fly' | 'play' | 'end';
export type Who = 'girl' | 'boy';
export type Controls = 'all' | 'jump' | 'none';

export interface UIState {
  phase: Phase;
  progress: number;
  /** Set when the phone cannot draw the game at all. */
  failed: boolean;
  region: string;
  lang: string;
  who: Who;
  canResume: boolean;
  hud: boolean;
  task: string;
  taskCount: string;
  action: string | null;
  controls: Controls;
  toast: { text: string; small: boolean } | null;
  talk: { who: string; line: string } | null;
  /** Moves the current conversation on; null when nobody is talking. */
  advance: (() => void) | null;
  skip: (() => void) | null;
  marigolds: number;
  best: number;
  muted: boolean;
  paused: boolean;
  free: boolean;
  hour: string;
  album: boolean;
  /** The Rapier world is only mounted while a physics game is being played. */
  physics: boolean;
  /** The online village answered, so its button is shown. */
  online: boolean;
  together: boolean;
  /** Children in the live village, me included; 0 when playing alone. */
  children: number;
  /** This village was joined with a code, so its children may talk. */
  voiceReady: boolean;
  voice: 'off' | 'on' | 'muted' | 'listen';
  speaking: boolean;
  /** Where the child is: null in the first village. */
  place: { kind: PlaceKind; country: string } | null;
  exploring: boolean;
  /** The language used for talking, for the gate signs and for place names. */
  tongue: string;
  companion: boolean;
  /** The inspiring people whose story the child has heard. */
  met: string[];
  /** The child's own pages and the corner for parents. */
  panel: Panel | null;
  /** Buttons of a small game: `lit` is the one that sounds, -1 means listen and -2 means your turn. */
  pads: { items: { icon?: string; label: string; color?: string }[]; lit: number; wish?: string } | null;
  /** The step of the first lesson that is being shown; null when it is over. */
  tour: number | null;
  /** What the child is riding. */
  riding: 'cycle' | 'motorbike' | 'car' | 'auto' | null;
  /** The other children in this village, by the names the game gave them. */
  others: { id: string; name: string }[];
}
export type Panel = 'me' | 'home' | 'gifts' | 'parents';

export const useUI = create<UIState>()(() => ({
  phase: 'loading', progress: 0, failed: false, region: 'andhra', lang: 'te', who: 'girl', canResume: false, hud: false,
  task: '', taskCount: '', action: null, controls: 'all', toast: null, talk: null, advance: null, skip: null,
  marigolds: 0, best: 0, muted: false, paused: false, free: false, hour: '0', album: false, physics: false, online: false, together: false, children: 0, voiceReady: false, voice: 'off', speaking: false, place: null, exploring: false, tongue: 'en', companion: false, met: [], panel: null, pads: null, tour: null, riding: null, others: [],
}));

export const ui = () => useUI.getState();
export const setUI = (patch: Partial<UIState>) => useUI.setState(patch);
