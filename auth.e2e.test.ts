// Browser checks for registration, sign-in, sign-out and recovery (#4) on the local dev server.
// Turnstile uses Cloudflare's always-pass test keys. Delivered email is checked on dev, not here.
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Cookie, type Page } from '@playwright/test';
import { openMenu, verifyLink } from './e2e.helpers';

const email = `auth-${randomUUID()}@example.com`;
const password = randomUUID();
// The session from the first test, reused by the second: sign-in is rate limited.
let session: Cookie[] = [];

// Waits for the Turnstile token, then submits. Retries cover a click before hydration.
async function submit(page: Page, button: string, outcome: () => Promise<void>, captcha = true) {
  if (captcha) {
    const token = page.locator('[name="cf-turnstile-response"]');
    await expect(token).not.toHaveValue('', { timeout: 20_000 });
  }
  await page.getByRole('button', { name: button }).click();
  await outcome();
}

test.describe.configure({ mode: 'serial' });

test('registration asks to check email, and the link opens the account', async ({ page }) => {
  await page.goto('/sign-up');
  await expect(page).toHaveTitle('Create an account · LorEvolve');
  await page.getByRole('textbox', { name: 'Name' }).fill('Ada');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await submit(page, 'Create account', async () => {
    await expect(page.locator('main').getByRole('status')).toContainText(
      `verification link to ${email}`,
    );
    // Focus follows the result, so it is read out and the keyboard continues from it.
    await expect(page.locator('main').getByRole('status')).toBeFocused();
  });
  // No session before verification: the protected route sends the visitor to sign-in.
  await page.goto('/account');
  await expect(page).toHaveURL(/\/sign-in\?next=\/account$/);
  // An unverified account cannot sign in either.
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await submit(page, 'Sign in', async () => {
    await expect(page.locator('main').getByRole('alert')).toContainText(
      'Verify your email before signing in',
    );
  });

  await submit(
    page,
    'Send a new link',
    async () => {
      await expect(page.locator('main').getByRole('status')).toBeFocused();
    },
    false,
  );

  await page.goto(verifyLink(email));
  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole('heading', { name: 'Workspace' })).toBeVisible();
  session = await page.context().cookies();

  // A used link does not sign anyone in again.
  await page.context().clearCookies();

  await page.goto(verifyLink(email));
  await expect(page.locator('main').getByRole('status')).toContainText(
    'A verification link works once',
  );
});

test('sign out ends the session; sign in returns to the protected route', async ({ page }) => {
  await page.context().addCookies(session);
  await page.goto('/account');
  await expect(async () => {
    await openMenu(page);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 3000 });
  }).toPass();
  await page.goto('/account');
  await expect(page).toHaveURL(/\/sign-in\?next=\/account$/);

  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password');
  await submit(page, 'Sign in', async () => {
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      'Email or password is incorrect.',
    );
  });
  // The email survives the failed attempt.
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await submit(page, 'Sign in', async () => {
    await expect(page).toHaveURL(/\/account$/);
  });
  // The session persists across a reload, and a signed-in visitor skips the sign-in screen.
  await page.reload();
  await expect(page.locator('main').getByText(`Signed in as ${email}`)).toBeVisible();
  for (const next of ['https://evil.example/', '/%09/evil.example', '/%5Cevil.example']) {
    await page.goto(`/sign-in?next=${next}`);
    await expect(page).toHaveURL(/localhost:\d+\/workspace$/);
  }
});

test('sign-in keeps the action pending, then focuses the error on a throttle', async ({ page }) => {
  await page.goto('/sign-in');
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/auth/sign-in/email', async (route) => {
    await ready;
    await route.fulfill({ status: 429, json: {} });
  });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await submit(page, 'Sign in', async () => {
    await expect(page.getByRole('button', { name: 'Signing in' })).toBeDisabled();
    release();
    const alert = page.locator('main').getByRole('alert');
    await expect(alert).toHaveText(/Too many attempts/);
    await expect(alert).toBeFocused();
    await expect(page.getByLabel('Email')).toHaveValue(email);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });
});

test('registration associates mistakes with the field and retains no password', async ({
  page,
}) => {
  await page.goto('/sign-up');
  await page.getByLabel('Name', { exact: true }).fill('Ada');
  await page.getByLabel('Email').fill(email);
  const input = page.getByLabel('Password', { exact: true });
  await input.fill(password);
  await page.getByLabel('Confirm password').fill('different');
  await submit(
    page,
    'Create account',
    async () => {
      await expect(page.getByLabel('Confirm password')).toHaveAccessibleDescription(
        'Both passwords must match.',
      );
      await expect(input).toHaveValue('');
      await expect(page.getByLabel('Email')).toHaveValue(email);
    },
    false,
  );
});

test('an expired verification link offers a new one', async ({ page }) => {
  await page.goto(verifyLink(email, -60));
  await expect(page).toHaveURL(/\/verified\?error=/);
  await expect(page.locator('main').getByRole('alert')).toHaveText(
    'This verification link is invalid or has expired.',
  );
  await page.getByRole('textbox', { name: 'Email' }).fill(`nobody-${randomUUID()}@example.com`);
  await submit(
    page,
    'Send a new link',
    async () => {
      await expect(page.locator('main').getByRole('status')).toContainText('for a new link');
    },
    false,
  );
});

test('password recovery does not reveal whether an account exists', async ({ page }) => {
  const unknown = `nobody-${randomUUID()}@example.com`;
  await page.goto('/forgot-password');
  await page.getByRole('textbox', { name: 'Email' }).fill(unknown);
  await submit(page, 'Send reset link', async () => {
    await expect(page.locator('main').getByRole('status')).toContainText(
      `If ${unknown} has an account`,
    );
  });
});

test('a missing, invalid or used reset link explains itself', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'invalid, has expired or was already used',
  );
  await expect(page.getByRole('link', { name: 'Request a new link' })).toBeVisible();

  await page.goto('/reset-password?token=not-a-real-token');
  await page.getByRole('textbox', { name: 'New password' }).fill(randomUUID());
  await submit(
    page,
    'Save new password',
    async () => {
      await expect(page.locator('main').getByRole('alert')).toContainText(
        'invalid, has expired or was already used',
      );
    },
    false,
  );
});

const SCREENS = [
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password?token=x',
  '/verified?error=x',
];

for (const theme of ['light', 'dark'] as const) {
  test(`auth screens pass axe-core and fit 320, 390, 768 and 1440 (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const screen of SCREENS) {
        await page.goto(screen);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `sideways scroll on ${screen} at ${String(width)}`).toBe(0);
        // Turnstile renders in a cross-origin frame that Cloudflare owns.
        const results = await new AxeBuilder({ page }).exclude('iframe').analyze();
        expect(results.violations, `axe on ${screen} at ${String(width)}`).toEqual([]);
      }
    }
  });
}

test('keyboard completes sign-in fields in order', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('textbox', { name: 'Email' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Password' })).toBeFocused();
});
