import { create } from 'zustand';
import { store } from '../storage';
import { isoDate } from '../world/calendar';

/** What a grown-up has switched on. Everything that listens or reaches the internet starts switched off. */
export type Door = 'talk' | 'ai' | 'online' | 'voice';
interface Allowed { talk: boolean; ai: boolean; online: boolean; voice: boolean; /** Minutes of play each day; 0 is no limit. */ minutes: number }
const NONE: Allowed = { talk: false, ai: false, online: false, voice: false, minutes: 0 };
export const useAllowed = create<Allowed>()(() => ({ ...NONE, ...store.get<Partial<Allowed>>('allow') }));
export const allowed = (d: Door) => useAllowed.getState()[d];
export const allow = (patch: Partial<Allowed>) => { useAllowed.setState(patch); store.set('allow', useAllowed.getState()); };

/** A sum that young children cannot do in their heads. */
export const sum = () => { const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)); return { a: r(12, 19), b: r(6, 9) }; };

// ---------- time to rest ----------
interface Used { date: string; seconds: number; more: number }
const day = () => isoDate(new Date()), read = (): Used => { const u = store.get<Used>('used'); return u?.date === day() ? u : { date: day(), seconds: 0, more: 0 }; };
export const useRest = create<{ over: boolean }>()(() => ({ over: false }));
const check = (u: Used) => { const m = useAllowed.getState().minutes, over = m > 0 && u.seconds >= (m + u.more) * 60; if (over !== useRest.getState().over) useRest.setState({ over }); };
export const spend = (seconds: number) => { const u = read(); u.seconds += seconds; store.set('used', u); check(u); };
export const moreTime = () => { const u = read(), m = useAllowed.getState().minutes; u.more = Math.ceil(u.seconds / 60) - m + 15; store.set('used', u); check(u); };
useAllowed.subscribe(() => check(read())); check(read());
