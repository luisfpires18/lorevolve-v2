import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Landing } from './landing';

describe('landing page entry points', () => {
  it('offers registration first when it is open', () => {
    const html = renderToStaticMarkup(<Landing signUpOpen />);
    expect(html).toContain('href="/sign-up"');
    expect(html).toContain('href="/sign-in"');
    expect(html.indexOf('/sign-up')).toBeLessThan(html.indexOf('/sign-in'));
    expect(html).not.toContain('Registration is closed');
  });

  it('offers only sign-in and says so when registration is closed', () => {
    const html = renderToStaticMarkup(<Landing signUpOpen={false} />);
    expect(html).not.toContain('/sign-up');
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('Registration is closed. Existing accounts can still sign in.');
  });
});
