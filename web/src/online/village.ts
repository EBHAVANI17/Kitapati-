import { Client, type Room } from '@colyseus/sdk';
import { NICKNAMES, POSES, SEND_MS, type Nickname } from '@mitti/shared';
import { begin, S } from '../engine/game.js';
import { t } from '../engine/i18n.js';
import { toast } from '../engine/ui.js';
import { visitors } from '../engine/visitors.js';
import { setUI, ui } from '../store';
import { API, api } from './api';
import { live } from './hooks';
import { leaveVoice, prepareVoice, voiceRoster } from './voice';

interface Villager { word: number; number: number; girl: boolean; x: number; y: number; z: number; ry: number; speed: number; pose: number; voice: boolean }
interface VillageState { villagers?: Map<string, Villager> }

export const nameOf = (n: Nickname) => `${t('n_' + NICKNAMES[n.word])} ${new Intl.NumberFormat(document.documentElement.lang, { useGrouping: false }).format(n.number)}`;

let room: Room<any, VillageState> | null = null, timer: ReturnType<typeof setInterval> | undefined, last = '';
const poseNow = () => { const p = S.player.pose; return Math.max(0, p.startsWith('sit') ? POSES.indexOf('sit') : p.startsWith('carry') ? POSES.indexOf('carry') : POSES.indexOf(p as typeof POSES[number])); };
const round = (n: number) => Math.round(n * 100) / 100;

function sendMe() {
  if (S.mode !== 'play' || !room) return; const P = S.player, m = { x: round(P.pos.x), y: round(P.pos.y), z: round(P.pos.z), ry: round(Math.atan2(Math.sin(P.ry), Math.cos(P.ry))), speed: round(Math.min(8, Math.max(0, P.speed))), pose: poseNow() };
  const s = JSON.stringify(m); if (s === last) return; last = s; room.send('move', m);
}
function show(state: VillageState) {
  const all: object[] = []; state.villagers?.forEach((v, id) => { if (id !== room?.sessionId) all.push({ id, name: nameOf(v), look: v.number, girl: v.girl, x: v.x, y: v.y, z: v.z, ry: v.ry, speed: v.speed, pose: POSES[v.pose] ?? 'idle' }); });
  const n = all.length + 1; visitors.sync(all); voiceRoster([...(state.villagers ?? [])].filter(([id, v]) => v.voice && id !== room?.sessionId).map(([id]) => id)); if (n !== ui().children) { setUI({ children: n }); if (S.mode === 'play' && !S.busy) toast(t('o_here', { n }), 1800, true); }
}
function stop() { clearInterval(timer); leaveVoice(); room = null; last = ''; visitors.clear(); setUI({ children: 0 }); live.leave = undefined; }

/** Takes a place in a village, then starts free play in it. Playing goes on alone if the connection is lost. */
export async function enterVillage(code?: string) {
  live.leave?.(); const { seat, voice } = await api.enterVillage(ui().region, ui().who, code), joined = await new Client(API).consumeSeatReservation<VillageState>(seat); room = joined; if (voice) prepareVoice(joined, voice);
  live.leave = () => { stop(); void joined.leave().catch(() => { }); };
  joined.onStateChange(state => { if (room === joined) show(state); }); joined.onError(() => { });
  joined.onLeave(() => { if (room !== joined) return; stop(); if (S.mode === 'play') toast(t('o_lost'), 2500, true); });
  timer = setInterval(sendMe, SEND_MS); setUI({ together: false }); void begin(null, true);
}
