// Birds, crickets, effects and the drone are made here; the instruments of the music are recordings (music.js).
import { drum, load, note, ready, setMusic, setMusicNight } from './music.js';
let ac, master, music, sfx, night = 0, muted = false, verb, started = false, scale = [0, 2, 4, 7, 9];
const SCALES = { andhra: [0, 2, 4, 7, 9], tamil: [0, 2, 5, 7, 9], karnataka: [0, 2, 4, 7, 9], kerala: [0, 4, 5, 7, 9], bengal: [0, 2, 4, 7, 9], maharashtra: [0, 2, 3, 7, 9], north: [0, 2, 4, 7, 9] };
const now = () => ac.currentTime, R = (a, b) => a + Math.random() * (b - a);
let noiseBuf;
export const setScale = id => { scale = SCALES[id] || scale; setMusic(id, scale); droneTo(1); };
/** Simple note rows that give each part of the world its own air. */
const WORLD = { southasia: [0, 2, 4, 7, 9], eastasia: [0, 2, 5, 7, 10], southeast: [0, 1, 5, 7, 8], arab: [0, 1, 4, 5, 7], central: [0, 2, 3, 7, 8], africa: [0, 3, 5, 7, 10], mediterranean: [0, 2, 3, 5, 7], europe: [0, 2, 4, 5, 7], nordic: [0, 2, 3, 5, 9], slavic: [0, 2, 3, 7, 8], latin: [0, 3, 5, 7, 10], america: [0, 2, 4, 7, 9], oceania: [0, 2, 4, 7, 11] };
export const setStyle = s => { scale = WORLD[s] || scale; setMusic(s, scale); droneTo(s === 'southasia' ? 1 : .25); };
export const setNight = v => { night = v; setMusicNight(v); };
let dg, dv = 1; const droneTo = v => { dv = v; if (dg) dg.gain.setTargetAtTime(v, now(), .6); };
export const isMuted = () => muted;
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : .9, now(), .05); }
let vm = 1, vs = 1, rg, rv = 0;
export function setVolumes(m, s) { vm = m; vs = s; if (music) { music.gain.setTargetAtTime(.5 * m * low, now(), .05); sfx.gain.setTargetAtTime(.8 * s * low, now(), .05); } }
export function setRainSound(v) { rv = v; if (rg) rg.gain.setTargetAtTime(v * .30, now(), .2); }
/** Lowers the music and effects while friends are talking. */
let low = 1; export const duck = on => { low = on ? .35 : 1; setVolumes(vm, vs); };
export const hush = on => { if (ac) on ? ac.suspend() : ac.resume(); };
export function startAudio() {
  if (started) { ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  started = true; ac = new C(); ac.resume();
  master = ac.createGain(); master.gain.value = muted ? 0 : .9; const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
  verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .5; verb.connect(vg).connect(master);
  music = ac.createGain(); music.gain.value = .5 * vm; music.connect(master); music.connect(verb);
  sfx = ac.createGain(); sfx.gain.value = .8 * vs; sfx.connect(master); const sv = ac.createGain(); sv.gain.value = .18; sfx.connect(sv).connect(verb);
  dg = ac.createGain(); dg.gain.value = dv; dg.connect(music); drone(); phrase(); ambience(); void load(ac, music).catch(() => { /* the synthesised flute plays on */ });
  document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
}
const ROOT = 293.66;
function drone() {
  [.25, .375, .5, .502].forEach((m, i) => { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = ROOT * m; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .014; l.frequency.value = .11 + i * .05; lg.gain.value = .009; l.connect(lg).connect(g.gain); o.connect(f).connect(g).connect(dg); o.start(); l.start(); });
}
function flute(freq, at, dur, vol, from) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain(), n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain();
  o.type = 'sine'; o2.type = 'triangle'; for (const [q, m] of [[o, 1], [o2, 2]]) { q.frequency.setValueAtTime((from || freq * .97) * m, at); q.frequency.exponentialRampToValueAtTime(freq * m, at + .09); }
  v.frequency.value = 5.1; vg.gain.setValueAtTime(0, at); vg.gain.linearRampToValueAtTime(freq * .008, at + Math.min(.5, dur * .7)); v.connect(vg); vg.connect(o.frequency);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .08); g.gain.setValueAtTime(vol * .85, at + dur * .7); g.gain.linearRampToValueAtTime(0, at + dur + .12);
  g2.gain.value = .11; n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = freq * 2.2; nf.Q.value = 2; ng.gain.value = .07;
  o.connect(g); o2.connect(g2).connect(g); n.connect(nf).connect(ng).connect(g); g.connect(music); for (const q of [o, o2, v, n]) { q.start(at); q.stop(at + dur + .2); }
}
let deg = 4, last = 0;
function phrase() {
  if (!ac || ready()) return; let at = now() + .1; const slow = 1 + night * .45, n = 5 + (Math.random() * 4 | 0);
  for (let i = 0; i < n; i++) {
    deg += [-1, 1, -2, 2, 1, -1, 0][Math.random() * 7 | 0]; deg = Math.max(-1, Math.min(9, deg)); if (i === n - 1) deg = Math.random() < .6 ? 5 : 0;
    const o = Math.floor(deg / 5), f = ROOT * Math.pow(2, o + scale[((deg % 5) + 5) % 5] / 12) * (night > .5 ? 1 : 1), d = [.38, .38, .75, .75, 1.1][Math.random() * 5 | 0] * slow * (i === n - 1 ? 2 : 1);
    flute(f, at, d * .95, .13, last); last = f; at += d;
  }
  setTimeout(phrase, (at - now() + R(1.2, 3.2)) * 1000);
}
function tone(f0, f1, dur, vol, type = 'sine', at = now(), out = sfx) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0004, at + dur); o.connect(g).connect(out); o.start(at); o.stop(at + dur + .03); }
function noise(dur, vol, f, q = 1, type = 'bandpass', at = now(), f1) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, at); if (f1) b.frequency.exponentialRampToValueAtTime(f1, at + dur); b.Q.value = q; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .01); g.gain.exponentialRampToValueAtTime(.0004, at + dur); n.connect(b).connect(g).connect(sfx); n.start(at, Math.random()); n.stop(at + dur + .05); }
function ambience() {
  const w = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); w.buffer = noiseBuf; w.loop = true; wf.type = 'lowpass'; wf.frequency.value = 480; wg.gain.value = .028; l.frequency.value = .09; lg.gain.value = .015; l.connect(lg).connect(wg.gain); w.connect(wf).connect(wg).connect(sfx); w.start(); { const n = ac.createBufferSource(), a = ac.createBiquadFilter(), b = ac.createBiquadFilter(); rg = ac.createGain(); n.buffer = noiseBuf; n.loop = true; a.type = 'highpass'; a.frequency.value = 700; b.type = 'lowpass'; b.frequency.value = 5200; rg.gain.value = rv * .30; n.connect(a).connect(b).connect(rg).connect(sfx); n.start(); } l.start();
  (function bird() { if (night < .6 && rv < .3 && !document.hidden) { const b = R(2300, 4200), k = 2 + (Math.random() * 4 | 0), kind = Math.random(); for (let i = 0; i < k; i++) kind < .25 ? tone(b * .5, b * .62, .3, .012 * (1 - night), 'sine', now() + i * .42) : tone(b * R(.9, 1.1), b * R(.7, 1.4), R(.05, .13), .02 * (1 - night), 'sine', now() + i * R(.1, .18)); } setTimeout(bird, R(700, 3000)); })();
  (function cricket() { if (night > .3 && !document.hidden) { const f = R(4100, 4700); for (let i = 0; i < 4; i++) tone(f, f, .045, .013 * night, 'triangle', now() + i * .062); } setTimeout(cricket, R(260, 620)); })();
}
const FX = {
  thunder: () => { noise(2.6, .5, 160, .5, 'lowpass', now(), 50); noise(1.4, .3, 90, .6, 'lowpass', now() + .5, 40); }, shutter: () => { noise(.03, .25, 3200, 2); noise(.04, .2, 2400, 2, 'bandpass', now() + .07); },
  tap: () => tone(620, 820, .08, .10), step: () => noise(.07, .05, 300, .8, 'lowpass'), jump: () => tone(260, 520, .16, .10, 'triangle'), land: () => noise(.12, .14, 220, .8, 'lowpass'),
  splash: () => { noise(.5, .32, 1500, .7, 'bandpass', now(), 500); for (let i = 0; i < 6; i++) tone(R(500, 1100), R(900, 1700), .08, .05, 'sine', now() + .08 + i * .06); },
  creak: () => tone(190, 240, .22, .05, 'sawtooth'), pop: () => tone(420, 900, .12, .14), flower: () => [0, 4, 7, 12].forEach((s, i) => tone(587 * 2 ** (s / 12), 587 * 2 ** (s / 12), .45, .09, 'triangle', now() + i * .07)),
  win: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(440 * 2 ** (s / 12), 440 * 2 ** (s / 12), .7, .10, 'triangle', now() + i * .09)),
  bell: () => { for (const m of [1, 2.76, 5.4]) tone(880 * m, 880 * m, 1.1 / m, .06 / m); }, clack: () => { noise(.06, .4, 1800, 2); tone(900, 500, .07, .16, 'square'); }, click: () => { tone(2100, 1700, .06, .16); tone(3300, 3000, .04, .08); },
  whoosh: () => noise(.35, .12, 500, 1, 'bandpass', now(), 1700), giggle: () => { for (let i = 0; i < 5; i++) tone(R(620, 760), R(820, 960), .09, .07, 'triangle', now() + i * .12); },
  moo: () => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), a = now(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, a); o.frequency.linearRampToValueAtTime(165, a + .35); o.frequency.linearRampToValueAtTime(110, a + 1.3); f.type = 'lowpass'; f.frequency.setValueAtTime(300, a); f.frequency.linearRampToValueAtTime(800, a + .4); f.frequency.linearRampToValueAtTime(300, a + 1.3); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.16, a + .2); g.gain.linearRampToValueAtTime(0, a + 1.4); o.connect(f).connect(g).connect(sfx); o.start(); o.stop(a + 1.5); },
  bark: () => [0, .17].forEach(d => { tone(420, 210, .1, .13, 'sawtooth', now() + d); noise(.08, .1, 900, 1, 'bandpass', now() + d); }), voice: p => tone(p * R(.95, 1.05), p * R(.9, 1.15), .07, .022, 'triangle'),
};
/** The sound of an engine: a slow thump for the motorbike, a putter for the auto, a hum for the car, ticking for the cycle. `v` is 0 at rest and 1 at full speed. */
const MOTOR = { motorbike: [34, 62, 'sawtooth', 260, .15, 8, .85], auto: [52, 88, 'square', 480, .045, 13, .7], car: [44, 92, 'triangle', 300, .11, 0, 0], cycle: [0, 0, 'triangle', 900, 0, 0, 0] };
let mot, tick = 0;
export function motor(kind, v = 0) {
  if (!ac) return; const at = now(); if (mot && mot.kind !== kind) { const m = mot; mot = null; m.g.gain.setTargetAtTime(0, at, .12); for (const o of [m.o, m.l]) o.stop(at + .7); } if (!kind || !MOTOR[kind]) return; const [f0, f1, type, cut, vol, beat, deep] = MOTOR[kind];
  if (kind === 'cycle') { if (v > .05 && !muted && at > tick) { tick = at + .34 - v * .24; noise(.012, .035, 3600, 3); } return; }
  if (!mot) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), a = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = type; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 1.2; g.gain.value = 0; a.gain.value = 1 - deep / 2; lg.gain.value = deep / 2; l.type = 'square'; l.frequency.value = beat || 1; l.connect(lg).connect(a.gain); o.connect(f).connect(a).connect(g).connect(sfx); o.start(); l.start(); mot = { kind, o, f, g, l }; }
  mot.o.frequency.setTargetAtTime(f0 + (f1 - f0) * v, at, .15); mot.f.frequency.setTargetAtTime(cut * (1 + v * .9), at, .15); mot.g.gain.setTargetAtTime(vol * (.55 + .45 * v), at, .1); if (beat) mot.l.frequency.setTargetAtTime(beat * (.6 + v * 1.1), at, .15);
}
export const horn = kind => { if (!ac || muted || ac.state !== 'running') return; if (kind === 'cycle') { for (const d of [0, .16]) for (const m of [1, 2.7]) tone(1900 * m, 1900 * m, .5 / m, .05 / m, 'sine', now() + d); } else for (const [f, d] of { motorbike: [[420, 0], [420, .22]], car: [[392, 0], [494, 0]], auto: [[310, 0], [310, .18], [370, .36]] }[kind]) { tone(f, f * .985, kind === 'car' ? .4 : .15, .07, 'sawtooth', now() + d); } };
export const play = (n, a) => { if (ac && !muted && ac.state === 'running') FX[n](a); };
/** A note or a drum beat that the child plays. Without the recordings a plain tone answers. */
export const playNote = (d, vol = .7) => { if (ac && !muted && !note(d, vol, sfx)) tone(ROOT * 2 ** (d / 5), ROOT * 2 ** (d / 5), .5, .12, 'triangle'); };
export const playDrum = l => { if (ac && !muted && !drum(l, 1, sfx)) noise(.12, .3, l === 'D' || l === 'F' ? 160 : 700, 1, 'lowpass'); };
