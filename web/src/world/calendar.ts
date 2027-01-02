/** The world opens on 1 January 2027 and then keeps real time, one real day for each day. */
export const FIRST_DAY = new Date(2027, 0, 1);
export function worldDate(now = new Date()) { return now < FIRST_DAY ? new Date(2027, 0, 1, now.getHours(), now.getMinutes()) : now; }
export const dayNumber = (d: Date) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2027, 0, 1)) / 86_400_000) + 1;
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The engine's day runs from 0, morning, to 3, night. */
export function hourOf(d: Date) { const h = d.getHours() + d.getMinutes() / 60; return h < 6 ? .2 : h < 12 ? .2 + (h - 6) / 6 * .6 : h < 17 ? .8 + (h - 12) / 5 * .6 : 1.4; }

/** Moment of the new (phase 0) or full (.5) moon number k since January 2000, good to a few minutes (Meeus, main terms). */
function moon(k: number) {
  const r = Math.PI / 180, full = k % 1 !== 0, M = (2.5534 + 29.1053567 * k) * r, m = (201.5643 + 385.81693528 * k) * r, F = (160.7108 + 390.67050284 * k) * r;
  const [a, b] = full ? [-.40614, .17302] : [-.4072, .17241]; const jd = 2451550.09766 + 29.530588861 * k + a * Math.sin(m) + b * Math.sin(M) + .01608 * Math.sin(2 * m) + .0104 * Math.sin(2 * F) + .0074 * Math.sin(m - M) - .00514 * Math.sin(m + M);
  return (jd - 2440587.5) * 86_400_000 - 69_000;
}
const IST = 330 * 60_000, day = (ms: number) => new Date(ms).toISOString().slice(5, 10);
const firstMoon = (phase: number, from: number) => { let k = Math.floor((from / 86_400_000 + 2440587.5 - 2451550.1) / 29.530588861) - 1 + phase; while (moon(k) < from) k++; return moon(k); };
/** Diwali is the evening before the new moon of mid-October to mid-November; Holi the full moon of March. Local calendars can differ by a day. */
export const diwali = (year: number) => day(firstMoon(0, Date.UTC(year, 9, 15)) + IST - 18 * 3_600_000);
export const holi = (year: number) => day(firstMoon(.5, Date.UTC(year, 1, 26)) + IST);

/** The new moon between 21 January and 20 February, by the clock in Beijing. (Calendars inside browsers slip a day when it falls near midnight, as in 2027 and 2030.) */
export const lunarNewYear = (year: number) => day(firstMoon(0, Date.UTC(year, 0, 21) - 8 * 3_600_000) + 8 * 3_600_000);

const parts = (d: Date, calendar: string) => { const p = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, { month: 'numeric', day: 'numeric' }).formatToParts(d); return ['month', 'day'].map(k => (p.find(x => x.type === k)?.value ?? '').replace(/^Mo/, '')).join('/'); };
const FIXED: [string, string, string | null][] = [
  ['01-01', 'New Year', null], ['01-14', 'Pongal and Makar Sankranti', 'IN'], ['01-26', 'Republic Day', 'IN'], ['03-17', "St Patrick's Day", 'IE'], ['04-13', 'Songkran', 'TH'], ['05-05', "Children's Day", 'JP KR'], ['06-24', 'Inti Raymi', 'PE'], ['07-01', 'Canada Day', 'CA'],
  ['07-04', 'Independence Day', 'US'], ['09-05', "Teachers' Day", 'IN'], ['10-02', 'Gandhi Jayanti', 'IN'], ['12-23', "Farmers' Day", 'IN'], ['07-14', 'Bastille Day', 'FR'], ['08-15', 'Independence Day', 'IN'], ['08-17', 'Independence Day', 'ID'], ['09-07', 'Independence Day', 'BR'], ['10-01', 'National Day', 'CN'], ['11-01', 'Day of the Dead', 'MX'], ['11-14', "Children's Day", 'IN'], ['12-25', 'Christmas', null],
];
const ISLAMIC = new Set('PK BD AF MV MY ID BN TR AZ UZ KZ KG TJ TM SA AE QA KW BH OM YE IQ SY JO LB PS IR EG LY TN DZ MA MR SD DJ EH SO SN GM GN ML NE KM AL XK BA IN NG'.split(' ')), LUNAR = new Set('CN TW HK MO SG MY VN KR ID'.split(' ')), PERSIAN = new Set('IR AF TJ UZ TM KZ KG AZ'.split(' ')), HINDU = new Set('IN NP LK SG MY MU FJ TT GY'.split(' '));
/** Indian festivals whose day is announced year by year. Add each new year here; the others above are worked out for every year. */
const INDIA: Record<string, string> = { '2027-04-07': 'Ugadi and Gudi Padwa', '2027-04-15': 'Rama Navami', '2027-08-17': 'Raksha Bandhan', '2027-08-25': 'Janmashtami', '2027-09-04': 'Ganesh Chaturthi', '2027-09-12': 'Onam', '2027-10-09': 'Dussehra', '2027-11-14': 'Guru Nanak Jayanti' };
/** Today's festival in a country, or null. */
export function festival(d: Date, code: string): string | null {
  const md = isoDate(d).slice(5), hit = FIXED.find(f => f[0] === md && (!f[2] || f[2].split(' ').includes(code))); if (hit) return hit[1];
  if (code === 'IN' && INDIA[isoDate(d)]) return INDIA[isoDate(d)]!; if (HINDU.has(code)) { if (md === diwali(d.getFullYear())) return 'Diwali'; if (md === holi(d.getFullYear())) return 'Holi'; }
  if (LUNAR.has(code) && md === lunarNewYear(d.getFullYear())) return 'Lunar New Year';
  if (ISLAMIC.has(code)) { const p = parts(d, 'islamic-umalqura'); if (p === '10/1') return 'Eid al-Fitr'; if (p === '12/10') return 'Eid al-Adha'; }
  if (PERSIAN.has(code) && parts(d, 'persian') === '1/1') return 'Nowruz'; return null;
}
