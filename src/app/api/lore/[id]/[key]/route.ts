import { z } from 'zod';
import { domainSchema } from '@/modules/universe';
import { getActor } from '../../../../../modules/account/server';
import { publishEntryPicture, readEntryPicture } from '../../../../../modules/universe/server';
import { pictureResponse } from '../../../../../media/response.server';
import { readUpTo } from '../../../../../media/read.server';
import { ENTRY_MAX_BYTES } from '../../../../../media/limits';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string; key: string }> };

export async function GET(request: Request, context: Context) {
  const actor = await getActor(request.headers);
  const { id, key } = await context.params;
  const search = new URL(request.url).searchParams;
  const source = search.get('source') === '1';
  const entryId = search.get('entry') ?? undefined;
  const domain = domainSchema.safeParse(search.get('domain') ?? 'lore');
  const object =
    actor && domain.success
      ? await readEntryPicture(actor, id, key, source, entryId, domain.data).catch(() => null)
      : null;
  return pictureResponse(object);
}

const params = z.object({
  id: z.uuid(),
  key: z.uuid(),
  domain: domainSchema,
  action: z.enum(['save', 'remove']),
  version: z.coerce.number().int().nonnegative(),
});
const fail = (status: number) => new Response(null, { status });

export async function POST(request: Request, context: Context) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin) return fail(403);
  const actor = await getActor(request.headers);
  if (!actor) return fail(401);
  const parsed = params.safeParse({
    ...(await context.params),
    domain: url.searchParams.get('domain') ?? 'lore',
    action: url.searchParams.get('action'),
    version: request.headers.get('if-match') ?? undefined,
  });
  if (!parsed.success) return fail(400);
  return publish(request, actor, parsed.data);
}

async function publish(request: Request, actor: { id: string }, values: z.infer<typeof params>) {
  const { id, key, action, version } = values;
  const bytes = await readUpTo(request.body, ENTRY_MAX_BYTES);
  if (!bytes) return fail(413);
  if (action === 'remove' && bytes.length) return fail(400);
  try {
    const crop: unknown =
      action === 'save' ? JSON.parse(request.headers.get('x-image-crop') ?? '') : undefined;
    const saved = await publishEntryPicture(
      actor,
      id,
      key,
      version,
      bytes.length ? bytes : null,
      crop,
      values.domain,
    );
    return saved
      ? Response.json(saved, { headers: { 'cache-control': 'private, no-store' } })
      : fail(409);
  } catch {
    return fail(400);
  }
}
