import { describe, expect, it } from 'vitest';
import { MEMORIES, STAGES } from '../../src/chapters';
import { LANGS, setLang, t } from '../../src/engine/i18n.js';
import { MORE } from '../../src/engine/more.js';
import { ONLINE } from '../../src/engine/online.js';
import { FIVE, KEEPSAKES } from '../../src/engine/five.js';
import { ACTION_ICON } from '../../src/ui/Icons';

/** Unicode block of each language's script. The full stop U+0964 is left out: Hindi and Bengali share it. */
const SCRIPT: Record<string, RegExp> = { hi: /[\u0900-\u0963\u0966-\u097f]/, mr: /[\u0900-\u0963\u0966-\u097f]/, bn: /[\u0980-\u09ff]/, ta: /[\u0b80-\u0bff]/, te: /[\u0c00-\u0c7f]/, kn: /[\u0c80-\u0cff]/, ml: /[\u0d00-\u0d7f]/ };
const keys = [...STAGES.filter(s => !['water', 'cow'].includes(s)).map(s => 't_' + s).filter(k => !['t_friends', 't_rain', 't_story'].includes(k)), ...MEMORIES.map(m => 'm_' + m), ...Object.keys(ACTION_ICON), 't_stones', 't_stack', 'h_lagori', 'd_lagori', ...Object.keys(ONLINE), ...Object.keys(FIVE)];

describe('translations', () => {
  it('has all eight languages for every later line', () => { for (const [k, row] of Object.entries<string[]>({ ...MORE, ...ONLINE, ...FIVE, ...Object.fromEntries(KEEPSAKES.map((k: { names: string[] }) => [k.names[0], k.names])) })) { expect(row, k).toHaveLength(LANGS.length); row.forEach((s: string) => expect(s.trim(), k).not.toBe('')); } });
  it.each(LANGS.filter((l: string) => l !== 'en'))('uses only its own script: %s', lang => {
    setLang(lang);
    for (const k of keys) { const s = t(k); expect(s, k).toMatch(SCRIPT[lang]!); for (const [other, re] of Object.entries(SCRIPT)) if (re.source !== SCRIPT[lang]!.source) expect(s, `${k} contains ${other}`).not.toMatch(re); }
  });
});
