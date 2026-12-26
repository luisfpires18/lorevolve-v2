import { rune } from './lore.helpers';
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

test('create, illustrate, find and restore a faction from the shared workspace', async ({
  page,
}) => {
  test.setTimeout(150000);
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.setViewportSize({ width: 1440, height: 950 });
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Highlands');
  await button('Create universe').click();
  await page.waitForURL(/\/workspace\/[^/]+$/);
  const base = new URL(page.url()).pathname;
  const universeId = base.split('/').pop();
  if (!universeId) throw new Error('Missing universe');
  await expect(link('Factions')).toBeVisible();
  await page.getByRole('link', { name: /Factions Browse kingdoms/ }).click();
  await expect(link('Factions')).toHaveAttribute('aria-current', 'page');
  await link('New type').click();
  await page.getByLabel('Type name').fill('Council');
  await button('Add field').click();
  await page.getByLabel('Field name').fill('Mandate');
  await button('Save type').click();
  await expect(link('Council 1 field')).toBeVisible();
  await link('All factions').click();
  await link('New faction').click();
  await page.getByLabel('Faction name').fill('North Council');
  await page.getByLabel('Type', { exact: true }).selectOption({ label: 'Council' });
  await page.getByLabel('Mandate').fill('Protect the river');
  await page.getByLabel('Aliases (one per line)').fill('Waterkeepers');
  await expect(page.getByLabel('Manual age')).toHaveCount(0);
  await page.getByLabel('Founded').fill('-25');
  await page.getByLabel('Dissolved').fill('-40');
  await expect(page.getByText('Dissolution cannot precede founding.')).toBeVisible();
  await page.getByLabel('Dissolved').clear();
  await button('Save faction').press('Enter');
  await link('Edit faction').click();
  await page.getByLabel('Add picture').setInputFiles(await rune(page));
  await button('Save picture').click();
  await expect(button('Re-crop picture')).toBeEnabled();
  await button('Save faction').click();
  await expect(link('Edit faction')).toBeVisible();
  await link('All factions').click();
  const search = page.getByLabel('Search factions');
  await search.fill('waterkeepers');
  const preview = page.getByRole('button', { name: /^Preview North Council/ });
  await preview.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('Protect the river');
  await page.keyboard.press('Escape');
  await expect(preview).toBeFocused();
  await preview.click();
  await link('Open faction').click();
  await link('All factions').click();
  await expect(search).toHaveValue('waterkeepers');
  await preview.click();
  await link('Open faction').click();
  await button('Faction actions').click();
  await button('Move to Trash').click();
  await button('Confirm move').click();
  await expect(search).toBeVisible();
  await link('Trash').click();
  await expect(page).toHaveURL(base + '/factions#trash');
  await link('Restore').click();
  await button('Confirm restore').click();
  await expect(page.getByText(/Trash is empty/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await button('Menu').click();
  await page.getByRole('dialog').getByRole('link', { name: 'Factions', exact: true }).click();
  await expect(preview).toBeVisible();
  await preview.click();
  await link('Open faction').click();
  await expect(page.getByText('Protect the river')).toBeVisible();
  await expect(button('Enlarge picture')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const entryId = new URL(page.url()).hash.split('/').pop();
  const client = await connectMcp(page, universeId);
  expect(await client('faction_detail', { id: entryId })).toMatchObject({
    name: 'North Council',
    hasImage: true,
    profile: { aliases: ['Waterkeepers'], founded: '-25' },
    effectiveFields: [{ name: 'Mandate' }],
  });
  expect((await client('faction_trash', {})).total).toBe(0);
});

test('Types and Trash stay in the selected collection at every rail size', async ({ page }) => {
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Crossroads');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page).toHaveURL(/\/workspace\/[a-f0-9-]+$/);
  const base = page.url();
  const rail = page.getByRole('navigation', { name: 'Universe', exact: true });
  for (const name of ['Lore', 'Characters', 'Locations', 'Factions']) {
    const section = rail.getByRole('link', { name, exact: true });
    await section.click();
    const views = page.getByRole('navigation', { name: name + ' views' });
    for (const label of ['Types', 'Trash']) {
      const link = views.getByRole('link', { name: label });
      await link.press('Enter');
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(section).toHaveAttribute('aria-current', 'page');
      await expect(page).toHaveURL(base + '/' + name.toLowerCase() + '#' + label.toLowerCase());
      await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible();
    }
  }
  await page.getByRole('button', { name: 'Hide sidebar' }).click();
  await page.getByRole('link', { name: 'Types', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Faction types' })).toBeFocused();
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 720 });
      await expect(page.getByRole('link', { name: 'All factions' })).toBeInViewport();
      await expect(page.getByRole('link', { name: 'Trash', exact: true })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  }
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(rail.getByRole('link', { name: /^(Types|Trash)$/ })).toHaveCount(0);
  await expect(rail.getByRole('link', { name: 'Factions' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
