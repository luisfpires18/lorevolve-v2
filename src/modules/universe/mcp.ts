import { z } from 'zod';
import { appUrl } from '../../platform/runtime';
import { dispatch } from './mcp-tools';
import { authorize } from './connections';

const headers = { 'Cache-Control': 'private, no-store' };
const message = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.unknown().optional(),
});

async function parseBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  while (size <= 9 * 1024 * 1024) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > 9 * 1024 * 1024) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(chunk.value, { stream: true });
  }
  return JSON.parse(body + decoder.decode()) as unknown;
}

export async function mcpHandler(request: Request, link: string) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(appUrl ?? request.url).origin)
    return new Response(null, { status: 403, headers });
  const context = await authorize(request, link);
  if (!context)
    return new Response(null, {
      status: 401,
      headers: { ...headers, 'WWW-Authenticate': 'Bearer realm="LorEvolve"' },
    });
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
    return new Response(null, { status: 415, headers });
  const raw = await parseBody(request).catch(() => undefined);
  const parsed = message.safeParse(raw);
  if (!parsed.success)
    return Response.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: {
          code: raw === undefined ? -32700 : -32600,
          message: 'Expected one JSON-RPC request under 9 MiB.',
        },
      },
      { status: 400, headers },
    );
  const { id, method, params } = parsed.data;
  if (id === undefined) return new Response(null, { status: 202, headers });
  const payload = await dispatch(context, method, params);
  return Response.json({ jsonrpc: '2.0', id, ...payload }, { headers });
}
