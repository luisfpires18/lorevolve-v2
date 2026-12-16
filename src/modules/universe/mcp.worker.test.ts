/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { createUniverse, updateUniverse } from './operations';
import { mcpHandler } from './mcp';
import { grantConnection, revokeConnection, listConnections } from './connections';
import { mcpUrl } from './mcp-url';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
beforeAll(async () => {
  for (const key of Object.keys(migrations).sort()) {
    for (const statement of (migrations[key] ?? '').split('--> statement-breakpoint')) {
      if (statement.trim()) await db.run(sql.raw(statement));
    }
  }
});

function post(link: string, token: string, name = 'current_universe', args: object = {}) {
  const req = new Request('https://example.com' + link, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'tools/call',
      id: 1,
      params: { name, arguments: args },
    }),
  });
  return mcpHandler(req, link.slice(5));
}

it('checks owner, connection and immutable ID even after renames, and revokes immediately', async () => {
  const actor = { id: 'a' };
  const other = { id: 'b' };
  const a = await createUniverse(actor, { name: 'Lost City' });
  const b = await createUniverse(other, { name: 'Lost City' });
  const c = await createUniverse(actor, { name: 'Lost City' });
  const link = mcpUrl(a.name, a.id);
  const { token, connection } = await grantConnection(actor, a.id, 'Test');
  await expect(grantConnection(other, a.id, 'Other')).rejects.toThrow();
  expect(await listConnections(actor, a.id)).toEqual([connection]);
  expect((await post(link, '')).status).toBe(401);
  expect((await post(mcpUrl(b.name, b.id), token)).status).toBe(401);
  expect((await post(mcpUrl(c.name, c.id), token)).status).toBe(401);
  expect((await post('/mcp/lost-city', token)).status).toBe(401);
  expect(await revokeConnection(other, a.id, connection.id)).toBe(false);
  expect(await revokeConnection(actor, c.id, connection.id)).toBe(false);
  await updateUniverse(actor, a.id, a.version, { name: 'Found City' });
  for (const url of [link, mcpUrl('Found City', a.id)]) {
    const response = await post(url, token);
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain('Found City');
    expect(body).not.toContain('ownerId');
  }
  expect(await (await post(link, token, 'current_universe', { id: b.id })).json()).toMatchObject({
    error: { code: -32602 },
  });
  expect(await (await post(link, token, 'approve_change')).json()).toMatchObject({
    error: { code: -32602 },
  });
  expect(await revokeConnection(actor, a.id, connection.id)).toBe(true);
  expect((await post(link, token)).status).toBe(401);
  expect(await listConnections(actor, a.id)).toEqual([]);
});
