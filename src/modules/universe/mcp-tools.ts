import { z } from 'zod';
import type { Universe } from './metadata';

type Context = { universe: Universe };
const args = z.strictObject({});
const tools = [
  {
    name: 'current_universe',
    description: 'Read the authorized universe and its current version.',
    inputSchema: z.toJSONSchema(args),
  },
];
const error = (code: number, message: string) => ({ error: { code, message } });
const call = z.object({ name: z.literal('current_universe'), arguments: args.optional() });

function invoke({ universe }: Context, params: unknown) {
  if (!call.safeParse(params).success)
    return error(-32602, 'Unknown tool or invalid call. Check tools/list.');
  const { id, name, description, version } = universe;
  return {
    result: {
      content: [{ type: 'text', text: JSON.stringify({ id, name, description, version }) }],
    },
  };
}
const versions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const init = z.object({
  protocolVersion: z.string(),
  capabilities: z.object({}),
  clientInfo: z.object({ name: z.string(), version: z.string() }),
});

export function dispatch(context: Context, method: string, params: unknown) {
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
