import { randomUUID as uuid } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

type Client = (name: string, args: object) => Promise<Record<string, unknown>>;
const type = (name: string, parentId: string | null = null, fields: object[] = []) => ({
  op: 'type',
  create: true,
  id: uuid(),
  name,
  parentId,
  fields,
});
const entry = (name: string, typeId: string) => ({
  op: 'entry',
  create: true,
  id: uuid(),
  name,
  typeId,
  fields: [],
  values: {},
  description: [{ text: 'Recorded in the archive of the Order.' }],
});
const field = (name: string, kind: string) => ({ name, kind, id: uuid(), required: true });

function samples() {
  const rank = field('Rank', 'number'),
    bound = field('Bound', 'boolean'),
    origin = field('Provenance', 'text');
  const root = type('Weapon', null, [rank]);
  const sword = type('Sword', root.id, [bound]);
  const great = type('Greatsword', sword.id);
  const rune = type('Rune'),
    profession = type('Profession');
  const seal = entry('Rune of the First Tide', rune.id);
  const keeper = entry('Keeper of the Ashen Archive', profession.id);
  const blade = {
    ...entry('Oath of the Last Watch', great.id),
    fields: [origin],
    values: { [rank.id]: 0, [bound.id]: false, [origin.id]: 'Western vault' },
    description: [
      { text: 'The oath survives in ', italic: true },
      { mention: seal.id },
      { text: '.' },
    ],
  };
  return { rank, bound, root, sword, great, rune, profession, seal, keeper, blade };
}

function captures(page: Page, out: string, prefix: string) {
  const shot = (name: string) =>
    page.screenshot({ path: out + '/' + prefix + name + '.png', fullPage: false });
  return { shot, article: () => articleViews(page, shot) };
}

async function replay(call: Client, tool: string, args: object, status: string) {
  const result = await call(tool, args);
  expect(result.status).toBe(status);
  expect(await call(tool, args)).toEqual(result);
  return result.id;
}

export function journey(
  page: Page,
  path: string,
  call: Client,
  out: string,
  domain: 'lore' | 'character' | 'location' = 'lore',
) {
  const operation = 'propose_' + domain;
  const prefix = domain === 'lore' ? '' : domain + '-';
  const version = async () => Number((await call(domain + '_types', {})).version);
  const { shot, article } = captures(page, out, prefix);
  const propose = async (change: object, status = 'automatic', revision?: number) => {
    const input = { requestId: uuid(), version: revision ?? (await version()), change };
    return replay(call, operation, input, status);
  };
  async function decide(id: unknown, choice: 'Approve' | 'Reject', erase = false) {
    await page.goto(path + '/changes');
    const button = page
      .getByRole('article', { name: String(id).slice(0, 8) })
      .getByRole('button', { name: choice, exact: true });
    await expect(button).toBeEnabled();
    await shot(erase ? 'erase-approval' : 'ai-' + choice);
    if (erase)
      page.once('dialog', (dialog) => {
        void dialog.accept();
      });
    await button.click();
    await expect(button).toHaveCount(0, { timeout: 15000 });
    expect((await call('change_status', { id })).status).toBe(
      choice === 'Approve' ? 'approved' : 'rejected',
    );
  }
  const picture = async (options: object) => {
    const args = { requestId: uuid(), version: await version(), ...options };
    await replay(call, operation + '_image', args, 'automatic');
  };
  return {
    version,
    shot,
    propose,
    decide,
    picture,
    call,
    page,
    path,
    article,
  };
}
type Journey = ReturnType<typeof journey>;
type Samples = ReturnType<typeof samples>;

async function populate(j: Journey, s: Samples) {
  const { propose, decide, page, path, call } = j;
  await decide(await propose(type('Discarded draft'), 'pending'), 'Reject');
  expect((await call('lore_types', {})).total).toBe(0);
  await decide(await propose(s.root, 'pending'), 'Approve');
  await page.goto(path + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  for (const change of [s.sword, s.great, s.rune, s.profession, s.seal, s.keeper, s.blade])
    await propose(change);
  await propose(type('Obsolete draft'), 'stale', 1);
  expect((await call('lore_detail', { id: s.great.id })).effectiveFields).toEqual([
    s.rank,
    s.bound,
  ]);
  expect((await call('lore_backlinks', { id: s.seal.id })).items).toMatchObject([
    { id: s.blade.id },
  ]);
  const filters = { [s.rank.id]: 0, [s.bound.id]: false };
  expect(await call('lore_entries', { typeId: s.root.id, filters, q: 'watch' })).toMatchObject({
    total: 1,
    items: [{ id: s.blade.id }],
  });
  console.log(
    'Lore policy, rejection, replay, stale revision, inherited schema, local values and backlink passed.',
  );
}

async function articleViews(page: Page, shot: (name: string) => Promise<Buffer>) {
  const initial = page.viewportSize();
  if (!initial) throw new Error('Article checks need a viewport.');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page
      .locator('#lore-page img')
      .first()
      .evaluate(async (img: HTMLImageElement) => {
        await img.decode();
      });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await shot('article-' + String(width) + '-' + colorScheme);
    }
  }
  await page.setViewportSize(initial);
  await page.emulateMedia({ colorScheme: null });
}

async function browser(j: Journey, s: Samples) {
  const { page, path, call, shot } = j;
  const btn = (name: string) =>
    page.getByRole('button', { name, exact: !name.startsWith('Preview ') });
  await page.goto(path + '/lore');
  await page.getByLabel('Search lore').fill('watch');
  await btn('Filters').click();
  await page.getByLabel('Filter by type').selectOption(s.root.id);
  await page.getByLabel('Add field filter').selectOption(s.rank.id);
  await page.getByLabel('Weapon / Rank').fill('0');
  await page.getByLabel('Add field filter').selectOption(s.bound.id);
  await page.getByLabel('Weapon / Sword / Bound').selectOption('false');
  const preview = btn('Preview ' + s.blade.name);
  await expect(preview).toBeVisible();
  await shot('filters');
  await preview.click();
  const drawer = page.getByRole('dialog', { name: 'Quick preview' });
  await expect(drawer).toContainText('Western vault');
  await expect(drawer).toContainText(s.seal.name);
  await expect
    .poll(() =>
      drawer
        .locator('img')
        .first()
        .evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  await shot('preview');
  await drawer.getByRole('link', { name: 'Edit entry' }).click();
  const name = 'Oath of the Night Watch';
  await page.getByLabel('Entry name').fill(name);
  await btn('Save entry').click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible({ timeout: 15000 });
  expect((await call('lore_detail', { id: s.blade.id })).name).toBe(name);
  await j.article();
  await page.getByRole('link', { name: 'Back to lore' }).click();
  await expect(page.getByLabel('Search lore')).toHaveValue('watch');
  await expect(btn('Preview ' + name)).toBeVisible();
  console.log('UI filters and MCP agree. Preview, picture, editing and return passed.');
}

async function recover(j: Journey, s: Samples) {
  const { propose, decide, call, page, path, shot } = j;
  await propose({ op: 'trash', id: s.blade.id });
  await propose({ op: 'trash', id: s.great.id });
  expect((await call('lore_trash', {})).total).toBe(2);
  expect((await call('lore_backlinks', { id: s.seal.id })).items).toEqual([]);
  await page.goto(path + '/lore#trash');
  await page.reload();
  await expect(page.getByText('Oath of the Night Watch', { exact: true })).toBeVisible();
  await shot('trash');
  const restore = await propose({ op: 'restore', id: s.blade.id, typeId: s.sword.id }, 'pending');
  expect((await call('lore_trash', {})).total).toBe(2);
  await decide(restore, 'Approve');
  expect(await call('lore_detail', { id: s.blade.id })).toMatchObject({
    typeId: s.sword.id,
    values: s.blade.values,
    hasImage: true,
  });
  expect((await call('lore_backlinks', { id: s.seal.id })).items).toHaveLength(1);
  const erase = await propose({ op: 'erase', id: s.blade.id }, 'pending');
  expect((await call('lore_entries', { q: 'Night Watch' })).total).toBe(1);
  await decide(erase, 'Approve', true);
  expect((await call('lore_entries', { q: 'Night Watch' })).total).toBe(0);
  expect((await call('lore_trash', {})).total).toBe(1);
  console.log('Orphan recovery preserved fields, picture and references. Human-only erase passed.');
}

export async function loreJourney(page: Page, path: string, call: Client, out: string) {
  const j = journey(page, path, call, out);
  const s = samples();
  await populate(j, s);
  const id = s.blade.id;
  try {
    await j.picture({ id, base64: readFileSync('public/icon-512.png').toString('base64') });
    await j.picture({ id, crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } });
    await browser(j, s);
    await recover(j, s);
  } finally {
    const result = await call('lore_entries', { q: 'Watch' });
    if (result.total) await j.picture({ id, remove: true });
  }
}
