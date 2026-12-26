import { expect, type Page } from '@playwright/test';

const advertised = [
  'current_universe',
  'propose_change',
  'change_status',
  'propose_image',
  'lore_types',
  'lore_entries',
  'lore_detail',
  'lore_backlinks',
  'lore_trash',
  'propose_lore',
  'propose_lore_image',
  'character_types',
  'characters',
  'character_detail',
  'character_trash',
  'propose_character',
  'propose_character_image',
  'location_types',
  'locations',
  'location_detail',
  'location_trash',
  'propose_location',
  'propose_location_image',
  'faction_types',
  'factions',
  'faction_detail',
  'faction_trash',
  'propose_faction',
  'propose_faction_image',
];

function checkAdvertised(tools: { name: string }[]) {
  expect(tools.map((tool) => tool.name)).toEqual(advertised);
  for (const name of ['propose_change', 'propose_image']) {
    expect(tools.find((tool) => tool.name === name)).toMatchObject({
      inputSchema: { properties: { version: { exclusiveMinimum: 0 } } },
    });
  }
}

export async function connectMcp(page: Page, id: string) {
  await page.goto('/workspace/' + id + '/connections');
  await page.getByLabel('Client name', { exact: true }).fill('Integration client');
  await page.getByRole('button', { name: 'Allow access and create token' }).click();
  const token = await page.getByLabel('token', { exact: true }).inputValue();
  const url = await page.getByLabel('URL', { exact: true }).inputValue();
  await page.getByRole('button', { name: 'Hide token' }).click();
  return initializeClient(page, id, url, token);
}

async function initializeClient(page: Page, id: string, url: string, token: string) {
  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/json, text/event-stream',
    Cookie: '',
  };
  // Replay the same request ID on a reset. Never print Playwright's raw request headers.
  async function send(target: string, data: object) {
    try {
      return await page.request.post(target, { headers, data, maxRetries: 2 });
    } catch {
      throw new Error('MCP transport failed before receiving a response');
    }
  }
  let sequence = 0;
  async function rpc(method: string, params: object, expectError = false) {
    const response = await send(url, { jsonrpc: '2.0', id: ++sequence, method, params });
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      error?: unknown;
      result: { isError?: boolean; content: { text: string }[]; tools: { name: string }[] };
    };
    expect(body.error).toBeUndefined();
    expect(body.result.isError === true).toBe(expectError);
    return body.result;
  }
  await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'Integration client', version: '1' },
  });
  const response = await send(url, { jsonrpc: '2.0', method: 'notifications/initialized' });
  expect(response.status()).toBe(202);
  checkAdvertised((await rpc('tools/list', {})).tools);
  async function invoke(name: string, args: object) {
    const result = await rpc('tools/call', { name, arguments: args });
    return JSON.parse(result.content[0]?.text ?? 'null') as Record<string, unknown>;
  }
  async function expectDenied(target = id) {
    const reply = await send(url.replace(id, target), {
      jsonrpc: '2.0',
      id: ++sequence,
      method: 'tools/list',
    });
    expect(reply.status()).toBe(401);
  }
  async function expectFailure(name: string, args: object) {
    await rpc('tools/call', { name, arguments: args }, true);
  }
  return Object.assign(invoke, { expectDenied, expectFailure });
}

export type Client = (name: string, args: object) => Promise<Record<string, unknown>>;

export async function toggleApproval(page: Page, call: Client, enabled: boolean) {
  const policy = page.getByRole('checkbox', { name: /Automatically approve/ });
  await expect(policy).toBeEnabled();
  await expect(policy).toBeChecked({ checked: !enabled });
  await policy.press('Space');
  await expect(policy).toBeChecked({ checked: enabled });
  await expect.poll(async () => (await call('current_universe', {})).autoApprove).toBe(enabled);
}
