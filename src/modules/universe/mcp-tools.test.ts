import { expect, it, vi } from 'vitest';
import { schemas, tools } from './tool-schemas';
import { dispatch } from './mcp-tools';

vi.mock('./lore', () => ({ readCollection: vi.fn() }));
vi.mock('./lore-review', () => ({ proposeLore: vi.fn(), proposePicture: vi.fn() }));
vi.mock('./review', () => ({ proposeChange: vi.fn(), changeStatus: vi.fn() }));
vi.mock('./links', () => ({ endpoints: vi.fn(), readings: vi.fn() }));
vi.mock('./mentions', () => ({ incomingMentions: vi.fn() }));
vi.mock('./media', () => ({ proposeUniverseImage: vi.fn() }));

const context = {
  connection: { id: 'app', universeId: 'u', ownerId: 'owner' },
  universe: {
    id: 'u',
    name: 'Test',
    description: 'Example',
    version: 1,
    autoApprove: false,
    accent: null,
    ownerId: 'owner',
    coverKey: 'secret',
    iconKey: null,
  },
};

it('negotiates protocol and advertises strict schemas without owner-only actions', async () => {
  expect(
    await dispatch(context, 'initialize', {
      clientInfo: { name: 'Example', version: '1' },
      capabilities: {},
      protocolVersion: '2025-06-18',
    }),
  ).toMatchObject({ result: { protocolVersion: '2025-06-18' } });
  const response = await dispatch(context, 'tools/list', {});
  expect(response).toMatchObject({
    result: {
      tools: [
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
      ].map((name) => ({ name, inputSchema: { type: 'object', additionalProperties: false } })),
    },
  });
  const result = await dispatch(context, 'tools/call', { name: 'current_universe' });
  expect(JSON.stringify(result)).toContain('Example');
  expect(JSON.stringify(result)).not.toMatch(/owner|secret/);
});

it.each([
  { name: 'current_universe', arguments: { id: 'elsewhere' } },
  {
    name: 'propose_change',
    arguments: { requestId: 'a', version: 1, patch: { autoApprove: true } },
  },
  { name: 'approve_change' },
  { name: 'propose_image', arguments: { kind: 'cover', url: 'https://example.com/image.png' } },
])('rejects invalid calls to $name', async (params) => {
  expect(await dispatch(context, 'tools/call', params)).toMatchObject({ error: { code: -32602 } });
});

it.each([
  { name: 'propose_change', data: { patch: { name: 'Atlas' } } },
  { name: 'propose_image', data: { kind: 'icon', base64: 'YQ==' } },
] as const)('publishes the same request constraints used by $name', ({ name, data }) => {
  const request = { ...data, requestId: ' run ', version: 1 };
  const schema = schemas[name];
  expect(tools.find((tool) => tool.name === name)?.inputSchema).toMatchObject({
    properties: { version: { exclusiveMinimum: 0 } },
  });
  expect(schema.parse(request).requestId).toBe('run');
  for (const invalid of [{ version: 0 }, { requestId: ' ' }, { batchId: ' ' }]) {
    expect(schema.safeParse({ ...request, ...invalid }).success).toBe(false);
  }
});
