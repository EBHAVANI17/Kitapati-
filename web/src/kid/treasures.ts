import { MOST_GIFTS, treasures, type Treasures } from '@mitti/shared';
import { create } from 'zustand';
import { KEEPSAKES } from '../engine/five.js';
import { store } from '../storage';
import { dayNumber, isoDate, worldDate } from '../world/calendar';
import { COUNTRIES } from '../world/countries';
import { PEOPLE } from '../world/people';

/** What a child has chosen and collected. Nothing here is ever taken away, and a missed day costs nothing. */
export const NO_LOOK = '0.0.0.0.0.0', NO_HOME = '0.0.0.0.0.0.0.0';
type Mine = Required<Treasures>;
const clean = (v: unknown): Mine => { const r = treasures.safeParse(v), d = r.success ? r.data : { gifts: [], bonus: [], stamps: [], met: [], made: [], trees: [] }; return { ...d, look: d.look ?? NO_LOOK, home: d.home ?? NO_HOME, met: store.get<string[]>('met') ?? d.met }; };
export const useMine = create<Mine>()(() => clean(store.get('mine')));
export const mine = () => useMine.getState();
const save = (patch: Partial<Mine>) => { useMine.setState(patch); store.set('mine', mine()); };
export const setLook = (look: string) => save({ look });
export const setHome = (home: string) => save({ home });
const add = (key: 'stamps' | 'made' | 'trees' | 'met', id: string) => { if (!mine()[key].includes(id)) save({ [key]: [...mine()[key], id] }); };
/** Takes what the online copy brought. */
export const takeTreasures = (t: Treasures) => { store.set('met', t.met); save(clean(t)); };

export const today = () => isoDate(worldDate());
export const giftCount = (m = mine()) => m.gifts.length + m.bonus.length;
export const giftWaiting = (m = mine()) => !m.gifts.includes(today());
/** Which keepsake the n-th gift is; after the last one they begin again. */
export const keepsake = (n: number) => KEEPSAKES[(n - 1) % KEEPSAKES.length]!;
export function openGift() { if (!giftWaiting()) return null; save({ gifts: [...mine().gifts, today()].slice(-MOST_GIFTS) }); return keepsake(giftCount()); }

// ---------- three little things for every day ----------
export type Little = 'meet' | 'go' | 'play';
interface Day { date: string; done: Little[] }
export const useDay = create<Day>()(() => ({ date: '', done: [] }));
export function littleThings() {
  const n = dayNumber(worldDate()), d = useDay.getState(), date = today(); if (d.date !== date) { const s = store.get<Day>('day'); useDay.setState(s?.date === date ? s : { date, done: [] }); }
  return { person: PEOPLE[(n * 7) % PEOPLE.length]!, country: COUNTRIES[(n * 37) % COUNTRIES.length]!.code };
}
/** Called for everything that happens; returns true at the moment when the third little thing is done. */
function did(what: Little) {
  littleThings(); const d = useDay.getState(); if (d.done.includes(what)) return false; const next = { date: d.date, done: [...d.done, what] }; useDay.setState(next); store.set('day', next);
  if (next.done.length < 3 || mine().bonus.includes(d.date)) return false; save({ bonus: [...mine().bonus, d.date].slice(-MOST_GIFTS) }); return true;
}
export const visited = (code: string) => { add('stamps', code); return littleThings().country === code && did('go'); };
export const met = (id: string) => { add('met', id); return littleThings().person.id === id && did('meet'); };
export const made = (id: string) => add('made', id);
export const planted = (place: string) => add('trees', place);
export const played = () => did('play');
