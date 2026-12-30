import { defineConfig } from '@playwright/test';

/** Runs against the real server with an embedded database, serving the compiled game: build both first. */
export default defineConfig({
  testDir: 'tests/e2e', timeout: 120_000, workers: 1, retries: process.env.CI ? 1 : 0, reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: { command: 'node dist/main.js', cwd: '../server', env: { PORT: '4173', WEB_DIR: '../web/dist', RATE_LIMIT: 'false', STUN_URLS: '', LOG_LEVEL: 'warn' }, url: 'http://localhost:4173/ready', reuseExistingServer: !process.env.CI },
});
