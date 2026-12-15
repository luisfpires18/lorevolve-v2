import { describe, expect, it } from 'vitest';
import { authMessage, safeNext } from './client';

describe('safeNext', () => {
  it('follows same-site paths only', () => {
    expect(safeNext('/account', '/x')).toBe('/account');
    expect(safeNext('/a?b=1#c', '/x')).toBe('/a?b=1#c');
    for (const bad of [
      undefined,
      ['/account', '/workspace'],
      '/sign-in',
      '/a/..//other.example',
      '',
      'account',
      'https://evil.example/',
      '//evil.example',
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r\\evil.example',
      '/\\evil.example',
    ]) {
      expect(safeNext(bad, '/x')).toBe('/x');
    }
  });
});

describe('authMessage', () => {
  it('names a throttle whatever the code, and falls back for unknown codes', () => {
    expect(authMessage({ code: 'INVALID_EMAIL_OR_PASSWORD', status: 429 })).toMatch(
      /Too many attempts/,
    );
    expect(authMessage({ code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 })).toBe(
      'Email or password is incorrect.',
    );
    expect(authMessage({ code: 'SOMETHING_NEW', status: 400 })).toBe(
      'Something went wrong. Try again.',
    );
  });
});
