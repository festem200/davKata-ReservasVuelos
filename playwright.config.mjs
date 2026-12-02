import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/e2e',
  workers: 1,
  timeout: 15_000,
  use: { browserName: 'chromium' },
});
