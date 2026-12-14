import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 60_000,
    projects: [
      {
        test: {
          name: 'node',
          include: ['src/**/*.test.{ts,tsx}', 'tooling/**/*.test.ts'],
          exclude: ['**/*.worker.test.ts', 'tooling/fixtures/**', 'node_modules/**'],
        },
      },
      {
        // Runs inside workerd with local D1/R2 simulations; never touches remote resources.
        plugins: [cloudflareTest({ config: true, remoteBindings: false })],
        test: { name: 'workers', include: ['src/**/*.worker.test.ts'] },
      },
    ],
  },
});
