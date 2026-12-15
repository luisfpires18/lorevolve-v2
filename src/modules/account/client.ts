// Browser-side calls to the auth endpoints. Going through HTTP keeps the origin check, Turnstile
// and the rate limits of #9 in force for every screen.
export interface AuthFailure {
  code: string;
  status: number;
}

/** POSTs to /api/auth/<path>. Resolves to null on success. */
export async function postAuth(
  path: string,
  body: object,
  captcha?: string,
): Promise<AuthFailure | null> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (captcha) headers['x-captcha-response'] = captcha;
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!response) return { code: 'NETWORK', status: 0 };
  if (response.ok) return null;
  const data = (await response.json().catch(() => ({}))) as { code?: string };
  return { code: data.code ?? 'UNKNOWN', status: response.status };
}

/** The id of the user the server sees now: '' when signed out, null when it cannot be asked. */
export async function sessionUserId(): Promise<string | null> {
  try {
    const response = await fetch('/api/auth/get-session', { signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return null;
    const session = await response.json<{ user?: { id?: string } } | null>();
    return session?.user?.id ?? '';
  } catch {
    return null;
  }
}

const AVATAR = '/api/account/avatar';
const NETWORK: AuthFailure = { code: 'NETWORK', status: 0 };

const failureOf = async (response: Response): Promise<AuthFailure> => {
  const data = (await response.json().catch(() => ({}))) as { code?: string };
  return { code: data.code ?? 'UNKNOWN', status: response.status };
};

/** Uploads a new avatar for the signed-in account. Resolves to its version, or to the failure. */
export async function uploadAvatar(file: File): Promise<{ version: string } | AuthFailure> {
  const response = await fetch(AVATAR, {
    method: 'POST',
    body: file,
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!response) return NETWORK;
  if (!response.ok) return failureOf(response);
  const data = (await response.json().catch(() => ({}))) as { version?: string };
  return data.version ? { version: data.version } : { code: 'UNKNOWN', status: 200 };
}

/** Removes the signed-in account's avatar. Resolves to null on success. */
export async function deleteAvatar(): Promise<AuthFailure | null> {
  const response = await fetch(AVATAR, {
    method: 'DELETE',
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!response) return NETWORK;
  return response.ok ? null : failureOf(response);
}

const MESSAGES: Record<string, string> = {
  NETWORK: 'Could not reach LorEvolve. Check your connection and try again.',
  INVALID_EMAIL_OR_PASSWORD: 'Email or password is incorrect.',
  EMAIL_NOT_VERIFIED: 'Verify your email before signing in. We sent you a new link.',
  INVALID_NAME: 'Enter a name of 1 to 80 characters.',
  MISMATCH: 'Both passwords must match.',
  INVALID_EMAIL: 'Enter a valid email address.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters.',
  PASSWORD_TOO_LONG: 'Use 128 characters or fewer.',
  EMAIL_PASSWORD_SIGN_UP_DISABLED: 'Registration is closed.',
  INVALID_TOKEN: 'This link is invalid, has expired or was already used.',
  MISSING_RESPONSE: 'The security check did not finish. Wait a moment and try again.',
  VERIFICATION_FAILED: 'The security check failed. Try again.',
  INVALID_PASSWORD: 'Current password is incorrect.',
  INVALID_IMAGE: 'That file is not a PNG, JPEG or WebP picture this site can use.',
  TOO_LARGE: 'The picture is larger than 2 MB.',
  CONFLICT: 'The picture was changed from another tab. Reload the page and try again.',
  UNAUTHORIZED: 'Your session has ended. Sign in again.',
};

/** What to tell the user about a failed auth call. */
export function authMessage(failure: AuthFailure): string {
  if (failure.status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (failure.status === 413) return MESSAGES.TOO_LARGE ?? '';
  if (failure.status >= 500) return 'Something went wrong on our side. Try again in a few minutes.';
  return MESSAGES[failure.code] ?? 'Something went wrong. Try again.';
}

const SITE = 'http://site.invalid';

/**
 * Only same-site paths are followed after sign-in. The value is parsed the way a browser parses
 * it, because browsers drop tabs and newlines and read "\\" as "/": "/\t/host" is "//host".
 */
export function safeNext(next: unknown, fallback: string): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  try {
    const url = new URL(next, SITE);
    return url.origin === SITE && !url.pathname.startsWith('//') && url.pathname !== '/sign-in'
      ? url.pathname + url.search + url.hash
      : fallback;
  } catch {
    return fallback;
  }
}
