import { randomUUID as uuid } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { connectMcp } from '../mcp.helpers.ts';
import { journey } from '../lore-journey.helpers.ts';

const type = (name, parentId = null, fields = []) => ({
  op: 'type',
  id: uuid(),
  create: true,
  name,
  parentId,
  fields,
});
const record = (name, typeId) => ({
  op: 'entry',
  id: uuid(),
  create: true,
  name,
  typeId,
  description: [],
  fields: [],
  values: {},
});
const place = (name, typeId, parentId = null) => ({
  ...record(name, typeId),
  profile: { parentId, aliases: [], status: 'Idea' },
});
const reparent = (entry, parentId) => ({
  ...entry,
  create: false,
  profile: { ...entry.profile, parentId },
});

async function insert(call, tool, change) {
  const version = (await call('location_types', {})).version;
  const result = await call(tool, { requestId: uuid(), version, change });
  expect(result.status).toBe('automatic');
}

export async function foreignPlace(call) {
  const island = type('Island');
  const atoll = place('Foreign atoll', island.id);
  await insert(call, 'propose_location', island);
  await insert(call, 'propose_location', atoll);
  return atoll.id;
}

async function setup({ propose, decide, page, call, version, path, shot }, types) {
  await decide(await propose(type('Discarded type'), 'pending'), 'Reject');
  const batchId = uuid();
  const ids = [];
  for (const change of types) {
    const input = { change, requestId: uuid(), batchId, version: await version() };
    const proposal = await call('propose_location', input);
    expect(proposal).toMatchObject({ batchId, status: 'pending' });
    ids.push(proposal.id);
  }
  expect((await call('location_types', {})).total).toBe(0);
  await page.goto(path + '/changes');
  await page.getByRole('checkbox', { name: /Select all/ }).check();
  const group = page.getByRole('group', { name: 'Selected changes' });
  await expect(group).toBeVisible();
  await shot('batch');
  await group.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('No changes waiting for review.')).toBeVisible({ timeout: 15000 });
  const decisions = await Promise.all(ids.map((id) => call('change_status', { id })));
  const statuses = decisions.map((item) => item.status);
  expect([...statuses].sort()).toEqual(['approved', 'stale']);
  expect((await call('location_types', {})).total).toBe(1);
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  await propose(types[statuses.indexOf('stale')]);
  expect((await call('location_types', {})).total).toBe(2);
  console.log(
    'Location rejection, pending batch, partial approval, stale recovery and replay passed.',
  );
}

async function populate(j) {
  const { call, propose, version } = j;
  const climate = { id: uuid(), name: 'Climate', kind: 'text', required: false };
  const elevation = { id: uuid(), name: 'Elevation', kind: 'number', required: true };
  const fortified = { id: uuid(), name: 'Fortified', kind: 'boolean', required: true };
  const terrain = type('Territory', null, [climate]);
  const settlement = type('Settlement', null, [elevation]);
  await setup(j, [terrain, settlement]);
  const town = type('Town', settlement.id);
  await propose(town);
  const book = type('Book');
  const log = record('Harbour register', book.id);
  for (const item of [book, log]) await insert(call, 'propose_lore', item);
  const island = place('Salt Island', terrain.id);
  const bay = place('Moon Bay', terrain.id, island.id);
  const harbour = {
    ...place('Saltmere', town.id),
    profile: { parentId: bay.id, aliases: ['Safe haven'], status: 'Draft' },
    description: [{ text: 'Listed in ', italic: true }, { mention: log.id }],
    fields: [fortified],
    values: { [elevation.id]: 0, [fortified.id]: false },
  };
  const stale = await version();
  for (const change of [island, bay, harbour]) await propose(change);
  await propose(reparent(harbour, null), 'stale', stale);
  expect(await call('location_detail', { id: harbour.id })).toMatchObject({
    profile: harbour.profile,
    description: harbour.description,
    effectiveFields: [elevation, fortified],
    values: harbour.values,
    ancestors: [{ id: island.id }, { id: bay.id }],
    hasImage: false,
  });
  const criteria = {
    q: 'HAVEN',
    filters: harbour.values,
    status: 'Draft',
    typeId: settlement.id,
    ancestorId: island.id,
  };
  expect(await call('locations', criteria)).toMatchObject({
    total: 1,
    items: [{ id: harbour.id }],
  });
  expect((await call('locations', { ...criteria, status: 'Canon' })).total).toBe(0);
  expect(await call('locations', { parentId: null })).toMatchObject({
    total: 1,
    items: [{ id: island.id }],
  });
  expect(await call('locations', { parentId: island.id })).toMatchObject({
    total: 1,
    items: [{ id: bay.id }],
  });
  expect((await call('characters', {})).total).toBe(0);
  expect((await call('lore_entries', { q: harbour.name })).total).toBe(0);
  console.log(
    'Location aliases, status, typed fields, independent inheritance and Lore references passed.',
  );
  return { harbour, island, bay, log };
}

async function containment({ call, propose, version }, { island, bay, harbour }, outside) {
  const prior = await version();
  await call.expectFailure('location_detail', { id: outside });
  for (const parent of [uuid(), outside, island.id, harbour.id]) {
    const change = reparent(island, parent);
    await call.expectFailure('propose_location', { change, version: prior, requestId: uuid() });
  }
  expect(await version()).toBe(prior);
  await propose(reparent(harbour, island.id));
  expect((await call('location_detail', { id: bay.id })).children).toEqual([]);
  expect((await call('location_detail', { id: island.id })).children).toHaveLength(2);
  await propose(reparent(harbour, bay.id));
  expect((await call('location_detail', { id: bay.id })).children).toMatchObject([
    { id: harbour.id },
  ]);
  console.log(
    'Location missing, foreign, self and descendant parents refused. Valid reparenting passed.',
  );
}

async function landscape(j, { harbour, log }, other) {
  const { call, page, picture, path } = j;
  const id = harbour.id;
  let source;
  try {
    await picture({ id, base64: readFileSync('public/saltmere.jpg').toString('base64') });
    const crop = { x: 0.18, y: 0.05, width: 1280 / 1983, height: 720 / 793 };
    await picture({ id, crop });
    expect((await call('location_detail', { id })).hasImage).toBe(true);
    await page.goto(path + '/locations#entry/' + id);
    const article = page.getByRole('article');
    await expect(article.getByRole('heading', { name: harbour.name, exact: true })).toBeVisible();
    await expect(article).toContainText('Safe haven');
    const link = article.getByRole('link', { name: log.name });
    await expect(link).toBeVisible();
    await j.article();
    source = await article
      .locator('img')
      .first()
      .evaluate((element) => element.currentSrc);
    expect(new URL(source).origin).toBe(new URL(page.url()).origin);
    expect((await other.request.get(source)).ok()).toBe(false);
    const thumb = new URL(source);
    thumb.searchParams.delete('source');
    const ratio = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image.naturalWidth / image.naturalHeight;
    }, thumb.href);
    expect(ratio).toBeCloseTo(16 / 9, 2);
    await link.click();
    await expect(page.getByRole('heading', { name: log.name, exact: true })).toBeVisible();
  } finally {
    if ((await call('location_detail', { id })).hasImage) await picture({ id, remove: true });
  }
  expect((await call('location_detail', { id })).hasImage).toBe(false);
  expect((await page.request.get(source)).ok()).toBe(false);
  console.log(
    'Private landscape upload, 16:9 crop, original, account isolation and removal passed.',
  );
}

async function recovery({ call, propose, decide, version }, { bay, harbour, island }) {
  const id = bay.id;
  await propose({ op: 'trash', id });
  expect(await call('location_trash', {})).toMatchObject({ total: 1, items: [{ id }] });
  await call.expectFailure('propose_location', {
    requestId: uuid(),
    version: await version(),
    change: place('Pier', bay.typeId, id),
  });
  const restore = await propose({ op: 'restore', id }, 'pending');
  expect((await call('location_trash', {})).total).toBe(1);
  await decide(restore, 'Approve');
  expect((await call('location_detail', { id: harbour.id })).ancestors).toMatchObject([
    { id: island.id },
    { id },
  ]);
  await decide(await propose({ op: 'erase', id }, 'pending'), 'Reject');
  const erase = await propose({ op: 'erase', id }, 'pending');
  expect((await call('locations', {})).total).toBe(3);
  await decide(erase, 'Approve', true);
  expect((await call('locations', {})).total).toBe(2);
  expect((await call('location_trash', {})).total).toBe(0);
  await call.expectFailure('location_detail', { id });
  await call.expectFailure('propose_location', {
    requestId: uuid(),
    version: await version(),
    change: bay,
  });
  await propose(reparent(harbour, island.id));
  expect((await call('location_detail', { id: harbour.id })).ancestors).toMatchObject([
    { id: island.id },
  ]);
  console.log(
    'Trash, reviewed hierarchy restoration, rejected and confirmed erase, tombstone and orphan recovery passed.',
  );
}

export async function locationJourney(page, other, id, first, foreign, outside) {
  const path = '/workspace/' + id;
  const client = await connectMcp(page, id);
  await client.expectDenied(first);
  await client.expectDenied(foreign);
  await other.goto(path + '/locations');
  await expect(other.locator('main')).not.toContainText('Location fixtures');
  const j = journey(page, path, client, 'lore-evidence', 'location');
  const sample = await populate(j);
  await containment(j, sample, outside);
  await landscape(j, sample, other);
  await recovery(j, sample);
  await page.goto(path + '/connections');
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByText('No clients have access.')).toBeVisible();
  await client.expectDenied();
  console.log('Location MCP cross-universe and cross-account isolation and revocation passed.');
}
