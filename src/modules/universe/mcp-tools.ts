import { z } from 'zod';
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
};
const descriptions = {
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

async function execute(
  { connection, universe }: Context,
  name: keyof typeof schemas,
  args: unknown,
) {
  switch (name) {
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
