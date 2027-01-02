import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { homeCode, lookCode, mergeProgress, treasures } from '@mitti/shared';
import { EXTRA_AFTER, outfit } from '../../src/engine/wardrobe.js';
import { KEEPSAKES } from '../../src/engine/five.js';
import { RECIPES } from '../../src/engine/recipes.js';
import { PEOPLE } from '../../src/world/people';
import { SPOTS, thing, THINGS } from '../../src/world/home';

const data = new Map<string, string>();
beforeEach(() => { data.clear(); vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(new Date(2027, 0, 5, 12)); vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } }); });
const load = async () => ({ kid: await import('../../src/kid/treasures'), gate: await import('../../src/kid/allow') });

describe('treasures', () => {
  it('gives one gift a day and takes nothing for missed days', async () => {
    const { kid } = await load(); expect(kid.openGift()).toStrictEqual(KEEPSAKES[0]); expect(kid.openGift()).toBeNull(); expect(kid.giftWaiting()).toBe(false);
    vi.setSystemTime(new Date(2027, 1, 20, 12)); expect(kid.giftWaiting()).toBe(true); expect(kid.openGift()).toStrictEqual(KEEPSAKES[1]); expect(kid.giftCount()).toBe(2);
  });
  it('gives an extra gift once when the three little things are done', async () => {
    const { kid } = await load(), { person, country } = kid.littleThings(); expect(kid.played()).toBe(false); expect(kid.met(person.id)).toBe(false); expect(kid.visited(country)).toBe(true); expect(kid.visited(country)).toBe(false); expect(kid.giftCount()).toBe(1);
    expect(kid.mine().stamps).toEqual([country]); vi.setSystemTime(new Date(2027, 0, 6, 12)); kid.littleThings(); expect(kid.useDay.getState().done).toEqual([]);
  });
  it('always stays small and valid enough to be saved online', async () => { const { kid } = await load(); kid.setLook('1.2.3.4.5.8'); kid.setHome('11.1.0.0.0.0.0.2'); kid.openGift(); expect(treasures.safeParse(kid.mine()).success).toBe(true); });
  it('joins what two phones collected', async () => {
    const empty = { story: null, records: {} }, t = { gifts: ['2027-01-01'], bonus: [], stamps: ['IN'], met: [], made: ['naik'], trees: [] };
    expect(mergeProgress({ ...empty, treasures: { ...t, look: '1.1.1.1.1.1' } }, { ...empty, treasures: { ...t, gifts: ['2027-01-02'], stamps: ['JP'] } }).treasures).toMatchObject({ look: '1.1.1.1.1.1', gifts: ['2027-01-01', '2027-01-02'], stamps: ['IN', 'JP'], made: ['naik'] });
  });
});
describe('the grown-ups decide', () => {
  it('starts with everything switched off and remembers a choice', async () => { let { gate } = await load(); for (const d of ['talk', 'ai', 'online', 'voice'] as const) expect(gate.allowed(d)).toBe(false); gate.allow({ talk: true }); vi.resetModules(); ({ gate } = await load()); expect(gate.allowed('talk')).toBe(true); expect(gate.allowed('ai')).toBe(false); });
  it('asks for a break after the chosen time, gives more when asked and starts afresh the next day', async () => {
    const { gate } = await load(); gate.allow({ minutes: 20 }); gate.spend(19 * 60); expect(gate.useRest.getState().over).toBe(false); gate.spend(60); expect(gate.useRest.getState().over).toBe(true); gate.moreTime(); expect(gate.useRest.getState().over).toBe(false); gate.spend(15 * 60); expect(gate.useRest.getState().over).toBe(true);
    vi.setSystemTime(new Date(2027, 0, 6, 12)); gate.spend(10); expect(gate.useRest.getState().over).toBe(false);
  });
});
describe('look, home and hands-on work', () => {
  const base = { top: 1, bottom: 2, trim: 3, pat: [1, 1, 5], hide: [] as number[] };
  it('keeps the clothes of the village for zero', () => { const d = outfit(base, '0.0.0.0.0.0'); expect(d.look).toEqual(base); expect(d.skin).toBeUndefined(); expect(outfit(base, '1.0.0.3.1.2').look).toMatchObject({ bottom: 2, pat: [2, 2, 5], hide: [1] }); });
  it('has things for every place in the yard and codes that the server accepts', () => { expect(THINGS).toHaveLength(11); expect(thing(0)).toBeUndefined(); expect(thing(11)?.parts.length).toBeGreaterThan(5); expect(homeCode.safeParse(SPOTS.map(() => 11).join('.')).success).toBe(true); expect(lookCode.safeParse('12.12.12.5.6.8').success).toBe(true); expect(Math.max(...EXTRA_AFTER, ...THINGS.map(t => t.after))).toBeLessThanOrEqual(KEEPSAKES.length); });
  it('has something to make with every inspiring person', () => { expect(Object.keys(RECIPES).sort()).toEqual(PEOPLE.map(p => p.id).sort()); for (const [id, steps] of Object.entries(RECIPES)) for (const [, goes] of steps) for (const rows of goes) { expect(rows.length, id).toBeGreaterThan(0); for (const r of rows as unknown[][]) { expect(typeof r[0], id).toBe('string'); expect(r.slice(1, 8).every(n => Number.isFinite(n)), `${id} ${JSON.stringify(r)}`).toBe(true); } } });
});
it('shows the same privacy policy in the game and in the documents', () => { expect(readFileSync('../docs/PRIVACY.md', 'utf8')).toBe(readFileSync('src/kid/privacy.md', 'utf8')); });
