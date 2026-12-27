import { randomUUID as uuid } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium, expect } from '@playwright/test';
import { connectMcp, toggleApproval } from '../mcp.helpers.ts';
import { journey } from '../lore-journey.helpers.ts';
import { type, record, insert, setup } from './dev-location.mjs';

const entry = (name, typeId) => ({
  ...record(name, typeId),
  profile: { aliases: [], status: 'Canon' },
});
const link = (page, name) => page.getByRole('link', { name, exact: true });
const detail = (call, id) => call('faction_detail', { id });
async function revoke(page, id, call) {
  await page.goto('/workspace/' + id + '/connections');
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByText('No clients have access.')).toBeVisible();
  await call.expectDenied();
}

async function foreignOwner(page, id, court, realm) {
  const call = await connectMcp(page, id);
  await page.goto('/workspace/' + id + '/changes');
  await toggleApproval(page, call, true);
  const visitor = entry('Foreign envoy', court.id);
  for (const item of [court, realm]) await insert(call, 'propose_faction', item);
  for (const item of [court, visitor]) await insert(call, 'propose_character', item);
  await revoke(page, id, call);
  return visitor.id;
}

async function populate(j, court, realm) {
  const { call, propose } = j;
  const field = { id: uuid(), kind: 'text', name: 'Duty', required: false };
  const body = type('Service', null, [field]);
  await setup(j, [court, body], 'faction');
  const wing = type('Division', body.id);
  for (const item of [wing, realm]) await propose(item);
  const pilot = { ...entry('Pilot', court.id), id: realm.id };
  const scout = entry('Scout', court.id);
  for (const item of [court, pilot, scout]) await insert(call, 'propose_character', item);
  for (const item of [
    court,
    { ...realm, name: 'Harbour', profile: { ...realm.profile, parentId: null } },
  ])
    await insert(call, 'propose_location', item);
  const log = record('Charter', court.id);
  for (const item of [court, log]) await insert(call, 'propose_lore', item);
  const guard = {
    ...entry('Guard', wing.id),
    description: [{ mention: log.id }],
    values: { [field.id]: 'Patrol' },
    profile: {
      parentId: realm.id,
      aliases: ['Watch'],
      status: 'Canon',
      founded: '-15',
      dissolved: '50',
      links: [
        {
          kind: 'member',
          target: pilot.id,
          assignments: [
            { rank: 'Junior', start: '1', end: '3' },
            { role: 'Guide', leader: true, start: '5' },
          ],
        },
        { kind: 'member', target: scout.id, assignments: [{ leader: true, start: '5' }] },
        ...['allegiance', 'capital', 'headquarters', 'territory', 'alliance', 'tribute'].map(
          (kind) => ({ kind, target: realm.id }),
        ),
      ],
    },
  };
  const revision = await j.version();
  await propose(guard);
  await propose(type('Stale'), 'stale', revision);
  expect(await detail(call, guard.id)).toMatchObject({
    profile: guard.profile,
    values: guard.values,
    effectiveFields: [field],
    leaders: [{ id: pilot.id }, { id: scout.id }],
  });
  expect(await call('factions', { q: 'watch', typeId: body.id })).toMatchObject({
    total: 1,
    items: [{ id: guard.id }],
  });
  const first = await call('factions', { limit: 1 });
  const next = await call('factions', { offset: 1, limit: 1 });
  expect(first.total).toBe(2);
  expect(first.items[0].id).not.toBe(next.items[0].id);
  expect(JSON.stringify([first, next])).not.toContain('assignments');
  return guard;
}

async function refuse(j, entry, profile) {
  const version = await j.version();
  await j.call.expectFailure('propose_faction', {
    requestId: uuid(),
    version,
    change: { ...entry, create: false, profile: { ...entry.profile, ...profile } },
  });
  expect(await j.version()).toBe(version);
}
async function recovery(j, realm, guard, visitor) {
  const { propose, call, decide } = j;
  const id = realm.id;
  await refuse(j, realm, { links: [{ kind: 'member', target: visitor }] });
  await refuse(j, realm, { links: [{ kind: 'alliance', target: guard.id }] });
  expect((await detail(call, id)).relationships).toMatchObject([
    { label: 'Allied with' },
    { label: 'Receives tribute from' },
  ]);
  await propose({ op: 'trash', id });
  expect((await detail(call, guard.id)).relationships.filter((r) => r.unavailable)).toHaveLength(2);
  await decide(await propose({ op: 'restore', id }, 'pending'), 'Approve');
  await propose({ op: 'trash', id: guard.id });
  await refuse(j, realm, { parentId: guard.id });
  await decide(await propose({ op: 'restore', id: guard.id }, 'pending'), 'Approve');
  expect((await detail(call, guard.id)).relationships.every((r) => !r.unavailable)).toBe(true);
  console.log(
    'Faction foreign targets, duplicate diplomacy, Trash, hierarchy and reviewed recovery passed.',
  );
}

async function standalone({ page, path }) {
  const url = new URL(page.url());
  const app = await chromium.launchPersistentContext('', {
    channel: process.platform === 'win32' ? 'msedge' : 'chromium',
    args: ['--app=' + url.origin + '/'],
    viewport: { width: 390, height: 844 },
  });
  try {
    await app.addCookies(await page.context().cookies(url.href));
    const [view] = app.pages();
    await view.waitForURL(url.origin + '/');
    await view.goto(url.href);
    await expect(view.getByRole('article')).toContainText('Guide');
    expect(await view.evaluate(() => matchMedia('(display-mode: standalone)').matches)).toBe(true);
    await view.screenshot({ path: 'lore-evidence/faction-standalone.png' });
    await link(view, 'Harbour').first().click();
    await expect(view).toHaveURL(new RegExp(path + '/locations#entry/'));
  } finally {
    await app.close();
  }
}

async function views(j, guard, other) {
  const { page, path } = j;
  await page.goto(path + '/factions#entry/' + guard.id);
  const article = page.getByRole('article');
  await expect(article).toContainText('Guide');
  await expect(article).toContainText('Patrol');
  await expect(link(page, 'Charter')).toBeVisible();
  const image = article.locator('img').first();
  const url = await image.evaluate(async (el) => {
    await el.decode();
    return el.currentSrc;
  });
  expect(new URL(url).origin).toBe(new URL(page.url()).origin);
  expect((await page.request.get(url)).status()).toBe(200);
  expect((await other.request.get(url)).ok()).toBe(false);
  await standalone(j);
  await j.article();
  await link(page, 'Edit faction').press('Enter');
  const name = page.getByLabel('Faction name');
  await name.fill('Unfinished');
  page.once('dialog', (dialog) => dialog.dismiss());
  await link(page, 'Cancel').press('Enter');
  await expect(name).toHaveValue('Unfinished');
  page.once('dialog', (dialog) => dialog.accept());
  await link(page, 'Cancel').press('Enter');
  await link(page, 'Pilot').first().click();
  await expect(page.getByRole('article')).toContainText('Junior');
  await link(page, 'Guard').first().click();
  await link(page, 'Harbour').first().click();
  await expect(page.getByRole('article')).toContainText('Capital of');
  return url;
}

async function disposal(j, guard, realm, other) {
  const { decide, propose, call, picture, page } = j;
  const id = guard.id;
  let url;
  try {
    await picture({ id, base64: readFileSync('public/icon-512.png').toString('base64') });
    url = await views(j, guard, other);
    await decide(await propose({ op: 'erase', id }, 'pending'), 'Reject');
    const erase = await propose({ op: 'erase', id }, 'pending');
    await page.goto(j.path + '/changes');
    await expect(page.getByRole('article', { name: erase.slice(0, 8) })).toContainText('Pilot');
    await decide(erase, 'Approve', true);
  } finally {
    if ((await call('factions', { q: 'Guard' })).total && (await detail(call, id)).hasImage)
      await picture({ id, remove: true });
  }
  await call.expectFailure('faction_detail', { id });
  await call.expectFailure('propose_faction', {
    requestId: uuid(),
    version: await j.version(),
    change: guard,
  });
  for (const domain of ['character', 'location', 'faction']) {
    expect((await call(domain + '_detail', { id: realm.id })).relationships).toEqual([]);
  }
  expect((await call('lore_entries', {})).total).toBe(1);
  expect((await page.request.get(url)).ok()).toBe(false);
  console.log(
    'Faction standalone emulation, narrow and desktop profiles, draft, private media and endpoint retirement passed.',
  );
}

export async function factionJourney(page, other, id, foreign) {
  const court = type('Court');
  const realm = entry('Realm', court.id);
  const visitor = await foreignOwner(other, foreign, court, realm);
  const client = await connectMcp(page, id);
  await client.expectDenied(foreign);
  const path = '/workspace/' + id;
  await other.goto(path + '/factions');
  await expect(other.locator('main')).not.toContainText('Faction fixtures');
  const j = journey(page, path, client, 'lore-evidence', 'faction');
  const guard = await populate(j, court, realm);
  await recovery(j, realm, guard, visitor);
  await disposal(j, guard, realm, other);
  await revoke(page, id, client);
  console.log('Faction cross-owner isolation and revocation passed.');
}
