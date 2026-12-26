import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';

test('older and newer history pages keep pending decisions accessible', async ({ page }) => {
  test.setTimeout(120000);
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Review archive');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page).toHaveURL(/\/workspace\/[a-f0-9-]+$/);
  const id = new URL(page.url()).pathname.split('/').pop();
  if (!id) throw new Error('Missing universe');
  const call = await connectMcp(page, id);
  const { version } = await call('current_universe', {});
  for (let i = 0; i < 22; i++) {
    const result = await call('propose_change', {
      requestId: randomUUID(),
      version: i === 0 ? version : Number(version) + 1,
      patch: { description: 'Revision ' + String(i) },
    });
    expect(result.status).toBe(i === 0 ? 'pending' : 'stale');
  }
  await page.goto('/workspace/' + id + '/changes');
  const history = page.getByRole('region', { name: 'History' });
  const older = history.getByRole('link', { name: 'Older changes' });
  const newer = history.getByRole('link', { name: 'Newer changes' });
  await expect(history.getByRole('article')).toHaveCount(20);
  await expect(newer).toHaveCount(0);
  await older.focus();
  await page.keyboard.press('Enter');
  await expect(history.getByRole('article')).toHaveCount(1);
  await expect(older).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pending (1)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reject' })).toBeEnabled();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await expect(newer).toBeVisible();
      if (width === 1440 || width === 390)
        await page.screenshot({
          path: 'test-results/history-' + colorScheme + '-' + String(width) + '.png',
          fullPage: true,
        });
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await newer.click();
  await expect(history.getByRole('article')).toHaveCount(20);
  await expect(older).toBeVisible();
});

test('review proposals individually and in a batch before changing the policy', async ({
  page,
}) => {
  test.setTimeout(120000);
  await register(page);
  await page.goto('/workspace');
  const name = 'Review ' + randomUUID();
  await page.getByLabel('Universe name').fill(name);
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page).toHaveURL(/\/workspace\/[a-f0-9-]+$/);
  const id = new URL(page.url()).pathname.split('/').pop();
  if (!id) throw new Error('Missing universe');
  const call = await connectMcp(page, id);
  await expect(page.getByLabel('token', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Access to ' + name })).toBeVisible();
  await expect(page.getByText(/permanent deletions always require your approval/)).toBeVisible();
  const current = () => call('current_universe', {});
  const { version } = await current();
  const batchId = randomUUID();
  for (const description of ['First draft', 'Second draft', 'Third draft']) {
    const proposal = await call('propose_change', {
      version,
      requestId: randomUUID(),
      batchId,
      patch: { description },
    });
    expect(proposal.status).toBe('pending');
  }
  expect((await current()).description).toBe('');
  await page.goto('/workspace/' + id + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).not.toBeChecked();
  const draft = page.getByRole('article').filter({ hasText: 'First draft' });
  await expect(draft.getByRole('heading', { name: 'Edit universe' })).toBeVisible();
  await expect(draft).toContainText('Integration client');
  await expect(draft).toContainText('before');
  await expect(draft).toContainText('after');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.screenshot({
        path: 'test-results/changes-' + colorScheme + '-' + String(width) + '.png',
        fullPage: true,
      });
    }
  }
  await draft.getByRole('button', { name: 'Reject' }).press('Enter');
  await expect(draft).toContainText('rejected');
  expect((await current()).description).toBe('');
  const summary = draft.locator('summary');
  await expect(draft.getByText('First draft')).toBeHidden();
  await summary.press('Enter');
  await expect(draft.getByText('First draft')).toBeVisible();
  await summary.press('Space');
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Pending (2)' })).toBeVisible();
  await page.getByRole('checkbox', { name: /Select all/ }).check();
  await page
    .getByRole('group', { name: 'Selected changes' })
    .getByRole('button', { name: 'Approve' })
    .click();
  await expect(page.getByText('No changes waiting for review.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('article').filter({ hasText: 'approved' })).toHaveCount(1);
  await expect(page.getByRole('article').filter({ hasText: 'stale' })).toHaveCount(1);
  const refreshed = await current();
  expect(refreshed.description).toMatch(/^(Second|Third) draft$/);
  const accepted = await call('propose_change', {
    version: refreshed.version,
    requestId: randomUUID(),
    patch: { description: 'Final draft' },
  });
  expect(accepted.status).toBe('automatic');
  await page.reload();
  await expect(page.getByRole('article').filter({ hasText: 'automatic' })).toContainText(
    'Final draft',
  );
  const base = '/workspace/' + id;
  const image = {
    requestId: randomUUID(),
    kind: 'cover',
    base64: readFileSync('public/icon-512.png').toString('base64'),
    version: (await current()).version,
    crop: { x: 0, y: 0.21875, width: 1, height: 0.5625 },
  };
  const upload = await call('propose_image', image);
  expect(upload.status).toBe('automatic');
  expect(await call('propose_image', image)).toEqual(upload);
  await page.goto(base);
  await expect(page.locator('#universe-content')).toContainText('Final draft');
  const cover = page.locator('#universe-content img[src*="/api/universe/"]');
  await expect
    .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  const source = await cover.getAttribute('src');
  if (!source) throw new Error('Missing cover URL');
  const visitor = await page.context().browser()?.newContext();
  if (!visitor) throw new Error('Missing browser');
  try {
    expect((await visitor.request.get(new URL(source, page.url()).href)).ok()).toBe(false);
  } finally {
    await visitor.close();
  }
  await page.goto(base + '/settings');
  await expect(async () => {
    await page.getByRole('button', { name: 'Emerald' }).click();
    await expect(page.getByRole('button', { name: 'Use account colour' })).toBeEnabled({
      timeout: 800,
    });
  }).toPass({ timeout: 10000 });
  await page.getByLabel('Custom HEX').fill('#147d60');
  await page.getByLabel('Name', { exact: true }).fill('Winter Isles');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(current).toMatchObject({ name: 'Winter Isles', accent: '#147d60' });
  // Wait for the settings page's post-save reload, as well as the MCP read.
  await expect(page.getByRole('link', { name: 'Switch universe, Winter Isles' })).toBeVisible();
  await page.goto(base + '/connections');
  await expect(page.getByLabel('URL', { exact: true })).toHaveValue(/winter-isles-/);
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByText('No clients have access.')).toBeVisible();
  await expect(page.getByText('Access revoked for Integration client.')).toBeVisible();
  await call.expectDenied();
  await page.goto('/workspace');
  await expect(page.locator('#universe-accent')).toHaveCount(0);
});
