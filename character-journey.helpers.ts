import { randomUUID as uuid } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import type { journey } from './lore-journey.helpers';

type Journey = ReturnType<typeof journey>;

async function reference({ call, version }: Journey) {
  const typeId = uuid();
  const id = uuid();
  const name = 'Book of footsteps';
  const create = async (change: object) => {
    const result = await call('propose_lore', {
      requestId: uuid(),
      version: await version(),
      change,
    });
    expect(result.status).toBe('automatic');
  };
  await create({ op: 'type', id: typeId, create: true, parentId: null, name: 'Book', fields: [] });
  await create({
    op: 'entry',
    id,
    typeId,
    create: true,
    name,
    fields: [],
    values: {},
    description: [],
  });
  return { id, name };
}

async function setup({ propose, decide, call, page }: Journey) {
  const field = { id: uuid(), name: 'Guild', kind: 'text', required: true };
  const id = uuid();
  const type = { op: 'type', id, create: true, name: 'Scribe', fields: [field], parentId: null };
  const request = await propose(type, 'pending');
  expect((await call('character_types', {})).total).toBe(0);
  await decide(request, 'Approve');
  expect(await call('character_detail', { id })).toMatchObject({
    name: type.name,
    fields: [field],
  });
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  return { typeId: id, field };
}

async function write(j: Journey) {
  const { propose, call, version } = j;
  const { typeId, field } = await setup(j);
  const target = await reference(j);
  const id = uuid();
  const name = 'Isla Reed';
  const values = { [field.id]: 'Starlight' };
  const description = [{ text: 'Restored the ' }, { mention: target.id }];
  const edit = { op: 'entry', id, name, typeId, fields: [], values, description };
  const aliases = ['Inkkeeper'];
  const draft = { ...edit, create: true, profile: { aliases, status: 'Idea', age: 31 } };
  const old = await version();
  await propose(draft);
  expect((await call('character_detail', { id })).profile).toEqual(draft.profile);
  const profile = { aliases, status: 'Canon', birth: '-31', death: '26' };
  await propose({ ...edit, profile });
  await propose({ ...edit, profile: draft.profile }, 'stale', old);
  expect(await call('character_detail', { id })).toMatchObject({
    profile,
    effectiveFields: [field],
    values,
    description,
    hasImage: false,
  });
  const filters = { q: 'inkkeep', typeId, filters: values };
  expect(await call('characters', { ...filters, status: 'Canon' })).toMatchObject({
    total: 1,
    items: [{ id, name }],
  });
  expect((await call('characters', { ...filters, status: 'Idea' })).total).toBe(0);
  expect((await call('lore_entries', { q: name })).total).toBe(0);
  expect((await call('characters', { q: target.name })).total).toBe(0);
  return { id, name, target, profile };
}

type Sample = Awaited<ReturnType<typeof write>>;

async function portrait(j: Journey, sample: Sample, other: Page) {
  const { picture, page, call, path } = j;
  const { id, name, target } = sample;
  let source: string;
  try {
    await picture({ id, base64: readFileSync('public/icon-512.png').toString('base64') });
    await picture({ id, crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 } });
    expect((await call('character_detail', { id })).hasImage).toBe(true);
    await page.goto(path + '/characters#entry/' + id);
    const article = page.getByRole('article');
    await expect(article.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(article).toContainText('Starlight');
    await expect(article).toContainText('Inkkeeper');
    const link = article.getByRole('link', { name: target.name });
    await expect(link).toBeVisible();
    await j.article();
    source = await article
      .locator('img')
      .first()
      .evaluate((el: HTMLImageElement) => el.currentSrc);
    expect(new URL(source).origin).toBe(new URL(page.url()).origin);
    expect((await other.request.get(source)).ok()).toBe(false);
    await link.click();
    await expect(page.getByRole('heading', { name: target.name, exact: true })).toBeVisible();
  } finally {
    await picture({ id, remove: true });
  }
  expect((await call('character_detail', { id })).hasImage).toBe(false);
  expect((await page.request.get(source)).ok()).toBe(false);
}

export async function characterJourney(j: Journey, other: Page) {
  const { propose, decide, call } = j;
  const sample = await write(j);
  await portrait(j, sample, other);
  const { id, profile } = sample;
  await propose({ op: 'trash', id });
  expect((await call('characters', {})).total).toBe(0);
  const restore = await propose({ op: 'restore', id }, 'pending');
  expect(await call('character_trash', {})).toMatchObject({ total: 1, items: [{ id }] });
  await decide(restore, 'Approve');
  expect((await call('character_trash', {})).total).toBe(0);
  const erase = await propose({ op: 'erase', id }, 'pending');
  expect((await call('character_detail', { id })).profile).toEqual(profile);
  await decide(erase, 'Reject');
  expect((await call('character_detail', { id })).profile).toEqual(profile);
  console.log(
    'Character reviews, replay, stale version, filters, profile, reference, private portrait, restore and rejected erase passed.',
  );
}
