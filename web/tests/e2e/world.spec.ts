import { expect, test, type Page } from '@playwright/test';
import { game, open } from './helpers';

/** A phone that hears what the test says and remembers what it was asked to speak. */
const speech = (page: Page) => page.addInitScript(() => {
  const w = window as any; w.spoken = []; w.hears = [];
  w.SpeechRecognition = w.webkitSpeechRecognition = class { lang = ''; onresult: any; onend: any; onerror: any; start() { w.heardIn = this.lang; const s = w.hears.shift(); setTimeout(() => { if (s === undefined) this.onerror({ error: 'no-speech' }); else this.onresult({ results: [[{ transcript: s }]] }); this.onend(); }, 150); } stop() { } };
  const voice = (lang: string) => ({ lang, name: lang }), voices = ['en-US', 'hi-IN', 'es-ES'].map(voice); w.SpeechSynthesisUtterance = class { lang = ''; voice = null; onstart: any; onend: any; constructor(public text: string) { } };
  Object.defineProperty(w, 'speechSynthesis', { value: { getVoices: () => voices, cancel() { }, speak(u: any) { w.spoken.push([u.lang, u.text]); setTimeout(() => { u.onstart?.(); setTimeout(() => u.onend?.(), 120); }, 10); } } });
});
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(2027, 0, 1, 12))); // the tests live on the first day
const here = (page: Page, kind: string, code: string) => game(page, `(p => p && p.kind === '${kind}' && p.code === '${code}' && !__mitti.S.travelling)(__mitti.S.place)`);
const leaves = async (page: Page) => { await page.locator('#pause').click(); await page.locator('#leave').click(); await expect(page.locator('#title')).toBeVisible(); await game(page, '!__mitti.S.place'); };
async function hears(page: Page, words: string) { await expect(page.locator('#chat')).toHaveClass('idle', { timeout: 20_000 }); await page.evaluate(s => { (window as any).hears.push(s); }, words); await page.locator('#listen').click(); await expect(page.locator('#chat .heard')).toHaveText(words); }

test('the child speaks, the friend answers aloud and the world changes', async ({ page }) => {
  await speech(page); const errors = await open(page); await page.locator('#free').click(); await game(page, "__mitti.S.mode === 'play'");
  await page.locator('#friend').click(); await expect(page.locator('#askvoice')).toBeVisible(); await page.evaluate(() => { (window as any).hears.push('Take me to a city in Japan'); }); await page.locator('#friendon').click();
  await here(page, 'city', 'JP'); await expect(page.locator('#task')).toContainText('Japan'); await expect(page.locator('#task')).toContainText('2027'); await expect.poll(() => page.evaluate(() => (window as any).spoken.at(-1))).toEqual(['en-US', 'Here we go!']);
  await hears(page, 'bring me a rocket and make it snow'); await game(page, "__mitti.S.things.list.length === 1 && __mitti.S.things.snow > .2");
  await hears(page, "let's dance"); await game(page, "__mitti.S.player.pose === 'dance'");
  await hears(page, 'give me a gun'); await expect(page.locator('#chat .said')).toContainText("isn't safe"); expect(await page.evaluate(() => (window as any).__mitti.S.things.list.length)).toBe(1);
  await hears(page, 'speak Spanish'); await expect(page.locator('#chat')).toHaveClass('idle'); await hears(page, 'llévame a un pueblo de México'); await here(page, 'town', 'MX'); await expect(page.locator('#task')).toContainText('México'); expect(await page.evaluate(() => (window as any).heardIn)).toBe('es-ES');
  await page.locator('#words').fill('quita'); await page.locator('#send').click(); await game(page, "__mitti.S.things.list.length === 0"); expect(errors).toEqual([]);
});

test('a free conversation goes through the server, and simple wishes still work without it', async ({ page }) => {
  await speech(page); const asked: any[] = [], told: any[] = []; let down = false; page.on('request', r => { if (r.url().endsWith('/v1/companion/report')) told.push(r.postDataJSON()); });
  await page.route('**/v1/status', async r => { const a = await r.fetch(); await r.fulfill({ json: { ...await a.json(), companion: true } }); });
  await page.route('**/v1/companion', async r => { if (down) return r.fulfill({ status: 409, json: { error: 'x', message: 'x' } }); asked.push(r.request().postDataJSON()); await r.fulfill({ json: { say: 'Look, a snowman!', actions: [{ do: 'build', name: 'snowman', parts: [{ shape: 'ball', x: 0, y: 0, z: 0, w: 1.4, h: 1.4, d: 1.4, turn: 0, color: '#ffffff' }, { shape: 'ball', x: 0, y: 1.2, z: 0, w: 1, h: 1, d: 1, turn: 0, color: '#ffffff' }] }] } }); });
  const errors = await open(page); await page.locator('#free').click(); await game(page, "__mitti.S.mode === 'play'"); await page.locator('#friend').click(); await expect(page.locator('#askvoice')).toContainText('AI service'); await page.evaluate(() => { (window as any).hears.push('build a snowman'); }); await page.locator('#friendon').click();
  await game(page, "__mitti.S.things.list.length === 1"); await expect(page.locator('#chat .said')).toHaveText('Look, a snowman!'); expect(asked[0]).toMatchObject({ text: 'build a snowman', lang: 'en', date: '2027-01-01', kind: 'village' });
  await page.locator('#flag').click(); await page.locator('#chat .flags [data-v=wrong]').click(); await expect(page.locator('#chat .flags')).toHaveCount(0); await expect.poll(() => told).toMatchObject([{ said: 'Look, a snowman!', reason: 'wrong' }]);
  down = true; await hears(page, 'take me to Kenya'); await here(page, 'village', 'KE'); expect(errors).toEqual([]);
});

test('a place opens from the title, can be walked through, and leads home', async ({ page }) => {
  const errors = await open(page); await page.locator('#world').click(); await expect(page.locator('#today')).toContainText('2027'); await page.locator('#find').fill('norge'); await expect(page.locator('#lands button')).toHaveCount(1); await page.locator('#lands [data-v=NO]').click(); await page.locator('#goplace').click(); await here(page, 'village', 'NO'); await game(page, "__mitti.S.things.lying > .5");
  const z = await page.evaluate(() => (window as any).__mitti.S.player.pos.z); await page.keyboard.down('w'); await game(page, `__mitti.S.player.pos.z < ${z} - 2`); await page.keyboard.up('w');
  await leaves(page); expect(errors).toEqual([]);
});

test('from one place the globe leads to the next, where neighbours greet in their own language', async ({ page }) => {
  const errors = await open(page); await page.locator('#world').click(); await page.locator('#kinds [data-v=town]').click(); await page.locator('#lands [data-v=EG]').click(); await page.locator('#goplace').click(); await here(page, 'town', 'EG');
  await page.locator('#globe').click(); await page.locator('#kinds [data-v=city]').click(); await page.locator('#lands [data-v=IN]').click(); await page.locator('#goplace').click(); await here(page, 'city', 'IN');
  await page.evaluate(() => { const S = (window as any).__mitti.S, a = S.actors.find((o: any) => o !== S.player && o !== S.friend); S.player.pos.set(a.pos.x + .9, 0, a.pos.z); }); await expect(page.locator('#act')).toHaveClass(/on/); await page.keyboard.press('e'); await expect(page.locator('#talk')).toContainText('नमस्ते', { timeout: 15_000 }); await game(page, "document.querySelector('#talk').textContent.includes('नमस्ते')"); await page.keyboard.press('e'); await game(page, '!__mitti.S.busy');
  await leaves(page); expect(errors).toEqual([]);
});

test('every day celebrates something, and a real person\'s work can be visited and heard', async ({ page }) => {
  await speech(page); const errors = await open(page); await page.locator('#world').click(); await expect(page.locator('#today em')).toHaveText('New Year'); await page.locator('#tabs [data-v=people]').click(); await expect(page.locator('#people article')).toHaveCount(18); await page.locator('#people [data-v=sawadogo] button').click();
  await here(page, 'village', 'BF'); await game(page, "__mitti.S.place.person === 'sawadogo' && __mitti.S.target"); await page.evaluate(() => { const S = (window as any).__mitti.S, g = S.place.goal(); S.player.pos.set(g.x + .2, 0, g.z + 1.1); }); await expect(page.locator('#act')).toHaveClass(/on/); await page.keyboard.press('e');
  await expect(page.locator('#line')).toContainText('to catch the rain.', { timeout: 20_000 }); expect(await page.evaluate(() => (window as any).spoken.at(-1)[1])).toContain('Burkina Faso'); await page.keyboard.press('e'); await expect(page.locator('#line')).toContainText('bushes.', { timeout: 20_000 }); await page.keyboard.press('e'); await game(page, "!__mitti.S.busy && !__mitti.S.place.goal()");
  await page.locator('#globe').click(); await page.locator('#tabs [data-v=people]').click(); await expect(page.locator('#people [data-v=sawadogo] h3')).toContainText('✓'); expect(errors).toEqual([]);
});

const PARTS = 6;
for (let part = 0; part < PARTS; part++) test(`every country and kind of place can be built with room to stand, ${part + 1} of ${PARTS}`, async ({ page }) => {
  const errors = await open(page); const [bad, built] = await page.evaluate(([part, parts]) => { const m = (window as any).__mitti, out: string[] = []; let n = 0;
    m.countries.forEach(({ code }: { code: string }, i: number) => { if (i % parts! !== part) return; for (const kind of ['village', 'town', 'city']) { const p = m.makePlace(kind, code, [{ shape: 'box', x: 0, y: 0, z: 0, w: 3.6, h: 2, d: 2, turn: 0, color: '#ffffff' }]); n++; if (!p.guide || !p.free(0, 14, .3) || p.boxes.some((b: any) => !Number.isFinite(b.hx + b.hz + b.h)) || p.people.some((q: any) => { const [a, b] = q.line ?? [[q.x, q.z], [q.x, q.z]]; for (let t = 0; t <= 1; t += q.line ? .05 : 2) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, v = { x, y: 0, z }; p.collide(v); if (Math.hypot(v.x - x, v.z - z) > .2) return true; } return false; })) out.push(kind + code); p.dispose(); } }); return [out, n] as const; }, [part, PARTS]);
  expect(bad).toEqual([]); expect(built).toBeGreaterThan(80); expect(errors).toEqual([]);
});

test('inside the Android app the phone itself listens and speaks', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any; w.calls = []; const later = (f: () => void, ms = 100) => setTimeout(f, ms); w.MittiSpeech = { canListen: () => true, stop() { }, hush() { }, listen(l: string) { w.calls.push(['listen', l]); const s = w.say; later(() => s ? (w.mittiHeard('partial', s.slice(0, 4)), later(() => w.mittiHeard('final', s))) : w.mittiHeard('denied', '')); }, speak(t: string, l: string) { w.calls.push(['speak', l, t]); later(() => { w.mittiSpoke('start', ''); later(() => w.mittiSpoke('done', '')); }); } }; w.say = 'मुझे जापान ले चलो'; });
  const errors = await open(page, { set: { region: 'andhra', lang: 'hi', who: 'boy' } }); await page.locator('#free').click(); await game(page, "__mitti.S.mode === 'play'"); await page.locator('#friend').click(); await page.locator('#friendon').click(); await here(page, 'village', 'JP');
  expect(await page.evaluate(() => (window as any).calls.map((c: string[]) => c.slice(0, 2)))).toEqual([['listen', 'hi-IN'], ['speak', 'hi-IN']]); await expect(page.locator('#chat')).toHaveClass('idle'); await page.evaluate(() => { (window as any).say = ''; }); await page.locator('#listen').click(); await expect(page.locator('#chat .hint')).toBeVisible(); expect(errors).toEqual([]);
});
