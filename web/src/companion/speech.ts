import { duck } from '../engine/audio.js';
import { friendTalks } from '../engine/game.js';
import { ui } from '../store';

/** Hearing and speaking, through the browser or, in the Android app, through the phone itself. */
interface Phone { canListen(): boolean; listen(lang: string): void; stop(): void; speak(text: string, lang: string): void; hush(): void }
const phone = (): Phone | undefined => (window as any).MittiSpeech, Recognizer = () => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
/** Languages without a region get their most common one, because speech services ask for it. */
const full = (tag: string) => { if (tag.includes('-')) return tag === 'zh-HK' ? 'yue-Hant-HK' : tag; try { const l = new Intl.Locale(tag).maximize(); return l.region ? `${tag}-${l.region}` : tag; } catch { return tag; } };

export const canListen = () => phone()?.canListen() ?? !!Recognizer();
export type HearingProblem = 'denied' | 'silence' | 'unavailable';
let stopListening: (() => void) | null = null;
/** Resolves with what was said. `partial` shows the words while they come. */
export function listen(lang: string, partial: (text: string) => void): Promise<string> {
  stopListening?.(); hush();
  return new Promise((done, fail) => {
    let text = '', over = false; const end = (problem?: HearingProblem) => { if (over) return; over = true; stopListening = null; clearTimeout(limit); duck(false); if (text.trim()) done(text.trim()); else fail(problem ?? 'silence'); }, limit = setTimeout(() => stopListening?.(), 15_000); duck(true);
    const app = phone(); if (app) { stopListening = () => { app.stop(); setTimeout(end, 1200); }; (window as any).mittiHeard = (kind: string, words: string) => { if (over) return; if (kind === 'partial' || kind === 'final') { text = words; partial(words); } if (kind === 'final') end(); if (kind === 'denied' || kind === 'silence' || kind === 'unavailable') end(kind); }; app.listen(full(lang)); return; }
    const R = Recognizer(); if (!R) return end('unavailable'); const r = new R(); r.lang = full(lang); r.interimResults = true; r.continuous = false; r.maxAlternatives = 1; stopListening = () => { r.stop(); setTimeout(end, 1200); };
    r.onresult = (e: any) => { text = [...e.results].map((x: any) => x[0].transcript).join(' '); partial(text); }; r.onerror = (e: any) => end(e.error === 'not-allowed' ? 'denied' : e.error === 'no-speech' || e.error === 'aborted' ? 'silence' : 'unavailable'); r.onend = () => end(); try { r.start(); } catch { end('unavailable'); }
  });
}
export const finishListening = () => stopListening?.();

let ending: (() => void) | null = null;
/** Speaks aloud. Resolves with false when this phone has no voice for the language, or when the sound is off. */
export function speak(text: string, lang: string): Promise<boolean> {
  hush(); if (ui().muted) return Promise.resolve(false); const tag = full(lang), base = lang.split('-')[0]!;
  return new Promise(done => {
    let over = false; const end = (ok: boolean) => { if (over) return; over = true; clearTimeout(limit); ending = null; duck(false); friendTalks(false); done(ok); }, limit = setTimeout(() => end(true), 4000 + text.length * 180); ending = () => end(true); const begin = () => { duck(true); friendTalks(true); };
    const app = phone(); if (app) { (window as any).mittiSpoke = (kind: string) => { if (kind === 'start') begin(); else end(kind === 'done'); }; app.speak(text, tag); return; }
    const s = window.speechSynthesis; if (!s) return end(false); const voices = s.getVoices(), fits = voices.filter(v => v.lang.toLowerCase().replace('_', '-').split('-')[0] === base); if (voices.length && !fits.length) return end(false);
    const u = new SpeechSynthesisUtterance(text); u.lang = tag; const voice = fits.find(v => v.lang.replace('_', '-') === tag) ?? fits[0]; if (voice) u.voice = voice; u.pitch = 1.25; u.rate = .95; u.onstart = begin; u.onend = () => end(true); u.onerror = () => end(false); s.speak(u);
  });
}
export function hush() { ending?.(); phone()?.hush(); window.speechSynthesis?.cancel(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { hush(); stopListening?.(); } });
