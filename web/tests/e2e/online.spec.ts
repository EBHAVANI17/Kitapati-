import { expect, test } from '@playwright/test';
import { game, open } from './helpers';

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==', shots = process.env.SHOTS;

// Games left open would go on drawing and starve the next test.
test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map(c => c.close())); });

test('two children meet with a code, see each other move and wave, and part', async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage())) as [any, any];
  const errors = await Promise.all([open(a), open(b, { set: { region: 'kerala', lang: 'en', who: 'boy' } })]);
  for (const p of [a, b]) { await p.locator('#tog').tap(); if (shots && p === a) await p.screenshot({ path: `${shots}/on.png` }); await p.locator('#oon').tap(); await expect(p.locator('#oname')).toHaveText(/^\w+ \d+$/, { timeout: 20_000 }); }
  if (shots) await a.screenshot({ path: `${shots}/panel.png` });
  await a.locator('#omake').tap(); const code = await a.locator('#ocode').textContent(); await a.locator('#ocodego').tap(); await game(a, "__mitti.S.mode==='play'");
  await b.locator('#together').getByRole('button', { name: 'Close' }).tap(); await b.locator('#regs [data-v=andhra]').tap(); await b.locator('#langs [data-v=en]').tap(); await b.locator('#tog').tap();
  await b.locator('#ofriends input').fill(code!.toLowerCase()); await b.locator('#ofriends button').tap(); await game(b, "__mitti.S.mode==='play'");
  await game(a, '__mitti.visitors.list.size===1'); await game(b, '__mitti.visitors.list.size===1');
  await b.evaluate(() => { const S = (window as any).__mitti.S; S.player.pos.set(2.4, 0, 1.5); S.player.ry = 3.1; }); await game(a, '(()=>{const v=[...__mitti.visitors.list.values()][0].a.pos;return Math.hypot(v.x-2.4,v.z-1.5)<.6})()');
  await b.locator('#wave').tap(); await game(a, "[...__mitti.visitors.list.values()][0].a.pose==='wave'");
  if (shots) { await a.evaluate(() => { const S = (window as any).__mitti.S; S.player.pos.set(1.6, 0, 3.6); S.yaw = 0; }); await a.waitForTimeout(1500); await b.locator('#wave').tap(); await a.waitForTimeout(700); await a.screenshot({ path: `${shots}/meet.png` }); }
  await b.locator('#pause').tap(); await b.locator('#leave').tap(); await game(a, '__mitti.visitors.list.size===0'); expect(errors).toEqual([[], []]);
});

test('a day moves to a new phone with its story, pictures and scores', async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage())) as [any, any];
  const errors = await Promise.all([open(a, { save: { v: 3, at: 'kite', stage: 10, region: 'bengal', who: 'boy', gold: [1], best: 21 }, rec: { mango: 9 }, mem: { cow: JPEG } }), open(b)]);
  await a.locator('#tog').tap(); await a.locator('#oon').tap(); await expect(a.locator('#osaved')).toContainText('Saved online', { timeout: 20_000 }); const name = await a.locator('#oname').textContent();
  await a.locator('#omove').tap(); const code = await a.locator('#omoved').textContent();
  await b.locator('#tog').tap(); await b.locator('#oclaim input').fill(code!); await b.locator('#oclaim button').tap(); await expect(b.locator('#oname')).toHaveText(name!, { timeout: 20_000 }); await expect(b.locator('#osaved')).toContainText('Saved online', { timeout: 20_000 });
  expect(await b.evaluate(() => [JSON.parse(localStorage['mitti.save']).at, JSON.parse(localStorage['mitti.rec']).mango, JSON.parse(localStorage['mitti.mem']).cow])).toEqual(['kite', 9, JPEG]);
  await b.locator('#otx').tap(); await expect(b.locator('#resume')).toBeVisible();
  await b.locator('#tog').tap(); await b.locator('#odelete').tap(); await b.locator('#oyes').tap(); await expect(b.locator('#oon')).toBeVisible(); expect(await b.evaluate(() => JSON.parse(localStorage['mitti.save']).at)).toBe('kite'); expect(errors).toEqual([[], []]);
});

test('a score played offline reaches the board later', async ({ page }) => {
  const errors = await open(page, { scores: [{ board: 'gilli', score: 27, region: 'andhra' }] }); await page.locator('#tog').tap(); await page.locator('#oon').tap(); await expect(page.locator('#osaved')).toContainText('Saved online', { timeout: 20_000 });
  await page.locator('#operiod [data-v=all]').tap(); await expect(page.locator('#orows .me b')).toHaveText('27'); if (shots) { await page.locator('#orows').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/board.png` }); } expect(errors).toEqual([]);
});

test('friends hear each other, can mute, and hang up', async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext({ permissions: ['microphone'] })).newPage())) as [any, any]; const errors = await Promise.all([open(a), open(b)]);
  for (const p of [a, b]) { await p.locator('#tog').tap(); await p.locator('#oon').tap(); await expect(p.locator('#oname')).toBeVisible({ timeout: 20_000 }); }
  await a.locator('#omake').tap(); const code = await a.locator('#ocode').textContent(); await a.locator('#ocodego').tap(); await b.locator('#ofriends input').fill(code!); await b.locator('#ofriends button').tap();
  for (const p of [a, b]) await game(p, "__mitti.S.mode==='play'&&__mitti.visitors.list.size===1");
  await a.locator('#voice').tap(); if (shots) { await a.waitForTimeout(400); await a.screenshot({ path: `${shots}/askvoice.png` }); } expect(await a.evaluate('__mitti.ui().voice')).toBe('off'); await a.locator('#voiceon').tap(); await b.locator('#voice').tap(); await b.locator('#voiceon').tap();
  // The browser's pretend microphone beeps once a second: each side must really receive sound from the other.
  for (const p of [a, b]) await game(p, '[...__mitti.visitors.list.values()][0].a.talk>0', 30_000);
  if (shots) await a.screenshot({ path: `${shots}/voice.png` });
  await b.locator('#voice').tap(); expect(await b.evaluate('__mitti.ui().voice')).toBe('muted'); await a.waitForTimeout(1500);
  const quiet = await a.evaluate(async () => { const v = [...(window as any).__mitti.visitors.list.values()][0]; let heard = 0; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 100)); if (v.a.talk > 0) heard++; } return heard; }); expect(quiet).toBe(0);
  await b.locator('#hangup').tap(); await expect(b.locator('#hangup')).toHaveCount(0); await a.locator('#hangup').tap(); expect(await a.evaluate('__mitti.ui().voice')).toBe('off'); expect(errors).toEqual([[], []]);
});

test('the open village has no microphone button', async ({ page }) => {
  await open(page); await page.locator('#tog').tap(); await page.locator('#oon').tap(); await page.locator('#ogo').tap(); await expect(page.locator('#wave')).toBeVisible({ timeout: 40_000 }); await expect(page.locator('#voice')).toHaveCount(0);
});

test('a child sees the clothes of another, and after a report neither sees the other again', async ({ browser }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => (await browser.newContext()).newPage())) as [any, any]; const errors = await Promise.all([open(a), open(b, { mine: { look: '6.0.0.0.0.1', home: '0.0.0.0.0.0.0.0', gifts: [], bonus: [], stamps: [], met: [], made: [], trees: [] } })]);
  for (const p of [a, b]) { await p.locator('#tog').tap(); await p.locator('#oon').tap(); await expect(p.locator('#oname')).toBeVisible({ timeout: 20_000 }); }
  await a.locator('#omake').tap(); const code = await a.locator('#ocode').textContent(); await a.locator('#ocodego').tap(); await b.locator('#ofriends input').fill(code!); await b.locator('#ofriends button').tap();
  for (const p of [a, b]) await game(p, "__mitti.S.mode==='play'&&__mitti.visitors.list.size===1"); await game(a, '!![...__mitti.visitors.list.values()][0].a.hat');
  await a.getByRole('button', { name: 'Children here' }).tap(); await a.locator('#askvoice .report').tap(); await a.locator('#askvoice [data-v=words]').tap(); await expect(a.locator('#askvoice [role=status]')).toContainText('tell a grown-up');
  for (const p of [a, b]) await game(p, '__mitti.visitors.list.size===0'); expect(errors).toEqual([[], []]);
});
