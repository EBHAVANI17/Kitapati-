// The music: recordings of real instruments (tools/sounds.py), arranged afresh while the game is played.
let ac, out, kit = null, loading, style = 'india', scale = [0, 2, 4, 7, 9], night = 0, root = 293.66, next = 0, beat = 0, tune = [], deg = 4, timer;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

/** lead: who sings. pluck: who keeps the harmony. beat: one letter for each half beat; D low drum, T high, t soft, s shaker, k clap, c cymbal, b bell, F and f frame drum. */
const STYLES = {
  india: { lead: 'flute', pluck: 'zither', bpm: 84, beat: 'D.tTt.T.D.tTt.Tc' }, tamil: { lead: 'flute', pluck: 'zither', bpm: 92, beat: 'D.TtT.tD.TtT.c' }, bengal: { lead: 'flute', pluck: 'strum', bpm: 78, beat: 'D.tTt.D.tTt.' }, kerala: { lead: 'flute', pluck: 'zither', bpm: 80, beat: 'D.t.T.t.D.tTt.T.' }, maharashtra: { lead: 'flute', pluck: 'zither', bpm: 98, beat: 'D.tTD.T.D.tTD.Tc' },
  eastasia: { lead: 'zither', pluck: 'flute', bpm: 62, beat: 'b.......f.......' }, southeast: { lead: 'balafon', pluck: 'zither', bpm: 88, beat: 'F...b...F.f.b...' }, arab: { lead: 'strum', pluck: 'strum', bpm: 94, beat: 'DT.TD.T.' }, central: { lead: 'strum', pluck: 'strum', bpm: 100, beat: 'F..fF.f.' },
  africa: { lead: 'kalimba', pluck: 'balafon', bpm: 104, beat: 'F.sfs.F.s.fsF.s.' }, mediterranean: { lead: 'strum', pluck: 'harp', bpm: 102, beat: 'F.k.F.kk' }, europe: { lead: 'harp', pluck: 'harp', bpm: 84, beat: 'f.....f.....' }, nordic: { lead: 'flute', pluck: 'harp', bpm: 70, beat: 'F.......f.......' }, slavic: { lead: 'strum', pluck: 'strum', bpm: 108, beat: 'F.c.F.cc' },
  latin: { lead: 'strum', pluck: 'harp', bpm: 104, beat: 'FssTs.FsTs.s' }, america: { lead: 'strum', pluck: 'strum', bpm: 100, beat: 'F.k.F.k.' }, oceania: { lead: 'balafon', pluck: 'strum', bpm: 84, beat: 'F.s.f.s.F.s.F.s.' },
};
const HIT = { D: ['drum', 0, .5], T: ['drum', 1, .34], t: ['drum', 3, .2], s: ['shaker', 0, .22], k: ['clap', 0, .22], c: ['cymbal', 0, .16], b: ['bell', 0, .2], F: ['frame', 1, .5], f: ['frame', 3, .3] };

export function load(context, target) {
  ac = context; out = target;
  return loading ||= (async () => {
    const r = await fetch('assets/sound.bin'); if (!r.ok) throw new Error('sound.bin ' + r.status); const all = await r.arrayBuffer(), n = new DataView(all).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))), got = {};
    await Promise.all(Object.entries(head).map(async ([k, list]) => { got[k] = (await Promise.all(list.map(async ([f, at, len]) => ({ f, b: await ac.decodeAudioData(all.slice(4 + n + at, 4 + n + at + len)) })))).sort((a, b) => a.f - b.f); })); kit = got; next = ac.currentTime + .2; clearInterval(timer); timer = setInterval(plan, 120);
  })();
}
export const ready = () => !!kit;
export function setMusic(name, notes) { style = STYLES[name] ? name : 'india'; if (notes) scale = notes; beat = 0; tune = []; }
export const setMusicNight = v => { night = v; };

function sound(name, i, f, at, vol, to = out, len = 0) {
  const all = kit?.[name]; if (!all) return; const s = f ? all.reduce((a, b) => Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a) : all[i % all.length], n = ac.createBufferSource(), g = ac.createGain(); n.buffer = s.b; n.playbackRate.value = f ? f / s.f : R(.985, 1.015); g.gain.value = vol; if (len) { g.gain.setValueAtTime(vol, at + len); g.gain.linearRampToValueAtTime(0, at + len + .18); } n.connect(g).connect(to); n.start(at); if (len) n.stop(at + len + .2);
}
const hz = d => root * Math.pow(2, Math.floor(d / 5) + scale[((d % 5) + 5) % 5] / 12);
/** One note of the local scale, for the games: d counts steps up from the home note. */
export function note(d, vol = .5, to = out, name) { if (!kit) return false; const s = STYLES[style]; sound(name || (s.lead === 'flute' ? 'zither' : s.lead), 0, hz(d), ac.currentTime + .01, vol, to); return true; }
export function drum(letter, vol = 1, to = out) { if (!kit) return false; const [n, i, v] = HIT[letter]; sound(n, i, 0, ac.currentTime + .01, v * vol * 1.6, to); return true; }

/** A new tune of two answering halves; the same opening comes back, which is what makes it a tune. */
function compose(len) {
  const half = []; let left = len / 2; while (left > 0) { const d = Math.min(left, pick(night > .5 ? [2, 4, 4] : [1, 1, 2, 2, 2, 3, 4])); deg = Math.max(-1, Math.min(8, deg + pick([-2, -1, -1, 0, 1, 1, 2]))); half.push([deg, d, Math.random() < .14]); left -= d; }
  const again = half.map(n => n.slice()); again[again.length - 1][0] = pick([0, 5]); let at = 0; const t = new Map(); for (const [d, l, rest] of [...half, ...again]) { if (!rest) t.set(at, [d, l]); at += l; } return t;
}
function plan() {
  if (!kit || ac.state !== 'running') return; const now = ac.currentTime; if (next < now) next = now + .05; const s = STYLES[style], half = 30 / (s.bpm * (1 - night * .28)), bar = s.beat.length;
  while (next < now + .6) {
    const i = beat % bar, n = Math.floor(beat / bar), part = n % 12; if (i === 0 && n % 4 === 0) { tune = compose(bar * 2); tune.len = bar * 2; } const sings = part % 6 < 4, drums = night < .5 && part >= 2;
    if (drums && HIT[s.beat[i]]) { const [name, k, v] = HIT[s.beat[i]]; sound(name, k, 0, next + R(0, .006), v * (i === 0 ? 1 : R(.6, .85)) * (part < 4 ? .6 : 1)); }
    const m = sings && tune.get(beat % tune.len); if (m) sound(s.lead, 0, hz(m[0]) * (s.lead === 'flute' && m[0] < 3 ? 2 : 1), next + R(0, .012), s.lead === 'flute' ? .2 : .42, out, s.lead === 'flute' ? m[1] * half * .96 : 0);
    if (i % 4 === 0 && (i === 0 || Math.random() < .55)) { const d = i === 0 ? [0, 3, 1, 3][n % 4] - 5 : pick([0, 2, 3]) - (Math.random() < .5 ? 5 : 0); sound(s.pluck, 0, hz(d), next, s.pluck === 'flute' ? .1 : .26 * R(.8, 1), out, s.pluck === 'flute' ? half * 3.6 : 0); }
    if (!sings && i % 2 === 0 && Math.random() < .5) sound(s.pluck === 'flute' ? s.lead : s.pluck, 0, hz(pick([0, 1, 2, 3, 4, 5])), next, .22);
    beat++; next += half;
  }
}
