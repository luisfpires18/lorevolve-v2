import { z } from 'zod';
import {
  query,
  queryTypes,
  queryTrash,
  querySchema,
  trashQuerySchema,
  typeQuerySchema,
  changeSchema,
  backlinks,
  effectiveFields,
  type Entry,
  type Lore,
} from '../lore';
import { readLore } from './lore';
import { proposeLore, proposePicture } from './lore-review';
import { MetadataPatch, type Universe } from './metadata';
import { proposeChange, changeStatus } from './review';
import { proposeUniverseImage } from './media';

type Context = {
  connection: { id: string; ownerId: string; universeId: string };
  universe: Universe;
};
const key = z.string().min(1).max(96);
const proposal = { requestId: key, batchId: key.optional(), version: z.int().nonnegative() };
const fraction = z.number().min(0).max(1);
const picture = z
  .strictObject({
    ...proposal,
    id: z.uuid(),
    base64: z.string().min(1).max(2796204).optional(),
    crop: z
      .strictObject({ x: fraction, y: fraction, width: fraction, height: fraction })
      .optional(),
    remove: z.boolean().optional(),
  })
  .refine((value) =>
    value.remove ? !value.base64 && !value.crop : !!value.base64 || !!value.crop,
  );
const schemas = {
  current_universe: z.strictObject({}),
  propose_change: z.strictObject({ ...proposal, patch: MetadataPatch }),
  change_status: z.strictObject({ id: z.uuid() }),
  propose_image: z.strictObject({
    ...proposal,
    kind: z.enum(['cover', 'icon']),
    base64: z.string().min(1).max(2796204),
    crop: z
      .strictObject({ x: fraction, y: fraction, width: fraction, height: fraction })
      .optional(),
  }),
  lore_types: typeQuerySchema,
  lore_entries: querySchema,
  lore_detail: z.strictObject({ id: z.uuid() }),
  lore_backlinks: z.strictObject({ id: z.uuid() }),
  lore_trash: trashQuerySchema,
  propose_lore: z.strictObject({ ...proposal, version: z.int().positive(), change: changeSchema }),
  propose_lore_image: picture,
};
const descriptions = {
  lore_types:
    'List nested lore types with parent IDs and own fields. Omit parentId for all levels or use null for roots. Returns the Lore version.',
  lore_entries:
    'Search active entry summaries by name, type subtree and exact typed values keyed by field UUID. Returns the Lore version.',
  lore_detail:
    'Read a type or entry with effective fields, structured mentions and local definitions.',
  lore_backlinks: 'List active entries mentioning the given entry.',
  lore_trash: 'Search recoverable types and entries with original definitions.',
  propose_lore:
    'Use version from lore_types or lore_entries. Supply a new lowercase UUID and create:true for new records. Send complete fields and values on edits. Restore may map source field IDs to target IDs. Restore and erase require review. Reuse requestId on retry.',
  propose_lore_image:
    'Use the Lore version and entry ID. Upload base64 up to 2 MiB, re-crop with a normalized square rectangle, or remove:true. Reuse requestId on retry.',
  current_universe: 'Read the authorized universe and its current version.',
  propose_change:
    'Propose metadata changes against the current version. Reuse requestId on retry. Set accent to null to inherit.',
  change_status: 'Read the decision on your proposal by its ID.',
  propose_image:
    'Propose a private image up to 2 MiB as standard base64. Optional normalized crop (16:9 cover or square icon). Reuse requestId on retry.',
};
const tools = Object.entries(schemas).map(([name, schema]) => ({
  name,
  description: descriptions[name as keyof typeof descriptions],
  inputSchema: z.toJSONSchema(schema, { io: 'input' }),
}));
const error = (code: number, message: string) => ({ error: { code, message } });
const call = z.object({
  name: z.enum(Object.keys(schemas) as (keyof typeof schemas)[]),
  arguments: z.unknown().optional(),
});

function summary({ id, typeId, name, image }: Entry) {
  return { id, typeId, name, hasImage: !!image };
}
function detail(state: Lore, id: string) {
  const type = state.types.find((t) => t.id === id && !t.trashed);
  if (type) return { ...type, effectiveFields: effectiveFields(state, id) };
  const entry = state.entries.find((e) => e.id === id && !e.trashed);
  if (!entry) throw new Error('Unavailable');
  const { image, ...rest } = entry;
  return {
    ...rest,
    hasImage: !!image,
    effectiveFields: [...effectiveFields(state, entry.typeId), ...entry.fields],
  };
}

async function reads(connection: Context['connection'], name: keyof typeof schemas, args: unknown) {
  const { version, state } = await readLore({ id: connection.ownerId }, connection.universeId);
  switch (name) {
    case 'lore_types':
      return { version, ...queryTypes(state, typeQuerySchema.parse(args)) };
    case 'lore_entries': {
      const page = query(state, querySchema.parse(args));
      return { version, total: page.total, items: page.items.map(summary) };
    }
    case 'lore_detail':
      return { version, ...detail(state, schemas.lore_detail.parse(args).id) };
    case 'lore_backlinks':
      return {
        version,
        items: backlinks(state, schemas.lore_backlinks.parse(args).id).map(summary),
      };
    case 'lore_trash': {
      const page = queryTrash(state, trashQuerySchema.parse(args));
      return {
        version,
        total: page.total,
        items: page.items.map((item) =>
          'image' in item ? { ...item, image: undefined, hasImage: !!item.image } : item,
        ),
      };
    }
    default:
      throw new Error('Unknown read.');
  }
}

async function execute(
  { connection, universe }: Context,
  name: keyof typeof schemas,
  args: unknown,
) {
  switch (name) {
    case 'propose_lore':
      return proposeLore(connection, schemas.propose_lore.parse(args));
    case 'propose_lore_image':
      return proposePicture(connection, picture.parse(args));
    default:
      return reads(connection, name, args);
    case 'current_universe': {
      schemas.current_universe.parse(args);
      const { id, name, description, accent, version, autoApprove } = universe;
      return { id, name, description, accent, version, autoApprove };
    }
    case 'propose_change':
      return proposeChange(connection, schemas.propose_change.parse(args));
    case 'change_status':
      return changeStatus(connection, schemas.change_status.parse(args).id);
    case 'propose_image':
      return proposeUniverseImage(connection, schemas.propose_image.parse(args));
  }
}

const versions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const init = z.object({
  protocolVersion: z.string(),
  capabilities: z.object({}),
  clientInfo: z.object({ name: z.string(), version: z.string() }),
});

export async function dispatch(context: Context, method: string, params: unknown) {
  switch (method) {
    case 'initialize': {
      const parsed = init.safeParse(params);
      if (!parsed.success) return error(-32602, 'Invalid client initialization.');
      const version = parsed.data.protocolVersion;
      return {
        result: {
          protocolVersion: versions.includes(version) ? version : versions[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'LorEvolve', version: '1.0.0' },
        },
      };
    }
    case 'ping':
      return { result: {} };
    case 'tools/list':
      return { result: { tools } };
    case 'tools/call':
      return invoke(context, params);
    default:
      return error(-32601, 'Unknown method.');
  }
}

async function invoke(context: Context, params: unknown) {
  const parsed = call.safeParse(params);
  if (!parsed.success) return error(-32602, 'Unknown tool or invalid call. Check tools/list.');
  try {
    const output = await execute(
      context,
      parsed.data.name,
      parsed.data.arguments === undefined ? {} : parsed.data.arguments,
    );

    return { result: { content: [{ type: 'text', text: JSON.stringify(output) }] } };
  } catch (reason) {
    if (reason instanceof z.ZodError)
      return error(
        -32602,
        'Invalid arguments. Check ' +
          reason.issues.map((i) => i.path.join('.') || 'tool schema').join(', '),
      );
    const text =
      parsed.data.name === 'propose_image' ? 'Check the image format, size and crop. ' : '';
    return {
      result: {
        isError: true,
        content: [
          {
            type: 'text',
            text:
              text +
              'Check access, proposal ID and version. Retry unchanged requests with the same requestId.',
          },
        ],
      },
    };
  }
}
