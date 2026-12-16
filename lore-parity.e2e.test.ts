import { test, expect } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';
import { loreJourney } from './lore-journey.helpers';

test('a connected writer and the workspace share Lore and recovery decisions', async ({
  page,
}, info) => {
  test.setTimeout(150000);
  await register(page, 'River');
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Weapons of Order');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page.getByRole('heading', { name: 'Weapons of Order' })).toBeVisible();
  const path = new URL(page.url()).pathname;
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  await loreJourney(page, path, call, info.outputPath('lore'));
});
