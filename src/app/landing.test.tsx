import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Landing } from './landing';

const render = (signUpOpen: boolean, signInOpen: boolean) =>
  renderToStaticMarkup(<Landing signUpOpen={signUpOpen} signInOpen={signInOpen} />);

describe('landing page entry points', () => {
  it('offers registration first when it is open', () => {
    const html = render(true, true);
    expect(html).toContain('Today you can create an account');
    expect(html.indexOf('href="/sign-up"')).toBeGreaterThan(-1);
    expect(html.indexOf('href="/sign-up"')).toBeLessThan(html.indexOf('href="/sign-in"'));
    expect(html).not.toContain('Registration is closed');
  });

  it('offers only sign-in, and does not invite registration, when it is closed', () => {
    const html = render(false, true);
    expect(html).not.toContain('/sign-up');
    expect(html).not.toContain('you can create an account');
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('Registration is closed. Existing accounts can still sign in.');
  });

  it('offers no dead end when sign-in is unavailable', () => {
    for (const html of [render(true, false), render(false, false)]) {
      expect(html).not.toContain('href=');
      expect(html).not.toContain('you can create an account');
      expect(html).toContain('Sign-in is not available on this site yet.');
    }
  });

  it('always says what a universe is and that creating one is not available', () => {
    for (const html of [render(true, true), render(false, true), render(false, false)]) {
      expect(html).toContain('A universe holds one world: its lore, stories and timeline.');
      expect(html).toContain('Creating one is not available yet.');
    }
  });
});
