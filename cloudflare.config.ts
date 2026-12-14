import { bindings, defineConfig, defineWorker } from 'cf/config';

// Dev and production never share a Worker, database, bucket or secret. Select with
// `--mode dev` / `--mode production` (deploys: `--env`). Resource IDs are not secrets.
const ENVIRONMENTS = {
  dev: {
    worker: 'lorevolve-dev',
    d1: '734fc441-42dd-481c-93f9-60177d4ac694',
    r2: 'lorevolve-dev-private',
    workersDev: true,
    // Cloudflare's published always-pass test site key; the matching test secret is set with
    // `cf workers secrets` (see AGENTS.md). Real keys arrive with a real hostname.
    turnstileSiteKey: '1x00000000000000000000AA',
  },
  production: {
    worker: 'lorevolve',
    d1: '3b5ce6b5-689d-4804-abe5-f8ee5521ace2',
    r2: 'lorevolve-v2-production-private',
    // No public URL until production gets its own domain.
    workersDev: false,
    turnstileSiteKey: undefined,
  },
} as const;

// Local dev and tests use the dev shape with local simulations only.
const pick = (mode: string | undefined) =>
  mode === 'production' ? ENVIRONMENTS.production : ENVIRONMENTS.dev;

export default defineConfig(({ mode }) => {
  const target = pick(mode);
  return {
    accountId: '00fbdee91927b8a2bcf2fb30b3b21dfb',
    worker: defineWorker({
      name: target.worker,
      entrypoint: 'vinext/server/fetch-handler',
      compatibilityDate: '2026-12-14',
      workersDev: target.workersDev,
      previewUrls: false,
      assets: {
        htmlHandling: 'none',
        notFoundHandling: 'none',
        runWorkerFirst: ['/*', '!/_next/static/*', '!/*/_next/static/*'],
      },
      observability: {
        // Query strings can carry tokens; invocation logs would record headers and cookies.
        redactQueryString: true,
        logs: { enabled: true, invocationLogs: false, headSamplingRate: 1 },
      },
      env: {
        ASSETS: bindings.assets(),
        DB: bindings.d1({ id: target.d1, jurisdiction: 'eu' }),
        FILES: bindings.r2({ name: target.r2, jurisdiction: 'eu' }),
        TURNSTILE_SITE_KEY: target.turnstileSiteKey && bindings.text(target.turnstileSiteKey),
        TURNSTILE_SECRET_KEY: target.turnstileSiteKey && bindings.secret(),
      },
    }),
  };
});
