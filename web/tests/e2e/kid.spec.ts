import { expect, test, type Page } from '@playwright/test';
import { game, open } from './helpers';

const ev = <T>(page: Page, f: string) => page.evaluate(f) as Promise<T>;
const pass = async (page: Page) => { const [a, b] = await page.locator('#gate').evaluate(e => [+(e as HTMLElement).dataset.a!, +(e as HTMLElement).dataset.b!]); await page.locator('#gatein').fill(String(a! * b!)); await page.locator('#gatego').tap(); };

test('only a grown-up can open talking, AI, online play and voice', async ({ page }) => {
  const errors = await open(page, { allow: null }); await page.locator('#tog').tap(); await expect(page.locator('#oon')).toHaveCount(0); await page.locator('#askadult').tap();
  await page.locator('#gatein').fill('1'); await page.locator('#gatego').tap(); await expect(page.locator('#gate [role=alert]')).toBeVisible(); await expect(page.locator('#oon')).toHaveCount(0); await pass(page); await expect(page.locator('#oon')).toBeVisible();
  await page.locator('#otx').tap(); await page.locator('#p-parents').tap(); await pass(page); await expect(page.locator('#allow-online')).toBeChecked(); await expect(page.locator('#allow-talk')).not.toBeChecked(); await page.locator('#allow-talk').check(); await page.locator('#policy').tap(); await expect(page.locator('#policytext')).toContainText('Mitti'); expect(errors).toEqual([]);
});

test('clothes, the yard and the gift of the day are kept', async ({ page }) => {
  const errors = await open(page); await page.locator('#p-me').tap(); await page.locator('#choices [data-v="6"]').tap(); await page.locator('#parts [data-v="5"]').tap(); await page.locator('#choices [data-v="1"]').tap(); await page.locator('#panelx').tap();
  await page.locator('#p-home').tap(); await page.locator('#spots [data-v="2"]').tap(); await page.locator('#choices [data-v="1"]').tap(); await page.locator('#panelx').tap(); await page.locator('#p-gifts').tap(); await page.locator('#giftopen').tap(); await expect(page.locator('#giftopen')).toHaveCount(0); await page.locator('#panelx').tap();
  await page.reload(); await expect(page.locator('#play')).toBeVisible({ timeout: process.env.CI ? 120_000 : 45_000 }); expect(await ev(page, "JSON.parse(localStorage['mitti.mine'])")).toMatchObject({ look: '6.0.0.0.0.1', home: '0.0.1.0.0.0.0.0' }); expect(await ev(page, '!!__mitti.S.player.hat && __mitti.world().yard.g.children.length === 1')).toBe(true); expect(errors).toEqual([]);
});

test('the cycle, the motorbike, the car and the auto can be ridden, and come when they are called', async ({ page }) => {
  const errors = await open(page); await page.locator('#free').tap(); await game(page, "__mitti.S.mode === 'play' && __mitti.S.rides.length === 4");
  for (const kind of ['cycle', 'motorbike', 'car', 'auto']) {
    await page.evaluate(k => { const S = (window as any).__mitti.S, r = S.rides.find((q: any) => q.kind === k); S.player.pos.set(r.x + Math.cos(r.ry) * (r.K.hx + .7), 0, r.z - Math.sin(r.ry) * (r.K.hx + .7)); }, kind); await game(page, `__mitti.ui().action === 'a_${kind}'`); await page.keyboard.press('e'); await game(page, '__mitti.S.ride'); await expect(page.locator('#jump')).toHaveAttribute('aria-label', 'Horn');
    const at = await ev<number[]>(page, '[__mitti.S.player.pos.x, __mitti.S.player.pos.z]'); await page.keyboard.down('w'); await game(page, `Math.hypot(__mitti.S.player.pos.x - ${at[0]}, __mitti.S.player.pos.z - ${at[1]}) > 2.5`); await page.keyboard.up('w');
    expect(await ev(page, `!!__mitti.S.player.helmet`)).toBe(kind === 'cycle' || kind === 'motorbike'); await page.keyboard.press('e'); await game(page, '!__mitti.S.ride && !__mitti.S.player.helmet && __mitti.S.follow.every(f => f.following && !f.seated)');
  }
  expect(await ev(page, "(() => { const S = __mitti.S, w = __mitti.world(), v = S.player.pos.clone(); w.collide(v); return v.distanceTo(S.player.pos) < .05; })()")).toBe(true);
  await page.locator('#friend').tap(); await page.locator('#friendon').tap(); await page.locator('#words').fill('bring me an auto rickshaw'); await page.locator('#send').tap(); await game(page, "(r => Math.hypot(r.x - __mitti.S.player.pos.x, r.z - __mitti.S.player.pos.z) < 9)(__mitti.S.rides.find(r => r.kind === 'auto'))"); expect(errors).toEqual([]);
});

test('a country has games, and the work of an inspiring person can be tried', async ({ page }) => {
  const errors = await open(page, { place: { kind: 'town', country: 'JP' } }); await page.locator('#world').tap(); await page.locator('#kinds [data-v=town]').tap(); await page.locator('#lands [data-v=JP]').tap(); await page.locator('#goplace').tap(); await game(page, '__mitti.S.place && !__mitti.S.travelling');
  await page.evaluate(() => { const S = (window as any).__mitti.S, s = S.place.spots.find((q: any) => q.id === 'market'); S.player.pos.set(s.x, 0, s.z + 1); }); await game(page, "__mitti.ui().action === 'a_market'"); await page.keyboard.press('e'); await expect(page.locator('#wish')).toBeVisible();
  for (let k = 0; k < 4; k++) { await game(page, `__mitti.ui().taskCount === '${k}/4' && __mitti.ui().pads?.lit === -2 && __mitti.ui().pads.items.every(i => +i.label === 0)`); const wish = (await page.locator('#wish').textContent())!; for (const [, icon, n] of wish.matchAll(/(\S+) × (\d)/gu)) for (let i = 1; i <= +n!; i++) { await page.locator('#pads button', { hasText: icon }).dispatchEvent('pointerdown'); await game(page, `__mitti.ui().taskCount !== '${k}/4' || __mitti.ui().pads?.items.find(q => q.icon === '${icon}').label === '${i}' && __mitti.ui().pads.lit === -2`); } }
  await game(page, "JSON.parse(localStorage['mitti.rec'] ?? '{}').market === 4 && !__mitti.S.busy");
  await page.evaluate(() => { const m = (window as any).__mitti, S = m.S; (window as any).done = 0; S.run = null; void m.make('naik', { x: S.player.pos.x, z: S.player.pos.z }).then(() => { (window as any).done = 1; }); (window as any).bot = setInterval(() => { m.input.held = true; if (m.ui().action) m.input.act = true; }, 50); });
  await game(page, "window.done && (JSON.parse(localStorage['mitti.mine'] ?? '{}').made ?? []).includes('naik')"); expect(errors).toEqual([]);
});

test('the first lesson is shown once, and the day ends when the time that parents chose is over', async ({ page }) => {
  const now = new Date(), date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const errors = await open(page, { tour: null, used: { date, seconds: 20 * 60 - 12, more: 0 }, allow: { talk: false, ai: false, online: false, voice: false, minutes: 20 } }); await page.locator('#free').tap(); await game(page, "__mitti.S.mode === 'play'"); await expect(page.locator('#tour')).toBeVisible();
  for (let i = 0; i < 9 && await page.locator('#tourok').count(); i++) { await page.locator('#tourok').tap(); await page.waitForTimeout(250); } await expect(page.locator('#tour')).toHaveCount(0);
  await expect(page.locator('#rest')).toBeVisible({ timeout: 60_000 }); await page.locator('#more').tap(); await pass(page); await expect(page.locator('#rest')).toHaveCount(0); expect(errors).toEqual([]);
});
