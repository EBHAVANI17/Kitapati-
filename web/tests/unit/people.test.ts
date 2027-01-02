import { describe, expect, it } from 'vitest';
import { festival, worldDate } from '../../src/world/calendar';
import { country } from '../../src/world/countries';
import { celebration, dayName, NAMED, WORLD_DAYS } from '../../src/world/days';
import { jobName, label, PEOPLE, personOf, story } from '../../src/world/people';

const LANGS = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'bn', 'mr'];
const SCRIPT: Record<string, RegExp> = { hi: /[\u0900-\u097f]/, te: /[\u0c00-\u0c7f]/, ta: /[\u0b80-\u0bff]/, kn: /[\u0c80-\u0cff]/, ml: /[\u0d00-\u0d7f]/, bn: /[\u0980-\u09ff]/, mr: /[\u0900-\u097f]/ };
describe('the people who inspire', () => {
  it('have a full story in all eight languages, each in its own script', () => { for (const l of LANGS) for (const p of PEOPLE) { const s = story(p.id, l); expect(s.lang).toBe(l); expect(s.lines, `${l} ${p.id}`).toHaveLength(2); for (const x of [s.name, ...s.lines, jobName(p.job, l)]) { expect(x.length).toBeGreaterThan(1); if (l !== 'en') { expect(x, `${l} ${p.id}`).toMatch(SCRIPT[l]!); for (const o in SCRIPT) if (SCRIPT[o]!.source !== SCRIPT[l]!.source) expect(x.replace(/[।॥]/g, ''), `${l} ${p.id}`).not.toMatch(SCRIPT[o]!); } } } expect(story('moser', 'ja').lang).toBe('en'); });
  it('have a workplace that can be built, in a country that exists', () => { for (const p of PEOPLE) { expect(country(p.country), p.id).toBeTruthy(); for (const q of p.parts) { expect([q.x, q.y, q.z, q.w, q.h, q.d].every(Number.isFinite), p.id).toBe(true); expect(Math.abs(q.x) + q.w / 2, p.id).toBeLessThan(2.3); } } });
  it('take turns, day after day', () => { const india = PEOPLE.filter(p => p.country === 'IN').length; expect(new Set(Array.from({ length: india }, (_, i) => personOf(i + 1, 'IN').id)).size).toBe(india); expect(new Set(Array.from({ length: PEOPLE.length }, (_, i) => personOf(i + 1, 'FR').id)).size).toBe(PEOPLE.length); expect(personOf(40, 'KE').id).toBe('tabichi'); });
});
describe('a celebration every day', () => {
  it('has a name on every day from 1 January 2027, everywhere', () => { for (let i = 0; i < 800; i++) { const d = worldDate(new Date(2027, 0, 1 + i, 12)); for (const c of ['IN', 'FR', 'KE', 'JP']) for (const l of LANGS) { const q = celebration(d, c, l); expect(q.name.length).toBeGreaterThan(2); if (l !== 'en') expect(q.name, `${d} ${c} ${l}`).toMatch(SCRIPT[l]!); } } });
  it('knows its festivals', () => { const on = (m: number, d: number, c = 'IN') => celebration(new Date(2027, m - 1, d, 12), c, 'en'); expect(on(1, 1)).toMatchObject({ name: 'New Year', big: true }); expect(on(10, 29).name).toBe('Diwali'); expect(on(10, 9).name).toBe('Dussehra'); expect(on(9, 12).name).toBe('Onam'); expect(on(6, 5, 'BR').name).toBe('World Environment Day'); expect(on(1, 2).name).toContain('Thank-you day'); });
  it('has every name in every language', () => { for (const n of [...NAMED, ...WORLD_DAYS]) for (const l of LANGS.slice(1)) expect(dayName(n, l), `${n} ${l}`).toMatch(SCRIPT[l]!); for (let i = 0; i < 366; i++) for (const c of ['IN', 'TH', 'JP', 'IE', 'PE', 'CA', 'US', 'FR', 'CN', 'MX', 'IR', 'EG']) { const f = festival(new Date(2027, 0, 1 + i, 12), c); if (f) expect(NAMED).toContain(f); } for (const k of ['people', 'teller', 'places', 'visit', 'thanks'] as const) for (const l of LANGS) expect(label(k, l)).toBeTruthy(); });
});
