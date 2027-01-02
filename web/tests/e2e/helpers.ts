import { expect, type Page } from '@playwright/test';

/** Opens the game at the lightest picture setting and collects every page error (409 is the normal answer when another phone saved first). */
export async function open(page: Page, saved: Record<string, unknown> = {}) {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (process.env.CI && m.text().startsWith('mitti ')) console.log(`      ${new Date().toISOString().slice(14, 23)} ${m.text()}`); if (m.type() === 'error' && !m.text().includes('409')) errors.push(m.text()); }); 
  // Some versions of Chromium report an answered request without a body (204) as failed afterwards.
  const empty = new WeakSet<object>(); page.on('response', r => { if (r.status() === 204) empty.add(r.request()); }); page.on('requestfailed', r => { if (!empty.has(r)) errors.push(`failed ${r.method()} ${r.url()} ${r.failure()?.errorText}`); });
  await page.addInitScript(s => {
    (window as any).MITTI_DEBUG = { q: 0, fixed: 1, speed: 1, marks: 1, norender: +(localStorage.getItem("norender") ?? 4) };
    if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); for (const k in s) localStorage.setItem('mitti.' + k, JSON.stringify(s[k])); }
  }, { set: { region: 'andhra', lang: 'en', who: 'girl' }, tour: 1, safe: 1, allow: { talk: true, ai: true, online: true, voice: true, minutes: 0 }, ...saved });
  await page.goto('/'); await expect(page.locator('#play')).toBeVisible({ timeout: process.env.CI ? 120_000 : 45_000 }); return errors;
}
/** Waits for something inside the game. Asked from outside the page, because its security policy rightly forbids eval. */
export const game = (page: Page, expression: string, timeout = process.env.CI ? 200_000 : 60_000) => expect.poll(() => page.evaluate(`!!(${expression})`), { timeout, intervals: [60], message: expression }).toBe(true);
