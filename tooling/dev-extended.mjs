import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { bulkJourney } from '../bulk-journey.helpers.ts';
import { connectMcp } from '../mcp.helpers.ts';

// Opt-in so a routine deploy does not create 101 proposals and drive every selection.
export async function extendedChecks(page, id) {
  const initial = page.viewportSize();
  const path = '/workspace/' + id;
  const call = await connectMcp(page, id);
  await page.goto(path + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  await bulkJourney(page, path, call);
  const { total } = await call('lore_entries', {});
  expect(total).toBe(100);
  expect((await call('lore_trash', {})).total).toBe(1);
  console.log('Selection, Trash and restoration passed at 100 and 101 records.');

  // Request the actual HTML with the signed-in fixture. Only the target labels should travel.
  for (const collection of ['characters', 'locations']) {
    const response = await page.request.get(path + '/' + collection);
    expect(response.status()).toBe(200);
    const html = await response.text();
    const [sample] = (await call('lore_entries', { limit: 1 })).items;
    expect(html.includes(sample.name)).toBe(true);
    expect(html.includes('private-bulk-marker-')).toBe(false);
    console.log(collection + ' kept labels and excluded unrelated descriptions.');
  }
  await page.setViewportSize(initial);
  await historyPages(page, path);
  await retiredPicture(page, path, call);
  await page.goto(path + '/connections');
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByText('No clients have access.')).toBeVisible();
  await call.expectDenied();
}

async function historyPages(page, path) {
  await page.goto(path + '/changes');
  const older = page.getByRole('link', { name: /Older/ });
  const newer = page.getByRole('link', { name: /Newer/ });
  const rows = page.getByRole('region', { name: 'History' }).getByRole('article');
  await expect(rows).toHaveCount(20);
  const first = rows.first().locator('summary').first();
  const initial = await first.innerText();
  await older.click();
  await expect(newer).toBeVisible();
  await expect(rows).toHaveCount(20);
  await expect(first).not.toHaveText(initial, { useInnerText: true });
  await newer.click();
  await expect(first).toHaveText(initial, { useInnerText: true });
  console.log('Older and newer AI change history pages verified on dev.');
}

async function retiredPicture(page, path, call) {
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await expect(policy).toBeChecked();
  await policy.press('Space');
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(false);
  const { items, version } = await call('lore_entries', { limit: 1 });
  const [{ id }] = items;
  const pending = await call('propose_lore_image', {
    id,
    version,
    requestId: randomUUID(),
    base64: readFileSync('public/icon-512.png').toString('base64'),
  });
  expect(pending.status).toBe('pending');
  await page.goto(path + '/changes');
  const preview = page.getByRole('img', { name: 'Entry picture' });
  await expect(preview).toBeVisible();
  const url = new URL(await preview.getAttribute('src'), page.url());
  const status = async () => (await page.request.get(url.href)).status();
  expect(await status()).toBe(200);
  url.searchParams.set('domain', 'location');
  expect(await status()).toBe(404);
  url.searchParams.set('domain', 'lore');
  await page.goto(path + '/lore#entry/' + id);
  for (const name of ['Entry actions', 'Delete permanently', 'Confirm permanent deletion']) {
    await page.getByRole('button', { name, exact: true }).click();
  }
  await expect
    .poll(async () => (await call('change_status', { id: pending.id })).status, { timeout: 20000 })
    .toBe('stale');
  expect(await status()).toBe(404);
  url.searchParams.set('source', '1');
  expect(await status()).toBe(404);
  console.log('Pending artwork was scoped to Lore and both preview and original retired on erase.');
}
