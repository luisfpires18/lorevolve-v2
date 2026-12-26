import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';
import { referenceJourney } from './reference-journey.helpers';
import { loreJourney } from './lore-journey.helpers';

async function connect(page: Page) {
  await register(page, 'River');
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Weapons of Order');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page.getByRole('heading', { name: 'Weapons of Order' })).toBeVisible();
  const path = new URL(page.url()).pathname;
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  return { path, call };
}

test('a connected writer and the workspace share Lore and recovery decisions', async ({
  page,
}, info) => {
  test.setTimeout(150000);
  const { path, call } = await connect(page);
  await loreJourney(page, path, call, info.outputPath('lore'));
});

test('a long article without artwork preserves typed facts and resolves mentions across changes', async ({
  page,
}) => {
  test.setTimeout(90000);
  const { path, call } = await connect(page);
  await page.goto(path + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  async function send(change: object) {
    const { version } = await call('lore_entries', {});
    const result = await call('propose_lore', { requestId: randomUUID(), version, change });
    expect(result.status).toBe('automatic');
  }
  const typeId = randomUUID();
  await send({ op: 'type', create: true, id: typeId, parentId: null, name: 'Rune', fields: [] });
  const target = {
    op: 'entry',
    id: randomUUID(),
    typeId,
    name: 'Tide mark',
    fields: [],
    values: {},
    description: [],
  };
  await send({ ...target, create: true });
  const id = randomUUID();
  const name =
    'A register of the last names carried on the final voyage of the Choir, preserved by the keepers of the islands until the tide returns';
  const fields = Array.from({ length: 14 }, (_, index) => ({
    id: randomUUID(),
    name: 'Watch ' + String(index + 1),
    kind: 'number',
    required: true,
  }));
  const values = Object.fromEntries(fields.map((field, index) => [field.id, index]));
  const description = [
    { text: 'At the gate, look for the ' },
    { mention: target.id },
    { text: '.\n\n' + ('The bell rings across the harbour. '.repeat(16) + '\n\n').repeat(6) },
  ];
  await send({ op: 'entry', create: true, id, typeId, name, fields, values, description });
  await send({ ...target, name: 'Rune of Tides' });
  expect(await call('lore_detail', { id })).toMatchObject({ name, values, hasImage: false });
  expect((await call('lore_backlinks', { id: target.id })).items).toMatchObject([{ id, name }]);
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto(path + '/lore#entry/' + id);
  const article = page.getByRole('article');
  await expect(article.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(article.locator('img')).toHaveCount(0);
  const properties = article.locator('.entry-facts dd');
  await expect(properties).toHaveCount(fields.length);
  await expect(properties.first()).toHaveText('0');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await article.getByRole('link', { name: 'Rune of Tides' }).press('Enter');
  await expect(article.getByRole('heading', { name: 'Mentioned in' })).toBeVisible();
  await article.getByRole('link', { name }).press('Enter');
  await expect(article.getByRole('heading', { name, exact: true })).toBeVisible();
  await send({ op: 'trash', id: target.id });
  await page.reload();
  await expect(article.getByText('[Unavailable entry]')).toBeVisible();
  await expect(article.getByRole('link', { name: 'Rune of Tides' })).toHaveCount(0);
});

test('mixed sources are distinct in backlinks, removal and AI review', async ({ page }) => {
  test.setTimeout(90000);
  const { path, call } = await connect(page);
  await referenceJourney(page, path, call);
});
