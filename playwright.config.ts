import { defineConfig } from '@playwright/test';
// Drives the web build of the same screens at phone size. The APK itself is proved by smoke.sh.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173', viewport: { width: 390, height: 780 }, hasTouch: true, screenshot: 'only-on-failure' },
  webServer: { command: 'npx expo export --platform web --output-dir dist/web && npx serve -L -l 4173 dist/web', url: 'http://localhost:4173', timeout: 120_000 },
});
