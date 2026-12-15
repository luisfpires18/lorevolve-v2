// Browser checks for registration, sign-in, sign-out and recovery (#4) on the local dev server.
// Turnstile uses Cloudflare's always-pass test keys. Delivered email is checked on dev, not here.
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Cookie, type Page } from '@playwright/test';
import { openMenu, verifyLink } from './e2e.helpers';

const email = `auth-${randomUUID()}@example.com`;
const password = randomUUID();
// The session from the first test, reused by the second: sign-in is rate limited.
let session: Cookie[] = [];

// Wait for Turnstile before submitting a protected form.
async function submit(page: Page, button: string, outcome: () => Promise<void>, captcha = true) {
  if (captcha) {
    const token = page.locator('[name="cf-turnstile-response"]');
    await expect(token).toHaveValue(/.+/, { timeout: 20_000 });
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
  await expect(page.getByRole('heading', { name: 'My Universes' })).toBeVisible();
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
  session = await page.context().cookies();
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
  for (const address of [email, `nobody-${randomUUID()}@example.com`]) {
    await page.goto('/forgot-password');
    await page.getByRole('textbox', { name: 'Email' }).fill(address);
    await submit(page, 'Send reset link', async () => {
      const status = page.locator('main').getByRole('status');
      await expect(status).toHaveText(
        `If ${address} has an account, check your inbox and spam folder for a reset link. It works once and expires in one hour.`,
      );
      await expect(status).toBeFocused();
      await expect(page.locator('form')).toHaveCount(0);
    });
  }
});

test('a missing, invalid or used reset link explains itself', async ({ page }) => {
  await page.goto('/reset-password');
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'invalid, has expired or was already used',
  );
  await expect(page.getByRole('link', { name: 'Request a new link' })).toBeVisible();

  await page.goto('/reset-password?error=INVALID_TOKEN');
  await expect(page.getByRole('link', { name: 'Request a new link' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save new password' })).toHaveCount(0);

  await page.goto('/reset-password?token=not-a-real-token');
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password').fill(password);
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

// Local email never arrives. Read just the reset link for the account created by this run.
function localResetLink() {
  const dir = '.cloudflare/state/v3/d1/miniflare-D1DatabaseObject';
  const file = readdirSync(dir).find((name) => /^[\da-f]+\.sqlite$/.test(name));
  if (!file) throw new Error('Apply the local D1 migrations first.');
  const db = new DatabaseSync(`${dir}/${file}`, { readOnly: true });
  try {
    const row = db
      .prepare(
        `SELECT identifier FROM verification JOIN user ON user.id=verification.value
      WHERE email=? AND identifier LIKE 'reset-password:%' ORDER BY verification.created_at DESC LIMIT 1`,
      )
      .get(email);
    if (typeof row?.identifier !== 'string')
      throw new Error('No reset request for the local fixture.');
    return `/api/auth/reset-password/${row.identifier.slice('reset-password:'.length)}?callbackURL=%2Freset-password`;
  } finally {
    db.close();
  }
}

test('keyboard reset retries, revokes the active session and retires the link', async ({
  page,
}) => {
  await page.context().addCookies(session);
  const link = localResetLink();
  await page.goto(link);
  await expect(page.locator('header')).not.toHaveAttribute('data-actor', '');
  const input = page.getByLabel('New password', { exact: true });
  const confirm = page.getByLabel('Confirm password');
  const save = page.getByRole('button', { name: 'Save new password' });
  const replacement = randomUUID();
  await page.route('**/api/auth/reset-password', (route) => route.abort(), { times: 1 });
  for (const firstTry of [true, false]) {
    await input.fill(replacement);
    await page.keyboard.press('Tab');
    await expect(confirm).toBeFocused();
    await confirm.fill(replacement);
    await page.keyboard.press('Tab');
    await expect(save).toBeFocused();
    await page.keyboard.press('Enter');
    if (firstTry) {
      const alert = page.locator('main').getByRole('alert');
      await expect(alert).toContainText('Check your connection');
      await expect(alert).toBeFocused();
    }
  }
  const status = page.locator('main').getByRole('status');
  await expect(status).toContainText('Password changed');
  await expect(page.locator('header')).toHaveAttribute('data-actor', '');
  await expect(status).toBeFocused();
  await page.goto('/account');
  await expect(page).toHaveURL(/\/sign-in\?next=\/account$/);
  await page.goto(link);
  await expect(page.locator('main').getByRole('alert')).toContainText('already used');
  await expect(save).toHaveCount(0);
  await page.getByRole('link', { name: 'Request a new link' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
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
