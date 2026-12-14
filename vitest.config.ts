import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tooling/**/*.test.ts'],
    exclude: ['tooling/fixtures/**', 'node_modules/**'],
    testTimeout: 60_000,
  },
});
