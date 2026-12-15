import { regexes } from 'zod/mini';
import type { AuthFailure } from '../../modules/account';

// State of an auth form between submits.
export interface FormState {
  failure?: AuthFailure;
  name?: string;
  field?: 'email' | 'name' | 'password' | 'confirmation';
  // Set when the request went through.
  done?: boolean;
  // The email last submitted, so the field keeps it after an error.
  email?: string;
  // Counts submits: each one needs a fresh Turnstile token.
  attempt: number;
}

export const INITIAL: FormState = { attempt: 0 };

export const text = (data: FormData, name: string): string => {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
};

export const captcha = (data: FormData) => text(data, 'cf-turnstile-response');

export function emailError(email: string): AuthFailure | null {
  return regexes.email.test(email) ? null : { code: 'INVALID_EMAIL', status: 400 };
}

export function passwordError(data: FormData): AuthFailure | null {
  return text(data, 'password') === text(data, 'confirmation')
    ? null
    : { code: 'MISMATCH', status: 400 };
}

function errorField(code: string): FormState['field'] {
  if (code === 'INVALID_NAME') return 'name';
  if (code === 'INVALID_EMAIL') return 'email';
  if (code === 'MISMATCH') return 'confirmation';
  return code.startsWith('PASSWORD_') ? 'password' : undefined;
}

// Only preserve non-secret fields. Remount Turnstile for a fresh token on retry.
export function result(
  previous: FormState,
  failure: AuthFailure | null,
  email?: string,
): FormState {
  const attempt = previous.attempt + 1;
  return failure
    ? { attempt, email, failure, field: errorField(failure.code) }
    : { attempt, email, done: true };
}

// A ref for the Notice that reports a result: focus moves to it, so it is read out and the
// keyboard continues from there.
export const focusOnMount = (element: HTMLElement | null) => {
  element?.focus();
};
