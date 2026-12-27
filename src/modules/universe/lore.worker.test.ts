/// <reference types="vite/client" />
import { sql } from 'drizzle-orm';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { db } from '../../platform/db';
import { query, type Change, type Definition } from '../lore';
import { grantConnection, revokeConnection } from './connections';
import { readLore, saveLore } from './lore';
import { mcpHandler } from './mcp';
import { mcpUrl } from './mcp-url';
import { createUniverse, readUniverse } from './operations';
import { decideChanges, listChanges, setAutoApprove } from './review';

const migrations = import.meta.glob<string>('../../../drizzle/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const uuid = () => crypto.randomUUID();
const oldId = '019af7f0-d0b4-7cb5-b516-9aedb49ac7be';
beforeAll(async () => {
  for (const key of Object.keys(migrations).sort()) {
    if (key.includes('/0008_'))
      await db.run(
        sql`insert into universe(id,owner_id,name,version,accent) values (${oldId}, 'legacy','Order',5,'#123456')`,
      );
    for (const statement of (migrations[key] ?? '').split('--> statement-breakpoint'))
      if (statement.trim()) await db.run(sql.raw(statement));
  }
});

it('upgrades an M3 universe without changing its metadata revision or appearance', async () => {
  const owner = { id: 'legacy' };
  expect(await readUniverse(owner, oldId)).toMatchObject({
    name: 'Order',
    version: 5,
    accent: '#123456',
  });
  expect(await readLore(owner, oldId)).toEqual({
    version: 1,
    endpoints: [],
    targets: [],
    state: { types: [], entries: [] },
  });
});

async function rpc(link: string, token: string, name: string, args: object = {}) {
  const req = new Request('https://example.com' + link, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  const res = await mcpHandler(req, link.slice(5));
  if (res.status !== 200) throw new Error(String(res.status));
  const body = await res.json<{
    error?: { code: number };
    result?: { isError?: boolean; content: { text: string }[] };
  }>();
  if (body.error) throw new Error(String(body.error.code));
  if (body.result?.isError) throw new Error('Rejected operation');
  return JSON.parse(body.result?.content[0]?.text ?? '') as unknown;
}

async function setup(owner = { id: uuid() }) {
  const { id, name } = await createUniverse(owner, { name: 'Weapons of Order' });
  const { token, connection } = await grantConnection(owner, id, 'Order reader');
  const link = mcpUrl(name, id);
  const call = (tool: string, args?: object) => rpc(link, token, tool, args);
  async function propose(version: number, change: Change, requestId = uuid()) {
    const result = await call('propose_lore', { requestId, batchId: 'order', version, change });
    return z.object({ id: z.uuid(), status: z.string() }).parse(result);
  }
  return {
    owner,
    id,
    token,
    link,
    call,
    propose,
    read: () => readLore(owner, id),
    save: (version: number, ...changes: Change[]) => saveLore(owner, id, version, changes),
    auto: () => setAutoApprove(owner, id, true),
    revoke: () => revokeConnection(owner, id, connection.id),
    approve: (...ids: string[]) => decideChanges(owner, id, ids, 'approve'),
    reject: (...ids: string[]) => decideChanges(owner, id, ids, 'reject'),
  };
}

function type(
  name: string,
  parentId: string | null = null,
  fields: Definition[] = [],
): Extract<Change, { op: 'type' }> {
  return { op: 'type', create: true, id: uuid(), name, parentId, fields };
}

function examples() {
  const weight: Definition = { id: uuid(), name: 'Weight', kind: 'number', required: true };
  const sealed: Definition = { id: uuid(), name: 'Sealed', kind: 'boolean', required: true };
  const rune: Definition = { id: uuid(), name: 'Rune', kind: 'text', required: true };
  const weapon = type('Weapon', null, [weight]);
  const sword = type('Sword', weapon.id, [sealed]);
  const great = type('Greatsword', sword.id);
  const blade: Extract<Change, { op: 'entry' }> = {
    op: 'entry',
    create: true,
    id: uuid(),
    typeId: great.id,
    name: 'Oathkeeper',
    description: [],
    fields: [rune],
    values: { [weight.id]: 0, [sealed.id]: false, [rune.id]: 'Dawn' },
  };
  return { weapon, sword, great, weight, sealed, rune, blade };
}

it('guards pending type proposals, descendant impact, rejection and replay', async () => {
  const c = await setup();
  const { weapon, sword, great, weight, blade } = examples();
  const key = uuid();
  const first = await c.propose(1, weapon, key);
  expect(first.status).toBe('pending');
  expect((await c.read()).state.types).toEqual([]);
  expect(await c.approve(first.id)).toMatchObject([{ status: 'approved' }]);
  expect(await c.propose(1, weapon, key)).toMatchObject({ ...first, status: 'approved' });
  await expect(c.propose(1, sword, key)).rejects.toThrow();
  expect(await c.save(2, sword, great, blade)).toMatchObject({ errors: [], version: 3 });
  const update = { ...weapon, create: false, fields: [{ ...weight, name: 'Mass' }] };
  const proposal = await c.propose(3, update);
  const pending = (await listChanges(c.owner, c.id)).pending.find(
    (item) => item.id === proposal.id,
  );
  expect(pending?.before.affected).toEqual(
    expect.arrayContaining([sword.name, great.name, blade.name]),
  );
  await c.reject(proposal.id);
  expect(await c.call('change_status', { id: proposal.id })).toMatchObject({ status: 'rejected' });
  expect(await c.call('lore_detail', { id: great.id })).toMatchObject({
    version: 3,
    effectiveFields: [weight, ...sword.fields],
  });
  await expect(c.propose(3, { ...update, fields: [] })).rejects.toThrow();
  await expect(c.propose(3, { ...update, fields: [{ ...weight, kind: 'text' }] })).rejects.toThrow(
    'Rejected operation',
  );
  expect(await c.call('lore_detail', { id: blade.id })).toMatchObject({
    version: 3,
    values: blade.values,
  });
  await expect(c.propose(3, { ...update, parentId: great.id })).rejects.toThrow();
  await expect(c.propose(3, { ...blade, create: false, values: {} })).rejects.toThrow();
  const accepted = await c.propose(3, update);
  await c.approve(accepted.id);
  expect(await c.call('lore_detail', { id: great.id })).toMatchObject({
    version: 4,
    effectiveFields: [...update.fields, ...sword.fields],
  });
  expect((await c.read()).state.entries[0]?.values).toEqual(blade.values);
});

it('matches automatic proposals, local fields, mention resolution and filtered pages with workspace reads', async () => {
  const c = await setup();
  const { weapon, sword, great, weight, sealed, blade } = examples();
  await c.auto();
  for (const [index, change] of [weapon, sword, great, blade].entries())
    expect((await c.propose(index + 1, change)).status).toBe('automatic');
  const second = {
    ...blade,
    id: uuid(),
    fields: [],
    values: { [weight.id]: 0, [sealed.id]: false },
    description: [{ mention: blade.id }],
  };
  expect((await c.propose(5, second)).status).toBe('automatic');
  expect(await c.call('lore_types', { q: 'sword', parentId: sword.id })).toMatchObject({
    items: [{ id: great.id, parentId: sword.id }],
    total: 1,
  });
  expect(await c.call('lore_detail', { id: blade.id })).toMatchObject({
    fields: blade.fields,
    values: blade.values,
  });
  expect(await c.call('lore_detail', { id: second.id })).toMatchObject({
    fields: [],
    description: second.description,
  });
  const { state } = await c.read();
  for (const offset of [0, 1]) {
    const options = { q: 'oath', typeId: weapon.id, filters: second.values, offset, limit: 1 };
    const page = query(state, options);
    expect(await c.call('lore_entries', options)).toMatchObject({
      total: 2,
      items: page.items.map(({ id }) => ({ id })),
    });
  }
  await expect(c.call('lore_entries', { limit: 101 })).rejects.toThrow('-32602');
  await expect(c.call('lore_entries', { filters: { [weight.id]: '0' } })).rejects.toThrow();
  expect(await c.call('lore_backlinks', { id: blade.id })).toMatchObject({
    items: [{ id: second.id }],
  });
  expect((await c.propose(6, { ...second, create: false, description: [] })).status).toBe(
    'automatic',
  );
  expect(await c.call('lore_backlinks', { id: blade.id })).toMatchObject({ items: [] });
  await expect(
    c.propose(7, { ...second, create: false, description: [{ mention: uuid() }] }),
  ).rejects.toThrow();
});

it('keeps restored fields and permanent erasure under human control even with automation', async () => {
  const c = await setup();
  const { weapon, sword, great, weight, sealed, blade } = examples();
  await c.save(1, weapon, sword, great, blade);
  await c.auto();
  expect((await c.propose(2, { op: 'trash', id: blade.id })).status).toBe('automatic');
  expect(await c.call('lore_trash')).toMatchObject({
    items: [{ id: blade.id, values: blade.values }],
  });
  const erase = await c.propose(3, { op: 'erase', id: great.id });
  expect(erase.status).toBe('pending');
  expect((await c.read()).state.types).toHaveLength(3);
  await c.approve(erase.id);
  expect((await c.read()).state.types).toHaveLength(2);
  await expect(c.propose(4, great)).rejects.toThrow();
  const mass = { ...weight, id: uuid(), name: 'Mass' };
  const replacement = type('Relic', null, [mass, { ...sealed, id: uuid() }]);
  expect((await c.propose(4, replacement)).status).toBe('automatic');
  const change = { op: 'restore' as const, id: blade.id, typeId: replacement.id };
  await expect(c.propose(5, change)).rejects.toThrow();
  const restore = await c.propose(5, { ...change, mapping: { [weight.id]: mass.id } });
  expect(restore.status).toBe('pending');
  expect((await c.read()).state.entries[0]?.trashed).toBe(true);
  await c.approve(restore.id);
  expect((await c.read()).state.entries[0]?.values[mass.id]).toBe(0);
  const removal = await c.propose(6, { op: 'erase', id: blade.id });
  expect(removal.status).toBe('pending');
  await c.reject(removal.id);
  expect((await c.read()).state.entries).toHaveLength(1);
});

it('isolates owners, grants and universes across UI and MCP and rechecks revocation', async () => {
  const c = await setup();
  const other = await setup();
  const same = await setup(c.owner);
  const { weapon, sword, great, blade } = examples();
  await c.save(1, weapon, sword, great, blade);
  await expect(readLore(other.owner, c.id)).rejects.toThrow();
  await expect(saveLore(other.owner, c.id, 2, [{ op: 'erase', id: blade.id }])).rejects.toThrow();
  for (const foreign of [same, other]) {
    await expect(rpc(c.link, foreign.token, 'lore_entries')).rejects.toThrow('401');
    await expect(foreign.call('lore_detail', { id: blade.id })).rejects.toThrow();
    await expect(foreign.propose(1, { op: 'trash', id: blade.id })).rejects.toThrow();
    expect(await foreign.call('lore_entries')).toMatchObject({ total: 0 });
  }
  const pending = await c.propose(2, { op: 'trash', id: blade.id });
  expect(await same.approve(pending.id)).toMatchObject([{ status: 'failed' }]);
  await c.revoke();
  expect(await c.approve(pending.id)).toMatchObject([{ status: 'revoked' }]);
  expect((await c.read()).state.entries[0]?.trashed).toBe(false);
});

it('guards concurrent decisions, stale submissions, concurrent writes and batch retries', async () => {
  const c = await setup();
  const { weapon } = examples();
  const other = type('Profession');
  const [a, b] = await Promise.all([c.propose(1, weapon), c.propose(1, other)]);
  const verdicts = await Promise.all([c.approve(a.id), c.approve(b.id)]);
  expect(
    verdicts
      .flat()
      .map((v) => v.status)
      .sort(),
  ).toEqual(['approved', 'stale']);
  const ordered = verdicts.flat().map((v) => v.status);
  expect((await c.approve(a.id, b.id)).map((v) => v.status)).toEqual(ordered);
  expect((await c.propose(1, type('Rune'))).status).toBe('stale');
  expect(await c.read()).toMatchObject({ version: 2 });
  const results = await Promise.all([c.save(2, type('Guild')), c.save(2, type('Relic'))]);
  expect(results.filter((result) => !result.errors.length)).toHaveLength(1);
  expect((await c.read()).state.types).toHaveLength(2);
});

it('reports partial failures and keeps live records recoverable after an interrupted erase', async () => {
  const c = await setup();
  const { weapon, sword, great, blade } = examples();
  const extra = type('Rune');
  await c.save(1, weapon, sword, great, blade, extra);
  const mixed = await c.save(2, { op: 'trash', id: extra.id }, { op: 'trash', id: weapon.id });
  expect(mixed.errors).toHaveLength(1);
  expect(mixed.state.types.find((t) => t.id === extra.id)?.trashed).toBe(true);
  const erase = { op: 'erase' as const, id: blade.id };
  await db.run(
    sql`create trigger block_erase before update on lore_record when new.payload is null begin select raise(abort,'interrupted'); end`,
  );
  try {
    const failed = await c.save(3, erase);
    expect(failed.errors).toHaveLength(1);
    expect(failed.state.entries).toMatchObject([
      { id: blade.id, trashed: true, values: blade.values },
    ]);
    expect(failed.version).toBe(4);
  } finally {
    await db.run(sql`drop trigger block_erase`);
  }
  expect(await c.save(4, erase)).toMatchObject({ errors: [], version: 5, state: { entries: [] } });
});

it('publishes entry-only fields and mentions solely when their proposal applies', async () => {
  const c = await setup();
  const { weapon, sword, great, weight, sealed, blade } = examples();
  const target = {
    ...blade,
    id: uuid(),
    name: 'Storm',
    fields: [],
    values: { [weight.id]: 1, [sealed.id]: true },
  };
  await c.save(1, weapon, sword, great, target);
  const draft = {
    ...blade,
    description: [{ text: 'Twinned with ', italic: true }, { mention: target.id }],
  };
  const discarded = await c.propose(2, draft);
  expect(discarded.status).toBe('pending');
  expect(await c.call('lore_backlinks', { id: target.id })).toMatchObject({ items: [] });
  expect(await c.call('lore_entries')).toMatchObject({ total: 1 });
  await c.reject(discarded.id);
  expect(await c.call('lore_entries')).toMatchObject({ total: 1, version: 2 });
  const submitted = await c.propose(2, draft);
  await c.approve(submitted.id);
  const update = {
    ...blade,
    create: false,
    fields: blade.fields.map((field) => ({ ...field, name: 'Seal' })),
  };
  const ignored = await c.propose(3, update);
  await c.reject(ignored.id);
  expect(await c.call('lore_backlinks', { id: target.id })).toMatchObject({
    items: [{ id: draft.id }],
  });
  expect(await c.call('lore_detail', { id: blade.id })).toMatchObject({
    fields: blade.fields,
    version: 3,
  });
  await c.auto();
  expect((await c.propose(3, update)).status).toBe('automatic');
  expect(await c.call('lore_detail', { id: blade.id })).toMatchObject({
    fields: update.fields,
    values: blade.values,
  });
  expect(await c.call('lore_backlinks', { id: target.id })).toMatchObject({ items: [] });
});

it('requires explicit erase decisions in a batch and applies only current revisions', async () => {
  const c = await setup();
  const one = type('Profession');
  const two = type('Rune');
  await c.save(1, one, two);
  await c.auto();
  const first = await c.propose(2, { op: 'erase', id: one.id });
  const second = await c.propose(2, { op: 'erase', id: two.id });
  expect([first.status, second.status]).toEqual(['pending', 'pending']);
  expect((await c.read()).state.types).toHaveLength(2);
  expect((await c.approve(first.id, second.id)).map((result) => result.status)).toEqual([
    'approved',
    'stale',
  ]);
  expect((await c.read()).state.types).toMatchObject([{ id: two.id, trashed: false }]);
});

it('isolates character proposals, Lore targets and human-only decisions', async () => {
  const a = await setup();
  const kind = type('Person');
  const propose = (version: number, change: object, requestId = uuid()) =>
    a
      .call('propose_character', { version, change, requestId })
      .then((r) => z.object({ id: z.uuid(), status: z.string() }).parse(r));
  const key = uuid();
  const p = await propose(1, kind, key);
  expect(p.status).toBe('pending');
  await expect(a.propose(1, kind, key)).rejects.toThrow();
  await a.approve(p.id);
  await a.auto();
  const id = uuid();
  const entry = {
    op: 'entry',
    id,
    create: true,
    typeId: kind.id,
    name: 'Robin',
    profile: { status: 'Draft', aliases: ['Bird'], age: 0 },
    fields: [],
    values: {},
    description: [],
  };
  await expect(propose(2, { ...entry, description: [{ mention: uuid() }] })).rejects.toThrow();
  expect((await propose(2, entry)).status).toBe('automatic');
  expect(await a.call('characters', { q: 'bir', status: 'Draft' })).toMatchObject({ total: 1 });
  expect(await a.call('character_detail', { id })).toMatchObject({ profile: entry.profile });
  expect((await a.read()).state.types).toHaveLength(0);
  await expect(readLore({ id: uuid() }, a.id, 'character')).rejects.toThrow();
  expect((await propose(2, { op: 'trash', id })).status).toBe('stale');
  expect((await propose(3, { op: 'trash', id })).status).toBe('automatic');
  const restore = await propose(4, { op: 'restore', id });
  expect(restore.status).toBe('pending');
  await a.approve(restore.id);
  const erase = await propose(5, { op: 'erase', id });
  expect(erase.status).toBe('pending');
  await a.reject(erase.id);
  expect(await a.call('character_detail', { id })).toMatchObject({ profile: entry.profile });
});
