import { defineConfig } from '@playwright/test';

// End-to-end tests launch the built app through Playwright's Electron support.
// `npm run test:e2e` builds first. Each test gets a fresh app.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  // In CI, the github reporter turns failures into annotations on the run, readable without logs.
  reporter: process.env['CI']
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: { trace: 'retain-on-failure' },
});
