import { expect, type Page } from '@playwright/test';

export async function connectMcp(page: Page, id: string) {
  await page.goto('/workspace/' + id + '/connections');
  await page.getByLabel('Client name', { exact: true }).fill('Integration client');
  await page.getByRole('button', { name: 'Allow access and create token' }).click();
  const token = await page.getByLabel('token', { exact: true }).inputValue();
  const url = await page.getByLabel('URL', { exact: true }).inputValue();
  await page.getByRole('button', { name: 'Hide token' }).click();
  const headers = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/json, text/event-stream',
  };
  return initializeClient(page, url, headers);
}

async function initializeClient(page: Page, url: string, headers: Record<string, string>) {
  let sequence = 0;
  async function rpc(method: string, params: object) {
    const response = await page.request.post(url, {
      headers,
      data: { jsonrpc: '2.0', id: ++sequence, method, params },
    });
    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      error?: unknown;
      result: { isError?: boolean; content: { text: string }[]; tools: { name: string }[] };
    };
    expect(body.error).toBeUndefined();
    expect(body.result.isError).not.toBe(true);
    return body.result;
  }
  await rpc('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'Integration client', version: '1' },
  });
  const response = await page.request.post(url, {
    headers,
    data: { jsonrpc: '2.0', method: 'notifications/initialized' },
  });
  expect(response.status()).toBe(202);
  expect((await rpc('tools/list', {})).tools.map((tool) => tool.name)).toEqual([
    'current_universe',
    'propose_change',
    'change_status',
    'propose_image',
  ]);
  const call = async (name: string, args: object) => {
    const result = await rpc('tools/call', { name, arguments: args });
    return JSON.parse(result.content[0]?.text ?? 'null') as Record<string, unknown>;
  };
  return Object.assign(call, {
    async expectDenied() {
      const denied = await page.request.post(url, {
        headers,
        data: { jsonrpc: '2.0', id: ++sequence, method: 'tools/list', params: {} },
      });
      expect([401, 403, 404]).toContain(denied.status());
    },
  });
}
