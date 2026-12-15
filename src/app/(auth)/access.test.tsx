import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import SignUpPage from './sign-up/page';
import SignInPage from './sign-in/page';

vi.mock('../actor', () => ({ currentActor: () => null }));
vi.mock('../../modules/account/server', () => ({
  authSettings: () => ({ signUpOpen: false, turnstileSiteKey: 'site' }),
}));

it('keeps sign-in available without inviting closed registration', async () => {
  const registration = renderToStaticMarkup(await SignUpPage());
  expect(registration).toContain('Registration is closed.');
  expect(registration).not.toContain('<form');
  expect(registration).toContain('href="/sign-in"');
  const login = renderToStaticMarkup(await SignInPage({ searchParams: Promise.resolve({}) }));
  expect(login).toContain('<form');
  expect(login).not.toContain('/sign-up');
});
