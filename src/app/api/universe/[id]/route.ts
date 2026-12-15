import { z } from 'zod';
import { readUpTo } from '../../../../media/read.server';
import { AVATAR_MAX_BYTES } from '../../../../modules/account';
import { getActor } from '../../../../modules/account/server';
import { setUniverseImage } from '../../../../modules/universe/server';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  const actor = await getActor(request.headers);
  if (!actor) return new Response(null, { status: 401 });
  const { id } = await context.params;
  try {
    return await publish(request, actor, id, url);
  } catch (error) {
    if (error instanceof SyntaxError) return new Response(null, { status: 400 });
    if (error instanceof Error && error.message.startsWith('Invalid PNG'))
      return new Response(null, { status: 400 });
    throw error;
  }
}
const params = z.object({
  kind: z.enum(['cover', 'icon']),
  action: z.enum(['save', 'remove']),
  version: z.coerce.number().int().positive(),
});

async function publish(request: Request, actor: { id: string }, id: string, url: URL) {
  const values = params.safeParse({
    kind: url.searchParams.get('kind'),
    action: url.searchParams.get('action'),
    version: request.headers.get('if-match'),
  });
  if (!values.success) return new Response(null, { status: 400 });
  const { kind, version, action } = values.data;
  const bytes = await readUpTo(request.body, AVATAR_MAX_BYTES);
  if (!bytes) return new Response(null, { status: 413 });
  if (action === 'remove' && bytes.length) return new Response(null, { status: 400 });
  const crop: unknown =
    action === 'save' ? JSON.parse(request.headers.get('x-image-crop') ?? '') : undefined;
  const saved = await setUniverseImage(actor, id, version, kind, bytes.length ? bytes : null, crop);
  return new Response(null, { status: saved ? 204 : 409 });
}
