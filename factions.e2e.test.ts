import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';

test('review a faction before showing its profile and searchable alias', async ({ page }) => {
  test.setTimeout(150000);
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Councils');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page).toHaveURL(/\/workspace\/[a-f0-9-]+$/);
  const path = new URL(page.url()).pathname;
  const id = path.split('/').pop();
  if (!id) throw new Error('Missing universe');
  const call = await connectMcp(page, id);
  const typeId = randomUUID();
  const entryId = randomUUID();
  const type = {
    op: 'type',
    create: true,
    id: typeId,
    name: 'Council',
    fields: [],
    parentId: null,
  };
  const entry = {
    op: 'entry',
    create: true,
    typeId,
    id: entryId,
    name: 'River Assembly',
    values: {},
    fields: [],
    description: [],
    profile: { aliases: ['Senate'], status: 'Canon', founded: '-84', dissolved: '25' },
  };
  for (const change of [type, entry]) {
    const { version } = await call('faction_types', {});
    const result = await call('propose_faction', { requestId: randomUUID(), version, change });
    expect(result.status).toBe('pending');
    expect((await call('factions', {})).total).toBe(0);
    await page.goto(path + '/changes');
    const row = page.getByRole('article').filter({ hasText: 'Factions · Create · ' + change.name });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Approve' }).click();
    await expect(row.getByText('approved', { exact: true })).toBeVisible();
  }
  expect(await call('factions', { q: 'senate' })).toMatchObject({
    total: 1,
    items: [{ id: entryId }],
  });
  await page.goto(path + '/factions#entry/' + entryId);
  await expect(page.getByRole('heading', { name: entry.name })).toBeVisible();
  await expect(page.getByText('-84', { exact: true })).toBeVisible();
  await expect(page.getByText('25', { exact: true })).toBeVisible();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: 'test-results/faction-' + colorScheme + '-' + String(width) + '.png',
          fullPage: true,
        });
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      }
    }
  }
});
