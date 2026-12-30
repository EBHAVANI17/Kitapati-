import { describe, expect, it } from 'vitest';
import { BOARDS, MEMORY_IDS, mergeProgress, move, NICKNAMES, REGION_IDS, transferCode, type Progress, type Story } from '@mitti/shared';
import { MEMORIES } from '../../src/chapters';
import { ONLINE } from '../../src/engine/online.js';
import { REGIONS } from '../../src/engine/regions.js';

const story = (stage: number): Story => ({ v: 3, at: 'cow', stage, region: 'andhra', who: 'girl', gold: [], best: 0 });
describe('the shared contract', () => {
  it('knows the same regions, pictures and nicknames as the game', () => { expect([...REGION_IDS].sort()).toEqual(REGIONS.map((r: { id: string }) => r.id).sort()); expect([...MEMORY_IDS]).toEqual(MEMORIES); for (const n of NICKNAMES) expect(ONLINE).toHaveProperty('n_' + n); expect(BOARDS.gilli).toBeGreaterThanOrEqual(35); });
  it('merges two phones without losing progress, in either order', () => {
    const a: Progress = { story: story(2), records: { gilli: 20, skip: 3 } }, b: Progress = { story: story(5), records: { gilli: 12, mango: 8 } }, want = { story: story(5), records: { gilli: 20, skip: 3, mango: 8 } };
    expect(mergeProgress(a, b)).toEqual(want); expect(mergeProgress(b, a)).toEqual(want); expect(mergeProgress({ story: null, records: {} }, a)).toEqual(a);
  });
  it('accepts codes however they are typed, and only real moves', () => { expect(transferCode.parse(' abcd2345 ')).toBe('ABCD2345'); expect(transferCode.safeParse('ABCD0000').success).toBe(false); expect(move.safeParse({ x: NaN, y: 0, z: 0, ry: 0, speed: 0, pose: 0 }).success).toBe(false); });
});
