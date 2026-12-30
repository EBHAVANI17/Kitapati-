import type { Room } from '@colyseus/sdk';
import type { VoiceSignal } from '@mitti/shared';
import { duck } from '../engine/audio.js';
import { S } from '../engine/game.js';
import { visitors } from '../engine/visitors.js';
import { setUI, ui } from '../store';

/**
 * Live voice for a village of friends. Sound goes straight from phone to phone (WebRTC), encrypted;
 * the server only introduces the phones to each other and never hears or stores anything.
 */
interface Peer { pc: RTCPeerConnection; audio: HTMLAudioElement; tries: number }
const peers = new Map<string, Peer>(), LOUD = .02;
let room: Room | null = null, ice: RTCConfiguration = {}, mic: MediaStream | null = null, meter: AnalyserNode | null = null, ctx: AudioContext | null = null, timer: ReturnType<typeof setInterval> | undefined, others = new Set<string>(), offs: (() => void)[] = [];

const send = (to: string, type: VoiceSignal['type'], sdp: string) => room?.send('signal', { to, type, sdp } satisfies VoiceSignal);
const hearing = () => { for (const p of peers.values()) p.audio.muted = ui().muted; };
const micLive = () => { const on = ui().voice === 'on' && !document.hidden && !ui().paused; mic?.getAudioTracks().forEach(t => { t.enabled = on; }); };

/** Waits for this phone's addresses so that one message is enough, but never longer than a moment. */
const gathered = (pc: RTCPeerConnection) => new Promise<void>(done => {
  if (pc.iceGatheringState === 'complete') return done(); const end = () => { clearTimeout(t); done(); }, t = setTimeout(end, 2000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') end(); });
});
function open(id: string, tries = 0): Peer {
  close(id); const pc = new RTCPeerConnection(ice), audio = new Audio(), p: Peer = { pc, audio, tries }; audio.autoplay = true; audio.muted = ui().muted; peers.set(id, p);
  pc.ontrack = e => { audio.srcObject = e.streams[0] ?? new MediaStream([e.track]); void audio.play().catch(() => { }); };
  pc.onconnectionstatechange = () => { if (peers.get(id) !== p) return; if (pc.connectionState === 'connected') p.tries = 0; if (pc.connectionState === 'failed') { close(id); if (caller(id) && tries < 4) setTimeout(() => { if (others.has(id) && !peers.has(id)) void call(id, tries + 1); }, 1500 * (tries + 1)); } };
  return p;
}
function close(id: string) { const p = peers.get(id); if (!p) return; peers.delete(id); p.pc.onconnectionstatechange = p.pc.ontrack = null; p.pc.close(); p.audio.srcObject = null; visitors.speaking(id, false); }
/** Of every two phones exactly one calls, so calls never cross. */
const caller = (id: string) => !!room && room.sessionId < id;
async function call(id: string, tries = 0) {
  const { pc } = open(id, tries), track = mic?.getAudioTracks()[0]; if (track) pc.addTrack(track, mic!); else pc.addTransceiver('audio', { direction: 'recvonly' });
  try { await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (peers.get(id)?.pc === pc) send(id, 'offer', pc.localDescription!.sdp); } catch { if (peers.get(id)?.pc === pc) close(id); }
}
async function heard({ from, type, sdp }: { from: string; type: VoiceSignal['type']; sdp: string }) {
  if (ui().voice === 'off') return;
  try {
    if (type === 'answer') { const pc = peers.get(from)?.pc; if (pc?.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type, sdp }); return; }
    const { pc } = open(from); await pc.setRemoteDescription({ type, sdp }); const track = mic?.getAudioTracks()[0]; if (track) pc.addTrack(track, mic!);
    await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); if (peers.get(from)?.pc === pc) send(from, 'answer', pc.localDescription!.sdp);
  } catch { close(from); }
}

/** Moves the mouths of whoever is speaking, mine too, so it is clear that the microphone works. */
function listen() {
  micLive(); hearing();
  for (const [id, { pc }] of peers) visitors.speaking(id, pc.getReceivers().some(r => r.getSynchronizationSources?.().some(s => (s.audioLevel ?? 0) > LOUD)));
  let me = false; if (meter && ui().voice === 'on') { const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d); me = Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length) > LOUD && !!mic?.getAudioTracks()[0]?.enabled; }
  if (me) S.player.talk = .25; if (me !== ui().speaking) setUI({ speaking: me });
}

/** Called for every change in the village: who has voice on? */
export function voiceRoster(ids: string[]) {
  others = new Set(ids); if (ui().voice === 'off') return;
  for (const id of peers.keys()) if (!others.has(id)) close(id);
  for (const id of others) if (!peers.has(id) && caller(id)) void call(id);
}
/** Gets voice ready for a village of friends; nothing is switched on yet. */
export function prepareVoice(r: Room, servers: RTCConfiguration) { room = r; ice = servers; offs = [r.onMessage('signal', heard)]; setUI({ voiceReady: typeof RTCPeerConnection === 'function' && !!navigator.mediaDevices }); }

/** Turns voice on. A child who refuses the microphone can still listen. */
export async function startVoice() {
  if (!room || ui().voice !== 'off') return; const mine = room;
  const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch(() => null);
  if (room !== mine || ui().voice !== 'off') { got?.getTracks().forEach(t => t.stop()); return; } mic = got;
  if (mic) { ctx = new AudioContext(); void ctx.resume(); meter = ctx.createAnalyser(); meter.fftSize = 512; ctx.createMediaStreamSource(mic).connect(meter); mic.getAudioTracks()[0]!.onended = () => setUI({ voice: 'listen' }); }
  setUI({ voice: mic ? 'on' : 'listen' }); duck(true); clearInterval(timer); timer = setInterval(listen, 120); room.send('voice', { on: true }); voiceRoster([...others]);
}
export const toggleMic = () => { const v = ui().voice; if (v === 'on' || v === 'muted') { setUI({ voice: v === 'on' ? 'muted' : 'on' }); micLive(); } };
/** Hangs up and lets go of the microphone. */
export function stopVoice() {
  clearInterval(timer); if (ui().voice !== 'off') room?.send('voice', { on: false }); for (const id of [...peers.keys()]) close(id);
  mic?.getTracks().forEach(t => t.stop()); void ctx?.close(); mic = meter = ctx = null; duck(false); setUI({ voice: 'off', speaking: false });
}
export function leaveVoice() { const r = room; room = null; stopVoice(); offs.forEach(f => f()); offs = []; others.clear(); if (r) setUI({ voiceReady: false }); }
document.addEventListener('visibilitychange', micLive);
/** For the browser tests. */
export const voicePeers = peers;
