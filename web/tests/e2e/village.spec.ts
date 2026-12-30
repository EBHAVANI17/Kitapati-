import { expect, test } from '@playwright/test';
import { game, open } from './helpers';

test('title: region sets the language, and both survive a reload', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('radio', { name: 'Tamil Nadu' }).tap(); await expect(page.locator('#tt')).toHaveText('மண்'); await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  await page.locator('#langs [data-v=en]').tap(); await page.locator('#who [data-v=boy]').tap(); await page.locator('#free').tap(); await game(page, "__mitti.S.mode==='play'");
  await page.reload(); await expect(page.locator('#regs [data-v=tamil]')).toHaveAttribute('aria-checked', 'true', { timeout: 45_000 }); await expect(page.locator('#who [data-v=boy]')).toHaveAttribute('aria-checked', 'true'); expect(errors).toEqual([]);
});

test('pause stops the world; settings and album open; back closes them in order', async ({ page }) => {
  const errors = await open(page, { mem: { water: 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=' } });
  await page.locator('#free').tap(); await game(page, "__mitti.S.mode==='play'"); await page.locator('#pause').tap(); await expect(page.locator('#menu')).toBeVisible();
  const before = await page.evaluate('__mitti.S.t'); await page.waitForTimeout(500); expect(await page.evaluate('__mitti.S.t')).toBe(before);
  await page.locator('#langs2 [data-v=hi]').tap(); await expect(page.locator('#mt')).not.toHaveText('Paused'); await page.locator('#hours [data-v="3"]').tap(); expect(await page.evaluate('__mitti.S.hour')).toBe(3);
  await page.locator('#mem2').tap(); await expect(page.locator('#albumn')).toHaveText('1/15');
  expect(await page.evaluate('mittiBack()')).toBe(true); await expect(page.locator('#album')).toBeHidden(); expect(await page.evaluate('mittiBack()')).toBe(true); await expect(page.locator('#menu')).toBeHidden(); expect(errors).toEqual([]);
});

test('a saved day continues from its chapter', async ({ page }) => {
  const errors = await open(page, { save: { v: 3, at: 'gilli', stage: 6, region: 'kerala', who: 'boy', gold: [0, 3], best: 21 } });
  await page.locator('#resume').tap(); await game(page, "__mitti.S.mode==='play'"); expect(await page.evaluate('[__mitti.STAGES[__mitti.S.stage],__mitti.S.region.id,__mitti.S.who]')).toEqual(['gilli', 'kerala', 'boy']); await expect(page.locator('#goldn')).toHaveText('2/12'); expect(errors).toEqual([]);
});

test('seven stones: a real throw topples the tower and it is built again', async ({ page }) => {
  const errors = await open(page); await page.locator('#free').tap(); await game(page, "__mitti.S.mode==='play'");
  await page.evaluate(() => {
    const M = (window as any).__mitti; M.S.player.pos.set(17.8, 0, 13.8); let started = false;
    setInterval(() => {
      const { S, input: I } = M, P = S.player, action = M.ui().action;
      if (!started && !S.busy && !S.side && action && M.nearby()?.id === 'lagori') { started = true; I.act = true; }
      if (S.busy && S.aimOn && action === 'a_throw') I.act = true;
      if (S.side === 'lagori' && S.target) { const dx = S.target.x - P.pos.x, dz = S.target.z - P.pos.z, d = Math.hypot(dx, dz) || 1, y = S.yaw; I.x = (dx * Math.cos(y) - dz * Math.sin(y)) / d; I.y = (dx * Math.sin(y) + dz * Math.cos(y)) / d; } else I.x = I.y = 0;
    }, 8);
  });
  await game(page, "__mitti.S.side==='lagori'"); expect(await page.evaluate('__mitti.physics.tower.stones().filter(s=>s.out).length')).toBeGreaterThanOrEqual(2);
  await game(page, "!!JSON.parse(localStorage['mitti.mem']||'{}').lagori"); await game(page, '!__mitti.S.busy'); expect(await page.evaluate('__mitti.physics.tower')).toBeNull(); expect(errors).toEqual([]);
});

test('plays with no connection after the first visit', async ({ page, context }) => {
  await open(page); await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 40_000 });
  await context.setOffline(true); await page.reload(); await expect(page.locator('#play')).toBeVisible({ timeout: 45_000 });
});
