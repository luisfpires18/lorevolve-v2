import { env } from 'cloudflare:workers';

export { waitUntil } from 'cloudflare:workers';

// Deployed environments set APP_URL; local dev and tests leave it unset and use the request URL.
export const appUrl: string | undefined = env.APP_URL;
export const authSecret: string | undefined = env.BETTER_AUTH_SECRET;
export const turnstileSiteKey = env.TURNSTILE_SITE_KEY;
export const turnstileSecret: string | undefined = env.TURNSTILE_SECRET_KEY;
