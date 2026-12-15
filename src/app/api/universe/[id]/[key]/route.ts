import { getActor } from '../../../../../modules/account/server';
import { readUniverseImage } from '../../../../../modules/universe/server';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const actor = await getActor(request.headers);
  const { id, key } = await context.params;
  const source = new URL(request.url).searchParams.get('source') === '1';
  const object = actor && (await readUniverseImage(actor, id, key, source));
  if (!object)
    return new Response(null, { status: 404, headers: { 'cache-control': 'private, no-store' } });
  return new Response(object.body, {
    headers: {
      'x-image-crop': object.customMetadata?.crop ?? '',
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}
