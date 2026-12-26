import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import type { connectMcp } from './mcp.helpers';

type Call = Awaited<ReturnType<typeof connectMcp>>;

async function linkedRecords(call: Call) {
  const typeId = randomUUID();
  const id = randomUUID();
  for (const domain of ['lore', 'character', 'location'] as const) {
    const profile = {
      status: 'Idea',
      aliases: [],
      ...(domain === 'location' ? { parentId: null } : {}),
    };
    const name = { lore: 'Beacon', character: 'Keeper', location: 'Tower' }[domain];
    const type = { op: 'type', create: true, id: typeId, parentId: null, name: 'Kind', fields: [] };
    const record = {
      op: 'entry',
      id,
      create: true,
      typeId,
      name,
      fields: [],
      values: {},
      ...(domain === 'lore' ? { description: [] } : { profile, description: [{ mention: id }] }),
    };
    for (const change of [type, record]) {
      const { version } = await call('lore_entries', {});
      const args = { requestId: randomUUID(), version, change };
      const response = await call('propose_' + domain, args);
      expect(response.status).toBe('automatic');
      expect(await call('propose_' + domain, args)).toEqual(response);
    }
  }
  return id;
}

export async function referenceJourney(page: Page, path: string, call: Call) {
  await page.goto(path + '/changes');
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await policy.press('Space');
  await expect(policy).toBeChecked();
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(true);
  const id = await linkedRecords(call);
  const refs = await call('lore_backlinks', { id });
  expect(refs.items).toMatchObject([
    { domain: 'character', id, name: 'Keeper' },
    { domain: 'location', id, name: 'Tower' },
  ]);
  await page.goto(path + '/lore#entry/' + id);
  await expect(page.getByRole('link', { name: /Character .*Keeper/ })).toHaveAttribute(
    'href',
    path + '/characters#entry/' + id,
  );
  await expect(page.getByRole('link', { name: /Location .*Tower/ })).toHaveAttribute(
    'href',
    path + '/locations#entry/' + id,
  );
  await page.getByRole('button', { name: 'Entry actions', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Delete permanently', exact: true }).click();
  const warning = page.getByText(/^Links will be unavailable in/);
  await expect(warning).toContainText('Keeper');
  await expect(warning).toContainText('Tower');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  const change = { op: 'erase', id };
  const proposed = await call('propose_lore', {
    requestId: randomUUID(),
    version: refs.version,
    change,
  });
  expect(proposed.status).toBe('pending');
  await page.goto(path + '/changes');
  const affected = page.getByText('Related records (2)', { exact: true }).locator('..');
  await expect(affected).toContainText('Keeper');
  await expect(affected).toContainText('Tower');
}
