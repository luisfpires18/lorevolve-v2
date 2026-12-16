import { pictureResponse } from '../../../../../media/response.server';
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
  return pictureResponse(object);
}
