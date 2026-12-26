/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { db } from '../../platform/db';
import { createUniverse, updateUniverse } from './operations';
import { applyCollection, domainSchema, parseCollectionKind } from './collections';
import { decideChanges, listChanges, setAutoApprove } from './review';
import { readLore } from './lore';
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

it('requires a known collection and operation', () => {
  for (const kind of [
    'unknown.update',
    'lore.unknown',
    'character.image.extra',
    'locations.create',
  ]) {
    expect(() => parseCollectionKind(kind)).toThrow();
  }
  expect(parseCollectionKind('update')).toBeUndefined();
  expect(domainSchema.safeParse('locations').success).toBe(false);
  const state = { types: [], entries: [] };
  const entry = {
    op: 'entry' as const,
    id: crypto.randomUUID(),
    create: true,
    name: 'Missing profile',
    typeId: crypto.randomUUID(),
    fields: [],
    values: {},
    description: [],
  };
  expect(() => applyCollection('character', state, entry, [])).toThrow('Missing profile');
  expect(() => applyCollection('faction', state, entry, [])).toThrow('Missing profile');
  expect(() => applyCollection('location', state, entry, [])).toThrow('Missing profile');
});

it('keeps coincident IDs independent through MCP reads, replay, policy and erasure', async () => {
  const owner = { id: crypto.randomUUID() };
  const universe = await createUniverse(owner, { name: 'Overlapping IDs' });
  const { id } = universe;
  const { token } = await grantConnection(owner, id, 'Testing');
  const link = mcpUrl(universe.name, id);
  const call = async (name: string, args: object) => {
    const response = await post(link, token, name, args);
    const body = await response.json<{
      result: { content: { text: string }[]; isError?: boolean };
    }>();
    if (body.result.isError) throw new Error('Rejected');
    return JSON.parse(body.result.content[0]?.text ?? 'null') as Record<string, unknown>;
  };
  await setAutoApprove(owner, id, true);
  const type = {
    op: 'type',
    create: true,
    id: crypto.randomUUID(),
    name: 'Type',
    parentId: null,
    fields: [],
  };
  const item = {
    op: 'entry',
    create: true,
    id: crypto.randomUUID(),
    typeId: type.id,
    fields: [],
    values: {},
    description: [],
  };
  const profile = { aliases: [], status: 'Idea' };
  const variants = {
    lore: {},
    character: { profile },
    faction: { profile },
    location: { profile: { ...profile, parentId: null } },
  };
  let version = 1;
  for (const domain of domainSchema.options) {
    const tool = 'propose_' + domain;
    const input = { requestId: domain, version: version++, change: { ...type, name: domain } };
    const first = await call(tool, input);
    expect(first.status).toBe('automatic');
    expect(await call(tool, input)).toEqual(first);
    const change = { ...item, name: domain, ...variants[domain] };
    expect(
      (await call(tool, { version: version++, requestId: crypto.randomUUID(), change })).status,
    ).toBe('automatic');
  }
  for (const domain of domainSchema.options) {
    expect(await call(domain + '_detail', { id: item.id })).toMatchObject({
      name: domain,
      version,
    });
    expect(await call(domain + '_types', {})).toMatchObject({ items: [{ name: domain }] });
  }
  await expect(
    call('propose_location', {
      requestId: 'character',
      version: 3,
      change: { ...type, name: 'character' },
    }),
  ).rejects.toThrow('Rejected');
  expect(await (await post(link, token, 'propose_wrong_collection')).json()).toMatchObject({
    error: { code: -32602 },
  });
  const erase = await call('propose_location', {
    requestId: 'erase',
    version,
    change: { op: 'erase', id: item.id },
  });
  expect(erase.status).toBe('pending');
  expect(await decideChanges(owner, id, [String(erase.id)], 'approve')).toMatchObject([
    { status: 'approved' },
  ]);
  await expect(call('location_detail', { id: item.id })).rejects.toThrow('Rejected');
  const { history } = await listChanges(owner, id);
  for (const domain of domainSchema.options) {
    const row = history.find((r) => r.kind === domain + '.create' && r.after.id === item.id);
    if (domain === 'location') {
      expect(row?.after).toEqual({ id: item.id });
      expect((await readLore(owner, id, domain)).state.entries).toEqual([]);
    } else {
      expect(row?.after.name).toBe(domain);
      expect(await call(domain + '_detail', { id: item.id })).toMatchObject({
        name: domain,
        version: version + 1,
      });
    }
  }
});
