import type { Action, CompanionReply } from '@mitti/shared';
import { create } from 'zustand';
import { act } from '../engine/game.js';
import { api, RequestError, token } from '../online/api';
import { ui } from '../store';
import { allowed } from '../kid/allow';
import { store } from '../storage';
import { isoDate, worldDate } from '../world/calendar';
import { understand, w } from '../world/words';
import { listen, speak } from './speech';

type Mood = 'idle' | 'listening' | 'thinking' | 'speaking';
/** `free` is true once the child, with a grown-up, has allowed words to be sent to the online friend. */
interface Talk { open: boolean; mood: Mood; heard: string; said: string; problem: 'mic' | null; /** The answer on the screen was written by the AI service. */ ai: boolean }
export const useTalk = create<Talk>()(() => ({ open: false, mood: 'idle', heard: '', said: '', problem: null, ai: false }));
const set = useTalk.setState;
export const agreed = () => allowed('talk') && !!store.get('talk');
export function agree() { store.set('talk', { at: isoDate(new Date()) }); }

let past: { from: 'child' | 'friend'; text: string }[] = [], turn = 0;
async function think(text: string): Promise<CompanionReply> {
  const simple = understand(text, ui().tongue); if (simple.say === w('unsafe', ui().tongue) || !ui().companion || !agreed() || !allowed('ai')) return simple;
  try {
    if (!token.get()) await (await import('../online/sync')).start(await api.createGuest());
    const p = ui().place, r = await api.companion({ text: text.slice(0, 300), lang: ui().tongue, country: p?.country ?? 'IN', kind: p?.kind ?? 'village', date: isoDate(worldDate()), history: past.slice(-8) }); set({ ai: true }); return r;
  } catch (e) { if (!(e instanceof RequestError)) throw e; return simple; } // no connection, or enough talk for today: the built-in phrases answer
}
const travels = (a: Action) => a.do === 'place' || a.do === 'country';
async function perform(actions: Action[]) {
  // One journey, not two, when a country and a kind of place come together; the rest happens after arriving.
  const kind = actions.find(a => a.do === 'place'), land = actions.find(a => a.do === 'country'); let ok = true;
  if (kind?.do === 'place' && land?.do === 'country') ok = await (await import('../engine/game.js')).travel(kind.kind, land.code); else for (const a of actions.filter(travels)) ok = await act(a) && ok;
  for (const a of actions) if (!travels(a)) ok = await act(a) && ok; return ok;
}
/** One turn of the conversation: understand, answer aloud, and do it. */
export async function say(text: string) {
  const my = ++turn; text = text.trim(); if (!text) return; set({ mood: 'thinking', heard: text, said: '', problem: null, ai: false }); let r: CompanionReply;
  try { r = await think(text); } catch { r = { say: w('unsure', ui().tongue), actions: [] }; } if (my !== turn) return;
  past = [...past, { from: 'child' as const, text: text.slice(0, 300) }, { from: 'friend' as const, text: r.say.slice(0, 400) }].slice(-8);
  const tongue = r.actions.find(a => a.do === 'language'); set({ mood: 'speaking', said: r.say }); const spoken = speak(r.say, tongue?.do === 'language' ? tongue.tag : ui().tongue), done = await perform(r.actions).catch(() => false); if (!done && my === turn) set({ said: `${r.say} · ${w('unsure', ui().tongue)}` });
  await spoken; if (my === turn) set({ mood: 'idle' });
}
export async function hear() {
  const my = ++turn; set({ mood: 'listening', heard: '', said: '', problem: null });
  try { const text = await listen(ui().tongue, t => { if (my === turn) set({ heard: t }); }); if (my === turn) await say(text); } catch (e) { if (my === turn) set({ mood: 'idle', problem: e === 'silence' ? null : 'mic' }); }
}
export function closeTalk() { turn++; past = []; void import('./speech').then(s => { s.hush(); s.finishListening(); }); set({ open: false, mood: 'idle', heard: '', said: '', problem: null }); }
