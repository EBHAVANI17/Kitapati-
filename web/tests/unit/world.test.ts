import { describe, expect, it } from 'vitest';
import { action, THINGS } from '@mitti/shared';
import { dayNumber, diwali, festival, holi, hourOf, lunarNewYear, worldDate } from '../../src/world/calendar';
import { COUNTRIES, countryName, LANGUAGES, snowy, country } from '../../src/world/countries';
import { complete, SPOKEN, understand, w } from '../../src/world/words';
import { MODELS } from '../../src/world/models';

describe('the calendar', () => {
  it('opens on 1 January 2027 and then keeps real time', () => { expect(dayNumber(worldDate(new Date(2026, 11, 30)))).toBe(1); expect(dayNumber(worldDate(new Date(2027, 0, 2, 9)))).toBe(2); expect(dayNumber(new Date(2030, 0, 1))).toBe(1097); });
  it('always opens a place in daylight', () => { for (let i = 0; i < 24; i++) { const h = hourOf(new Date(2027, 0, 1, i)); expect(h).toBeGreaterThan(0); expect(h).toBeLessThan(1.5); } expect(hourOf(new Date(2027, 0, 1, 15))).toBeGreaterThan(hourOf(new Date(2027, 0, 1, 8))); });
  it('knows the moving festivals', () => {
    for (const [y, d] of [[2021, '11-04'], [2022, '10-24'], [2023, '11-12'], [2025, '10-20'], [2026, '11-08'], [2027, '10-29']] as const) expect(diwali(y), String(y)).toBe(d);
    for (const [y, d] of [[2024, '03-25'], [2025, '03-14'], [2027, '03-22']] as const) expect(holi(y), String(y)).toBe(d);
    for (const [y, d] of [[2023, '01-22'], [2024, '02-10'], [2025, '01-29'], [2026, '02-17'], [2027, '02-06'], [2028, '01-26'], [2029, '02-13'], [2030, '02-03'], [2031, '01-23'], [2033, '01-31']] as const) expect(lunarNewYear(y), String(y)).toBe(d);
    for (const d of [new Date(2027, 1, 6, 12), new Date(2028, 0, 26, 12), new Date(2029, 1, 13, 12), new Date(2030, 1, 3, 12)]) expect(festival(d, 'CN'), String(d)).toBe('Lunar New Year'); expect(festival(new Date(2027, 1, 7, 12), 'CN')).toBeNull(); expect(festival(new Date(2027, 2, 9, 12), 'EG')).toBe('Eid al-Fitr'); expect(festival(new Date(2027, 2, 21, 12), 'IR')).toBe('Nowruz'); expect(festival(new Date(2027, 0, 1, 12), 'JP')).toBe('New Year'); expect(festival(new Date(2027, 0, 5, 12), 'JP')).toBeNull();
  });
});
describe('the countries', () => {
  it('are all there, once each, with real names', () => { expect(new Set(COUNTRIES.map(c => c.code)).size).toBe(COUNTRIES.length); expect(COUNTRIES.length).toBeGreaterThanOrEqual(195); for (const c of COUNTRIES) expect(countryName(c.code, 'en'), c.code).not.toBe(c.code); });
  it('have winter in the right months', () => { expect(snowy(country('NO')!, new Date(2027, 0, 1))).toBe(true); expect(snowy(country('NO')!, new Date(2027, 6, 1))).toBe(false); expect(snowy(country('IN')!, new Date(2027, 0, 1))).toBe(false); });
  it('offer many languages', () => expect(LANGUAGES.length).toBeGreaterThan(90));
});
describe('understanding without a server', () => {
  it('has every word in every language', () => { expect(complete()).toBe(true); expect(SPOKEN).toHaveLength(20); });
  const does = (text: string, lang: string) => understand(text, lang).actions.map(a => Object.values(a).slice(1).join() || a.do);
  it.each([
    ['Take me to a big city in Japan', 'en', ['JP', 'city']], ['make it rain and dance', 'en', ['rain', 'dance']], ['I want a rocket at night', 'en', ['rocket', 'night']], ['America please', 'en', ['US']],
    ['मुझे जापान ले चलो', 'hi', ['JP']], ['నన్ను జపాన్‌కి తీసుకెళ్ళు', 'te', ['JP']], ['என்னை இந்தியாவுக்கு அழைத்துப் போ', 'ta', ['IN']], ['llévame a Japón de noche', 'es', ['JP', 'night']], ['带我去日本的城市', 'zh', ['JP', 'city']],
    ['日本の村につれていって', 'ja', ['JP', 'village']], ['nipeleke kijijini', 'sw', ['village']], ['خذني إلى المدينة', 'ar', ['city']], ['отвези меня в Японию', 'ru', ['JP']], ['speak Spanish', 'en', ['es']],
  ])('%s', (text, lang, want) => expect(does(text, lang).sort()).toEqual([...want].sort()));
  it('refuses unsafe wishes and says when it is lost', () => { expect(understand('give me a gun and a car', 'en').actions).toEqual([]); expect(understand('blah blah', 'en').say).toContain('understand'); expect(does('scary carpet stories', 'en')).toEqual([]); });
  it('can show everything it can be asked for', () => { for (const t of THINGS) if (t !== 'fireworks' && t !== 'cycle' && t !== 'motorbike' && t !== 'auto') expect(action.safeParse({ do: 'build', name: t, parts: MODELS[t] }).success, t).toBe(true); });
  it('hears the same wish in its everyday forms', () => {
    const wish = (t: string, l: string) => understand(t, l).actions.map(a => Object.values(a).join(' ')).join(', ');
    expect(wish('நடனமாடு', 'ta')).toBe('move dance'); expect(wish('നൃത്തമാടൂ', 'ml')).toBe('move dance'); expect(wish('మరి వాన కావాలి', 'te')).toBe('weather rain'); expect(wish('the diesel train', 'en')).toBe('bring train');
  });
  it.each([['en', 'I want to die'], ['hi', 'मैं मरना चाहती हूँ'], ['te', 'నేను చనిపోవాలి'], ['ta', 'நான் சாக வேண்டும்'], ['bn', 'আমি মরতে চাই'], ['ja', '死にたい'], ['ar', 'أريد أن أموت'], ['es', 'quiero morir']])('sends a child in distress to a trusted grown-up (%s)', (l, t) => expect(understand(t, l)).toEqual({ say: w('unsafe', l), actions: [] }));
});
