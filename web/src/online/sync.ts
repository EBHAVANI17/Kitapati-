import { create } from 'zustand';
import { BOARD_IDS, MEMORY_IDS, mergeProgress, story, type Board, type Player, type Progress, type Session } from '@mitti/shared';
import { arrangeYard, dressUp, refreshResume } from '../engine/game.js';
import { mine, NO_HOME, NO_LOOK, takeTreasures } from '../kid/treasures';
import { store } from '../storage';
import { ui } from '../store';
import { api, RequestError, token } from './api';
import { results } from './hooks';

interface OnlineState { player: Player | null; savedAt: string | null; trouble: boolean }
export const useOnline = create<OnlineState>()(() => ({ player: null, savedAt: null, trouble: false }));

interface Cloud { revision: number; pictures: Record<string, string> }
type Waiting = { board: Board; score: number; region: string }[];
const cloud = () => store.get<Cloud>('cloud') ?? { revision: 0, pictures: {} };
/** Enough to notice that a picture was taken again. */
const mark = (s: string) => { let h = s.length; for (let i = 30; i < s.length; i += 97) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); };
const toBlob = async (dataUrl: string) => { const raw = atob(dataUrl.slice(dataUrl.indexOf(',') + 1)); return new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))], { type: 'image/jpeg' }); };
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(b); });

const readLocal = (): Progress => { const s = story.safeParse(store.get('save')), rec = store.get<Record<string, number>>('rec') ?? {}, records: Progress['records'] = {}; for (const k of BOARD_IDS) if (rec[k]) records[k] = rec[k]; const { look, home, ...kept } = mine(); return { story: s.success ? s.data : null, records, treasures: { ...kept, ...(look !== NO_LOOK && { look }), ...(home !== NO_HOME && { home }) } }; };
let quiet = false; // our own writes must not start another round
const writeLocal = (p: Progress) => { quiet = true; store.set('rec', { ...store.get<Record<string, number>>('rec'), ...p.records }); if (ui().phase === 'title') { store.set('save', p.story); refreshResume(); } if (p.treasures) { const { look, home } = mine(); takeTreasures(p.treasures); if (mine().look !== look && !ui().panel) dressUp(); if (mine().home !== home) arrangeYard(); } quiet = false; };

let timer: ReturnType<typeof setTimeout> | undefined, running: Promise<void> | null = null, again = false, stopWatching: (() => void) | undefined;
export const syncSoon = (ms = 4000) => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), ms); };
export function syncNow(): Promise<void> {
  if (running) { again = true; return running; }
  running = round().then(() => useOnline.setState({ trouble: false }), e => { if (e instanceof RequestError && e.status === 401) forget(); else { useOnline.setState({ trouble: true }); syncSoon(60_000); } })
    .finally(() => { running = null; if (again) { again = false; syncSoon(500); } });
  return running;
}
async function round() {
  if (!token.get()) return;
  let { revision } = cloud(), saved = await api.writeSave(revision, readLocal());
  for (let i = 0; saved.stale && i < 3; i++) { const merged = saved.save.progress ? mergeProgress(saved.save.progress, readLocal()) : readLocal(); writeLocal(merged); saved = await api.writeSave(saved.save.revision, merged); }
  if (saved.stale) throw new RequestError(409); revision = saved.save.revision;
  const keep = (id: string, m: string) => store.set('cloud', { revision, pictures: { ...cloud().pictures, [id]: m } }); store.set('cloud', { ...cloud(), revision });
  for (const id of MEMORY_IDS) {
    const mine = store.get<Record<string, string>>('mem')?.[id];
    if (mine) { const m = mark(mine); if (!saved.save.memories.includes(id) || cloud().pictures[id] !== m) { await api.writeMemory(id, await toBlob(mine)); keep(id, m); } }
    else if (saved.save.memories.includes(id)) { const got = await toDataUrl(await api.readMemory(id)); quiet = true; store.set('mem', { [id]: got, ...store.get<Record<string, string>>('mem') }); quiet = false; keep(id, mark(got)); }
  }
  await flushScores(); useOnline.setState({ savedAt: saved.save.savedAt });
}
/** Scores wait on the phone until they have really arrived. */
async function flushScores() {
  let list = store.get<Waiting>('scores') ?? [];
  while (list.length) { const s = list[0]!; try { await api.sendScore(s.board, s.score, s.region); } catch (e) { if (!(e instanceof RequestError) || ![400, 422].includes(e.status)) throw e; } list = (store.get<Waiting>('scores') ?? []).slice(1); store.set('scores', list); }
}
function report(board: Board, score: number) {
  const n = Math.round(score); if (n < 1) return; const list = store.get<Waiting>('scores') ?? [], same = list.find(s => s.board === board);
  if (same) same.score = Math.max(same.score, n); else list.push({ board, score: n, region: ui().region }); store.set('scores', list); syncSoon(1500);
}

/** Runs at every start of the game once a child has turned the online village on. */
export async function start(session?: Session) {
  if (session) { token.set(session.token); store.set('cloud', { revision: 0, pictures: {} }); useOnline.setState({ player: session.player }); }
  results.report = report; stopWatching?.(); stopWatching = store.watch(key => { if (!quiet && (key === 'save' || key === 'rec' || key === 'mem' || key === 'mine')) syncSoon(); });
  if (!session) try { useOnline.setState({ player: await api.me() }); } catch (e) { if (e instanceof RequestError && e.status === 401) { forget(); return; } useOnline.setState({ trouble: true }); syncSoon(60_000); return; }
  await syncNow();
}
/** Back to the offline game. What is on this phone stays on it. */
export function forget() { clearTimeout(timer); stopWatching?.(); results.report = undefined; token.set(null); store.set('cloud', null); store.set('scores', null); useOnline.setState({ player: null, savedAt: null, trouble: false }); }
