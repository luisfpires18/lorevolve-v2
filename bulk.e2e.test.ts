import { test } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp, toggleApproval } from './mcp.helpers';
import { bulkJourney } from './bulk-journey.helpers';

test('bulk removal and restore allow 100 records and block 101 until corrected', async ({
  page,
}) => {
  test.setTimeout(180000);
  await register(page, 'Mira');
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Voyage logs');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await page.waitForURL(/\/workspace\/[^/]+$/);
  const path = new URL(page.url()).pathname;
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  await page.goto(path + '/changes');
  await toggleApproval(page, call, true);
  await bulkJourney(page, path, call);
});
