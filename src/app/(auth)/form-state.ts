import type { AuthFailure } from '../../modules/account';

// State of an auth form between submits.
export interface FormState {
  failure?: AuthFailure;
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

// A ref for the Notice that reports a result: focus moves to it, so it is read out and the
// keyboard continues from there.
export const focusOnMount = (element: HTMLElement | null) => {
  element?.focus();
};
