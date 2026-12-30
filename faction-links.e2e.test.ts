import { test, expect, type Page } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp, toggleApproval } from './mcp.helpers';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID as uuid } from 'node:crypto';

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
async function setup(page: Page) {
  await register(page);
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Courts');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await page.waitForURL(/\/workspace\/[a-f0-9-]+$/);
  const path = new URL(page.url()).pathname;
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  await page.goto(path + '/changes');
  await toggleApproval(page, call, true);
  const type = { op: 'type', id: uuid(), create: true, name: 'Court', fields: [], parentId: null };
  const make = (name: string) => ({
    op: 'entry',
    id: uuid(),
    name,
    create: true,
    typeId: type.id,
    fields: [],
    values: {},
    description: [],
    profile: { aliases: [name + ' alias'], status: 'Canon' },
  });
  const crown = make('Crown'),
    guard = make('Guard');
  async function propose(change: object, domain = 'faction') {
    const { version } = await call('factions', {});
    const result = await call('propose_' + domain, { change, version, requestId: uuid() });
    expect(result.status).toBe('automatic');
  }
  for (const change of [type, crown, guard]) await propose(change);
  return { path, call, crown, guard, propose, type, make };
}
test('reporting lines share the parent picker, subtree filter and MCP path', async ({ page }) => {
  test.setTimeout(90000);
  const { path, call, crown, guard } = await setup(page);
  await page.goto(path + '/factions#entry/' + guard.id);
  await link(page, 'Edit faction').click();
  await page.getByLabel('Find a parent').fill('crown alias');
  await page.getByLabel('Parent faction', { exact: true }).selectOption(crown.id);
  for (const [width, colorScheme] of [
    [1440, 'light'],
    [390, 'dark'],
  ] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 820 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Save faction' }).press('Enter');
  await expect(page.getByRole('navigation', { name: 'Parent factions' })).toContainText('Crown');
  expect(await call('faction_detail', { id: guard.id })).toMatchObject({
    ancestors: [{ id: crown.id }],
  });
  expect(await call('faction_detail', { id: crown.id })).toMatchObject({
    children: [{ id: guard.id }],
  });
  expect(await call('factions', { parentId: null })).toMatchObject({ total: 1 });
  expect(await call('factions', { ancestorId: crown.id })).toMatchObject({ total: 2 });
  await link(page, 'All factions').click();
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByLabel('Faction and descendants').selectOption('root');
  await expect(page.getByRole('button', { name: /Preview Guard/ })).toHaveCount(0);
});

test('add a member and separate allegiance then follow the inverse profile', async ({ page }) => {
  test.setTimeout(90000);
  const { path, call, crown, propose, type, make } = await setup(page);
  const person = make('Rin');
  await propose(type, 'character');
  await propose(person, 'character');
  await page.goto(path + '/factions#entry/' + crown.id);
  await link(page, 'Edit faction').click();
  await page.getByLabel('Search characters for roster').fill('Rin alias');
  await page.getByLabel('Add member', { exact: true }).selectOption(person.id);
  await page.getByLabel('Rank', { exact: true }).fill('Captain');
  await page.getByLabel('Start', { exact: true }).fill('10');
  await page.getByLabel('End', { exact: true }).fill('15');
  await page.getByRole('button', { name: 'Add assignment' }).click();
  await page.getByLabel('Start', { exact: true }).last().fill('20');
  await page.getByLabel('Leader', { exact: true }).last().check();
  await page.getByLabel('Add allegiance', { exact: true }).selectOption(person.id);
  await page.getByRole('button', { name: 'Save faction' }).click();
  await expect(link(page, 'Rin')).toHaveCount(2);
  expect(await call('faction_detail', { id: crown.id })).toMatchObject({
    leaders: [{ id: person.id, assignment: { start: '20', leader: true } }],
  });
  await link(page, 'Rin').first().click();
  await expect(page.getByText('Member of · Captain · 10 – 15 · Leader · 20 – ?')).toBeVisible();
  await expect(page.getByText('Allegiance to')).toBeVisible();
  expect((await call('character_detail', { id: person.id })).relationships).toHaveLength(2);
});

test('share a place between capital, headquarters and territory', async ({ page }) => {
  test.setTimeout(90000);
  const { path, call, crown, propose, type } = await setup(page);
  await propose(type, 'location');
  await propose({ ...crown, profile: { ...crown.profile, parentId: null } }, 'location');
  await page.goto(path + '/factions#entry/' + crown.id);
  await link(page, 'Edit faction').click();
  for (const name of ['Choose capital', 'Choose headquarters', 'Add territory'])
    await page.getByLabel(name, { exact: true }).selectOption(crown.id);
  await page.getByLabel('Former territory').press('Space');
  await page.getByLabel('Control start').fill('-25');
  await page.getByLabel('Control end').fill('12');
  for (const [width, colorScheme] of [
    [390, 'dark'],
    [1440, 'light'],
  ] as const) {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole('button', { name: 'Save faction' }).click();
  await expect(link(page, 'Crown')).toHaveCount(3);
  await expect(page.getByText('Former territory · -25 – 12', { exact: true })).toBeVisible();
  await link(page, 'Crown').first().click();
  await expect(page.getByText('Former territory of · -25 – 12', { exact: true })).toBeVisible();
  expect((await call('location_detail', { id: crown.id })).relationships).toContainEqual(
    expect.objectContaining({ kind: 'territory', former: true, start: '-25', end: '12' }),
  );
  await expect(page.getByText('Capital of', { exact: true })).toBeVisible();
  expect((await call('location_detail', { id: crown.id })).relationships).toHaveLength(3);
});

test('edit diplomatic links from the receiving side without duplicating them', async ({ page }) => {
  test.setTimeout(90000);
  const { path, call, crown, guard } = await setup(page);
  await page.goto(path + '/factions#entry/' + crown.id);
  await link(page, 'Edit faction').click();
  await page.getByLabel('Pays tribute to', { exact: true }).selectOption(guard.id);
  await page.getByRole('button', { name: 'Save faction' }).click();
  await link(page, 'Guard').click();
  await expect(page.getByText('Receives tribute from', { exact: true })).toBeVisible();
  await link(page, 'Edit diplomacy').click();
  await page.getByRole('button', { name: 'Remove tribute' }).click();
  await page.getByLabel('Allied with', { exact: true }).selectOption(guard.id);
  await page.getByRole('button', { name: 'Save faction' }).click();
  await expect(link(page, 'Edit faction')).toBeVisible();
  await expect(page.getByText('Allied with', { exact: true })).toBeVisible();
  await link(page, 'Guard').click();
  await expect(page.getByText('Allied with', { exact: true })).toBeVisible();
  expect((await call('faction_detail', { id: guard.id })).relationships).toMatchObject([
    { kind: 'alliance', id: crown.id },
  ]);
});
