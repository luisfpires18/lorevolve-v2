import { expect, test } from '@playwright/test';
import { register, openMenu } from './e2e.helpers';

test('accent and opt-in belong to the account, even without storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    new MutationObserver((_, observer) => {
      if (!document.querySelector('body')) return;
      (window as { initialAccent?: string }).initialAccent =
        document.getElementById('account-accent')?.textContent ?? '';
      observer.disconnect();
    }).observe(document, { subtree: true, childList: true });
  });
  await register(page);
  const first = await page.context().cookies();
  await page.goto('/account#appearance');
  const input = page.getByLabel('Custom HEX');
  const follow = page.getByRole('checkbox', { name: 'Use universe accent when available' });
  const save = page.getByRole('button', { name: 'Save accent' });
  const sheet = page.locator('#account-accent');
  await expect(input).toHaveValue('#dc143c');
  await expect(follow).toBeChecked();
  await input.fill('red');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(save).toBeDisabled();
  await page.getByRole('button', { name: 'Teal' }).click();
  await expect(input).toHaveValue('#078686');
  await input.fill('#00BBFF');
  await follow.uncheck();
  await save.click();
  await expect(page.getByText('Accent settings saved.')).toBeVisible();
  const rule = await sheet.textContent();
  expect(rule).toContain('--primary:');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.reload();
    await expect(input).toBeEnabled();
    await expect(input).toHaveValue('#00bbff');
    await expect(follow).not.toBeChecked();
    expect(await page.evaluate(() => (window as { initialAccent?: string }).initialAccent)).toBe(
      rule,
    );
    await page
      .locator('section')
      .filter({ hasText: 'Appearance' })
      .screenshot({ path: `test-results/appearance-${colorScheme}.png` });
  }
  await openMenu(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await expect.poll(() => sheet.textContent()).not.toContain('--primary:');
  await register(page);
  const second = await page.context().cookies();
  await page.goto('/account#appearance');
  await expect(input).toHaveValue('#dc143c');
  await expect(follow).toBeChecked();
  await page.getByRole('button', { name: 'Emerald' }).click();
  await save.click();
  await expect.poll(() => sheet.textContent()).toContain('--primary:');
  await page.getByRole('button', { name: 'Reset accent' }).click();
  await expect.poll(() => sheet.textContent()).not.toContain('--primary:');
  await page.reload();
  await expect(input).toHaveValue('#dc143c');
  await page.context().clearCookies();
  await page.context().addCookies(first);
  // Revisit the server even when the fragment is unchanged.
  await page.reload();
  await expect(page).toHaveURL(/sign-in/);
  await page.context().addCookies(second);
  await page.goto('/account#appearance');
  await expect(follow).toBeChecked();
});
