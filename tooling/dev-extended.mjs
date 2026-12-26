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
  const initial = await first.textContent();
  await older.click();
  await expect(newer).toBeVisible();
  await expect(rows).toHaveCount(20);
  await expect(first).not.toHaveText(initial);
  await newer.click();
  await expect(first).toHaveText(initial);
  console.log('Older and newer AI change history pages verified on dev.');
}
