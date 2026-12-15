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
    appUrl: 'https://lorevolve-dev.luisfrpires18.workers.dev',
  },
  production: {
    worker: 'lorevolve',
    d1: '248a4a85-b2a4-4a32-a318-214c15d9f8f4',
    r2: 'lorevolve-production-private',
    // No public URL until production gets its own domain.
    workersDev: false,
    turnstileSiteKey: undefined,
    // Auth stays off in production until it has a hostname and its own secrets.
    appUrl: undefined,
  },
} as const;

// Local dev and tests use the dev shape with local simulations only, and no fixed URL: auth
// follows the request URL there.
const pick = (mode: string | undefined) => {
  if (mode === 'production') return ENVIRONMENTS.production;
  return mode === 'dev' ? ENVIRONMENTS.dev : { ...ENVIRONMENTS.dev, appUrl: undefined };
};
// V1's verified Resend domain (lorevolve.com). Each environment has its own sending-only key.
const EMAIL_FROM = 'LorEvolve <noreply@lorevolve.com>';

export default defineConfig(({ mode }) => {
  const target = pick(mode);
  return {
    accountId: '00fbdee91927b8a2bcf2fb30b3b21dfb',
    worker: defineWorker({
      name: target.worker,
      entrypoint: 'vinext/server/fetch-handler',
      compatibilityDate: '2026-12-14',
      // Better Auth hashes passwords with node:crypto scrypt and uses AsyncLocalStorage.
      compatibilityFlags: ['nodejs_compat'],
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
        IMAGES: bindings.images(),
        ASSETS: bindings.assets(),
        DB: bindings.d1({ id: target.d1, jurisdiction: 'eu' }),
        FILES: bindings.r2({ name: target.r2, jurisdiction: 'eu' }),
        TURNSTILE_SITE_KEY: target.turnstileSiteKey && bindings.text(target.turnstileSiteKey),
        TURNSTILE_SECRET_KEY: target.turnstileSiteKey && bindings.secret(),
        APP_URL: target.appUrl && bindings.text(target.appUrl),
        BETTER_AUTH_SECRET: target.turnstileSiteKey && bindings.secret(),
        RESEND_API_KEY: target.turnstileSiteKey && bindings.secret(),
        EMAIL_FROM: target.turnstileSiteKey && bindings.text(EMAIL_FROM),
      },
    }),
  };
});
