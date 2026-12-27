import { extendedChecks } from './dev-extended.mjs';
import { chromium, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { characterJourney } from '../character-journey.helpers.ts';
import { loreJourney, journey as collectionJourney } from '../lore-journey.helpers.ts';
import { factionJourney } from './dev-faction.mjs';
import { locationJourney, foreignPlace } from './dev-location.mjs';
import { connectMcp } from '../mcp.helpers.ts';
import { referenceJourney } from '../reference-journey.helpers.ts';
import { checkEditors } from './dev-editors.mjs';

const baseURL = 'https://lorevolve-dev.luisfrpires18.workers.dev';
const accounts = JSON.parse(
  readFileSync(join(process.env.RUNNER_TEMP, 'lorevolve-journey.json'), 'utf8'),
);
const browser = await chromium.launch();

async function signIn(account, width) {
  const page = await browser.newPage({
    baseURL,
    viewport: { width, height: 900 },
    hasTouch: width < 500,
  });
  page.setDefaultTimeout(20000);
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
  await page.getByRole('textbox', { name: 'Email' }).fill(account.email);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await expect(page.locator('[name="cf-turnstile-response"]')).toHaveValue(/.+/, {
    timeout: 30000,
  });
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'My Universes' })).toBeVisible({ timeout: 20000 });
  return page;
}

async function create(page, name, additional = false) {
  await page.goto('/workspace');
  if (additional) {
    await page.getByRole('button', { name: 'New universe', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'New universe' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Universe name' })).toBeFocused();
  }
  await page.getByLabel('Universe name').fill(name);
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  return new URL(page.url()).pathname.split('/').pop();
}

async function denied(page, link, token) {
  const response = await page.request.post(link, {
    headers: { Authorization: 'Bearer ' + token },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
  expect(response.status()).toBe(401);
}

async function review(page, other, path, call) {
  const current = () => call('current_universe', {});
  const first = await current();
  const batchId = randomUUID();
  for (const name of ['New atlas', 'Other atlas']) {
    const proposal = await call('propose_change', {
      batchId,
      requestId: randomUUID(),
      version: first.version,
      patch: { name },
    });
    expect(proposal.status).toBe('pending');
  }
  expect((await current()).name).toBe(first.name);
  await page.goto(path + '/changes');
  await page.getByRole('checkbox', { name: /Select all/ }).check();
  await page
    .getByRole('group', { name: 'Selected changes' })
    .getByRole('button', { name: 'Approve' })
    .click();
  await expect(page.getByRole('article').filter({ hasText: 'stale' })).toHaveCount(1);
  const updated = await current();
  expect(updated.name).toMatch(/^(New|Other) atlas$/);
  await cover(page, other, path, call, true);
  await page.goto(path + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  const result = await call('propose_change', {
    requestId: randomUUID(),
    version: (await current()).version,
    patch: { accent: '#146f80' },
  });
  expect(result.status).toBe('automatic');
  expect((await current()).accent).toBe('#146f80');
  console.log('Pending edits, batch conflict, old link after rename and automatic accent passed.');
}

async function cover(page, other, path, call, manual = false) {
  const current = () => call('current_universe', {});
  const input = {
    kind: 'cover',
    version: (await current()).version,
    requestId: randomUUID(),
    crop: { x: 0, y: 0.21875, width: 1, height: 0.5625 },
    base64: readFileSync('public/icon-512.png').toString('base64'),
  };
  const result = await call('propose_image', input);
  try {
    expect(result.status).toBe(manual ? 'pending' : 'automatic');
    expect(await call('propose_image', input)).toEqual(result);
    const version = (await current()).version;
    await call.expectFailure('propose_image', {
      ...input,
      kind: 'icon',
      crop: { x: 0, y: 0, width: 1, height: 1 },
    });
    expect((await current()).version).toBe(version);
    expect(await call('propose_image', input)).toEqual(result);
    if (manual) {
      await page.goto(path + '/changes');
      const draft = page
        .getByRole('article')
        .filter({ has: page.getByRole('button', { name: 'Approve' }) });
      await draft.getByRole('button', { name: 'Approve' }).click();
      await expect(page.getByText('No changes waiting for review.')).toBeVisible();
    }
    await page.goto(path);
    // The workspace rail also contains public branding and a private thumbnail.
    const img = page.locator('#universe-content .universe-title img[src*="/api/universe/"]');
    await expect(img).toHaveCount(1);
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    const url = new URL(await img.getAttribute('src'), baseURL);
    expect(url.origin).toBe(baseURL);
    expect(url.pathname.startsWith('/api/universe/' + path.split('/').pop() + '/')).toBe(true);
    expect((await other.request.get(url.href)).ok()).toBe(false);
    console.log(
      'Private cover replay, mismatched icon rejection, display and foreign-account denial passed.',
    );
  } finally {
    const response = await page.request.post(
      '/api/universe/' + path.split('/').pop() + '?kind=cover&action=remove',
      {
        headers: { origin: baseURL, 'if-match': String((await current()).version) },
      },
    );
    expect(response.status()).toBe(204);
  }
}

async function appearance(page, path, second, call) {
  const style = page.locator('#universe-accent');
  await page.goto(path);
  const custom = await style.textContent();
  expect(custom).toContain('--primary:');
  await page.reload();
  await expect.poll(() => style.textContent()).toBe(custom);
  await page.goto('/workspace/' + second + '/changes');
  await expect.poll(() => style.textContent()).not.toBe(custom);
  await expect(page.getByRole('checkbox', { name: /Automatically approve/ })).not.toBeChecked();
  const version = (await call('current_universe', {})).version;
  const cleared = await call('propose_change', {
    requestId: randomUUID(),
    version,
    patch: { accent: null },
  });
  expect(cleared.status).toBe('automatic');
  await page.goto(path);
  await expect.poll(() => style.textContent()).not.toBe(custom);
  await page.goto('/workspace');
  await expect(style).toHaveCount(0);
  console.log('Accent reload, switch, policy isolation, clear and list fallback passed.');
}

async function verifyCollection(page, other, first, foreign, domain) {
  const name = domain === 'lore' ? 'Weapons of Order' : 'Character fixtures';
  const id = await create(page, name, true);
  const path = '/workspace/' + id;
  const client = await connectMcp(page, id);
  await client.expectDenied(first);
  await client.expectDenied(foreign);
  await other.goto(path + '/' + domain);
  await expect(other.locator('main')).not.toContainText(name);
  if (domain === 'lore') await loreJourney(page, path, client, 'lore-evidence');
  else
    await characterJourney(
      collectionJourney(page, path, client, 'lore-evidence', 'character'),
      other,
    );
  await page.goto(path + '/connections');
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByText('No clients have access.')).toBeVisible();
  await client.expectDenied();
  console.log(domain + ' grant and private workspace isolation passed.');
}

async function journey() {
  const a = await signIn(accounts[0], 1440);
  const b = await signIn(accounts[1], 390);
  console.log('Desktop and mobile sign-in passed.');
  const id = await create(a, 'Smoke atlas');
  const second = await create(a, 'Second atlas', true);
  const foreign = await create(b, 'Mobile atlas');
  const path = '/workspace/' + id;
  await a.getByRole('link', { name: 'Switch universe' }).click();
  await a.getByRole('link', { name: /Smoke atlas/ }).click();
  await expect(a).toHaveURL(baseURL + path);
  await b.goto(path);
  await expect(b.locator('main')).not.toContainText('Smoke atlas');
  const call = await connectMcp(a, id);
  const link = await a.getByLabel('URL', { exact: true }).inputValue();
  expect((await call('current_universe', {})).id).toBe(id);
  await denied(a, link, 'invalid');
  await call.expectDenied(second);
  await call.expectDenied(foreign);
  console.log('Discovery and isolation with a valid token passed.');
  await review(a, b, path, call);
  await cover(a, b, path, call);
  await appearance(a, path, second, call);
  await verifyCollection(a, b, id, foreign, 'characters');
  await verifyCollection(a, b, id, foreign, 'lore');
  const places = await create(a, 'Location fixtures', true);
  await locationJourney(a, b, places, id, foreign, await foreignPlace(call));
  await factionJourney(a, b, await create(a, 'Faction fixtures', true), foreign);
  const references = await create(a, 'Reference fixtures', true);
  const referencePath = '/workspace/' + references;
  const referenceClient = await connectMcp(a, references);
  await referenceClient.expectDenied(foreign);
  await referenceJourney(a, referencePath, referenceClient);
  await checkEditors(a, referencePath, referenceClient);
  await a.goto(referencePath + '/connections');
  await a.getByRole('button', { name: 'Revoke access' }).click();
  await expect(a.getByText('No clients have access.')).toBeVisible();
  await referenceClient.expectDenied();
  if (process.env.EXTENDED_CHECKS === 'true') {
    await extendedChecks(a, await create(a, 'Bulk fixtures', true));
  }
  await a.goto(path + '/connections');
  await a.getByRole('button', { name: 'Revoke access' }).click();
  await expect(a.getByText('No clients have access.')).toBeVisible();
  await call.expectDenied(id);
  await a.getByRole('button', { name: /Account menu/ }).click();
  await a.getByRole('button', { name: 'Sign out' }).click();
  await expect(a).toHaveURL(baseURL + '/');
  await a.goto(path);
  await expect(a).toHaveURL(/sign-in/);
  console.log('Revocation and signed-out deep-link redirect passed.');
}

try {
  await journey();
} finally {
  await browser.close();
}
