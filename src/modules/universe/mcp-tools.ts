import { endpoints, readings } from './links';
import { incomingMentions } from './mentions';
import { schemas, picture, tools } from './tool-schemas';
import { queryFactions } from '../faction';
import { queryCharacters } from '../character';
import { ancestors, children, queryLocations } from '../location';
import { z } from 'zod';
import {
  query,
  queryTypes,
  queryTrash,
  backlinks,
  effectiveFields,
  type Entry,
  type Lore,
} from '../lore';
import { toolDomains, type ReadTool } from './tool-schemas';
import { readCollection } from './lore';
import { proposeLore, proposePicture } from './lore-review';
import { type Universe } from './metadata';
import { proposeChange, changeStatus } from './review';
import { proposeUniverseImage } from './media';
import { RequestConflict } from './review-policy';

type Context = {
  connection: { id: string; ownerId: string; universeId: string };
  universe: Universe;
};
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

const profileQueries = {
  locations: queryLocations,
  characters: queryCharacters,
  factions: queryFactions,
};
function profileRead(
  state: Lore,
  version: number,
  name: keyof typeof profileQueries | 'location_detail' | 'faction_detail',
  args: unknown,
) {
  if (name !== 'location_detail' && name !== 'faction_detail') {
    const page = profileQueries[name](state, args);
    return {
      version,
      total: page.total,
      items: page.items.map((e) => ({
        ...summary(e),
        status: e.profile.status,
        aliases: e.profile.aliases,
        ...('parentId' in e.profile ? { parentId: e.profile.parentId } : {}),
      })),
    };
  }
  const { id } = schemas[name].parse(args);
  return {
    version,
    ...detail(state, id),
    ancestors: ancestors(state, id).map(summary),
    children: children(state, id).map(summary),
  };
}

function isTypeList(name: ReadTool) {
  return (
    name === 'faction_types' ||
    name === 'lore_types' ||
    name === 'character_types' ||
    name === 'location_types'
  );
}
function isTrashList(name: ReadTool) {
  return (
    name === 'faction_trash' ||
    name === 'character_trash' ||
    name === 'location_trash' ||
    name === 'lore_trash'
  );
}
async function readBacklinks(
  connection: Context['connection'],
  state: Lore,
  version: number,
  args: unknown,
) {
  const { id } = schemas.lore_backlinks.parse(args);
  if (!state.entries.some((entry) => entry.id === id && !entry.trashed))
    return { version, items: [] };
  const incoming = await incomingMentions({ id: connection.ownerId }, connection.universeId, id);
  const local = backlinks(state, id).map((item) => ({ ...summary(item), domain: 'lore' }));
  const external = incoming
    .filter((item) => !item.trashed)
    .map(({ domain, id, name, typeId, hasImage }) => ({ domain, id, name, typeId, hasImage }));
  return { version, items: [...local, ...external] };
}
async function reads(connection: Context['connection'], name: ReadTool, args: unknown) {
  const domain = toolDomains[name];
  const { version, state } = await readCollection(
    { id: connection.ownerId },
    connection.universeId,
    domain,
  );
  if (isTypeList(name)) return { version, ...queryTypes(state, args) };
  if (isTrashList(name)) {
    const page = queryTrash(state, args);
    return {
      version,
      total: page.total,
      items: page.items.map((item) =>
        'image' in item ? { ...item, image: undefined, hasImage: !!item.image } : item,
      ),
    };
  }
  switch (name) {
    case 'lore_entries': {
      const page = query(state, args);
      return { version, total: page.total, items: page.items.map(summary) };
    }
    case 'character_detail':
    case 'faction_detail': {
      const { id } = schemas[name].parse(args);
      const links = readings(
        state,
        domain,
        id,
        await endpoints(connection.ownerId, connection.universeId, domain),
      );
      const data =
        name === 'character_detail'
          ? { version, ...detail(state, id) }
          : profileRead(state, version, name, args);
      return { ...data, relationships: links };
    }
    case 'lore_detail':
      return { version, ...detail(state, schemas.lore_detail.parse(args).id) };
    case 'lore_backlinks': {
      return readBacklinks(connection, state, version, args);
    }
    default:
      return profileRead(state, version, name, args);
  }
}

function isCollectionProposal(name: string) {
  return (
    name === 'propose_faction' ||
    name === 'propose_location' ||
    name === 'propose_character' ||
    name === 'propose_lore'
  );
}
async function execute(
  { connection, universe }: Context,
  name: keyof typeof schemas,
  args: unknown,
) {
  if (isCollectionProposal(name))
    return proposeLore(connection, {
      ...schemas[name].parse(args),
      domain: toolDomains[name],
    });
  switch (name) {
    case 'propose_lore_image':
    case 'propose_faction_image':
    case 'propose_location_image':
    case 'propose_character_image':
      return proposePicture(connection, {
        ...picture.parse(args),
        domain: toolDomains[name],
      });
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
    if (reason instanceof RequestConflict)
      return { result: { isError: true, content: [{ type: 'text', text: reason.message }] } };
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
