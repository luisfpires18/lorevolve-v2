import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import type { connectMcp } from './mcp.helpers';

type Client = Awaited<ReturnType<typeof connectMcp>>;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const checkboxes = (page: Page) => page.getByRole('checkbox', { name: /^Select Record / });
const warning = (page: Page) => page.getByText('101 selected. Select up to 100 records at a time.');

async function seed(call: Client) {
  const { version, total } = await call('lore_entries', {});
  expect(total).toBe(0);
  const typeId = randomUUID();
  async function send(change: object, offset: number) {
    const result = await call('propose_lore', {
      requestId: randomUUID(),
      version: Number(version) + offset,
      change,
    });
    expect(result.status).toBe('automatic');
  }
  await send({ op: 'type', create: true, id: typeId, name: 'Log', parentId: null, fields: [] }, 0);
  for (let i = 1; i <= 101; i++) {
    await send(
      {
        op: 'entry',
        create: true,
        typeId,
        name: 'Record ' + String(i).padStart(3, '0'),
        id: randomUUID(),
        description: [{ text: 'private-bulk-marker-' + 'x'.repeat(1024) }],
        values: {},
        fields: [],
      },
      i,
    );
  }
  expect((await call('lore_entries', {})).total).toBe(101);
}

async function selectRows(page: Page, count: number) {
  const rows = checkboxes(page);
  await expect(rows).toHaveCount(count);
  for (const row of await rows.all()) await row.press('Space');
  await expect(page.getByRole('checkbox', { name: /^Select Record /, checked: true })).toHaveCount(
    count,
  );
}

async function checkPageFocus(page: Page) {
  // Move focus again in the same frame as the page change, before a deferred focus can steal it.
  await button(page, 'Next').evaluate(async (next) => {
    (next as HTMLButtonElement).click();
    await Promise.resolve();
    const rows = document.querySelectorAll<HTMLInputElement>('#lore-page li input[type=checkbox]');
    if (rows.length !== 5) throw new Error('Second page did not render');
    rows[1]?.focus();
    await new Promise<number>((resolve) => {
      requestAnimationFrame(resolve);
    });
  });
  await expect(checkboxes(page).nth(1)).toBeFocused();
  await button(page, 'Previous').press('Enter');
  await expect(checkboxes(page).first()).toBeFocused();
}

async function retry(page: Page, widths: number[]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 820 });
    await expect(warning(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if (process.env.BULK_EVIDENCE)
      await page.screenshot({
        path: process.env.BULK_EVIDENCE + '/bulk-' + String(width) + '.png',
      });
  }
  await checkboxes(page).last().press('Space');
  await expect(warning(page)).toHaveCount(0);
}

async function move(page: Page) {
  await button(page, 'Move to Trash').click();
  await button(page, 'Confirm move').press('Enter');
}

export async function bulkJourney(page: Page, path: string, call: Client) {
  await seed(call);
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.goto(path + '/lore');
  await page.getByLabel('Items per page').selectOption('96');
  await button(page, 'Select entries').click();
  await selectRows(page, 96);
  await checkPageFocus(page);
  await button(page, 'Next').press('Enter');
  await expect(checkboxes(page).first()).toBeFocused();
  await selectRows(page, 5);
  await expect(button(page, 'Move to Trash')).toHaveCount(0);
  await expect(button(page, 'Delete permanently')).toHaveCount(0);
  await retry(page, [1440, 768]);
  await move(page);
  await selectRows(page, 1);
  await move(page);
  await expect(checkboxes(page)).toHaveCount(0);
  expect((await call('lore_trash', { limit: 1 })).total).toBe(101);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(path + '/lore#trash');
  await selectRows(page, 101);
  await expect(button(page, 'Restore selected')).toHaveCount(0);
  await retry(page, [390, 320]);
  await button(page, 'Restore selected').press('Enter');
  await expect(checkboxes(page)).toHaveCount(1);
  expect((await call('lore_trash', { limit: 1 })).total).toBe(1);
  expect((await call('lore_entries', {})).total).toBe(100);
}
