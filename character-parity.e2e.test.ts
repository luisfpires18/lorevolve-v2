import { test, expect } from '@playwright/test';
import { register } from './e2e.helpers';
import { connectMcp } from './mcp.helpers';
import { journey } from './lore-journey.helpers';
import { characterJourney } from './character-journey.helpers';

test('Characters share workspace and MCP revisions, portraits and review decisions', async ({
  page,
  browser,
}, info) => {
  test.setTimeout(150000);
  await register(page, 'Writer');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workspace');
  await page.getByLabel('Universe name').fill('Character fixtures');
  await page.getByRole('button', { name: 'Create universe' }).click();
  await expect(page.getByRole('heading', { name: 'Character fixtures' })).toBeVisible();
  const path = new URL(page.url()).pathname;
  const call = await connectMcp(page, path.split('/').pop() ?? '');
  const other = await browser.newPage();
  try {
    await register(other, 'Reader');
    await characterJourney(
      journey(page, path, call, info.outputPath('characters'), 'character'),
      other,
    );
  } finally {
    await other.close();
  }
});
