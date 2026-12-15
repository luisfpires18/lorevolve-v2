import { defineConfig } from '@playwright/test';

const PORT = 5183;

export default defineConfig({
  // The test file sits at the root because tsconfig.json covers root *.ts files.
  testDir: '.',
  testMatch: '*.e2e.test.ts',
  outputDir: 'test-results',
  // Visual baselines are Linux only (CI); see ui.e2e.test.ts.
  snapshotPathTemplate: 'baselines/{arg}{ext}',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    // Locally the installed Edge avoids a browser download; CI installs Playwright's Chromium.
    channel: process.env.CI ? undefined : 'msedge',
  },
  webServer: {
    command: `pnpm dev --port ${String(PORT)} --strictPort`,
    url: `http://localhost:${String(PORT)}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
