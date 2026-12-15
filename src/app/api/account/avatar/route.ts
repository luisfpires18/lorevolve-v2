// The signed-in user's own avatar. There is no user id in the URL: the account always comes
// from the session, so one account cannot read or change another's picture.
import { AVATAR_MAX_BYTES } from '../../../../modules/account';
import {
  avatarVersion,
  getActor,
  readAvatar,
  removeAvatar,
  setAvatar,
} from '../../../../modules/account/server';

export const dynamic = 'force-dynamic';

const answer = (status: number, body: { code: string; version?: string }) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const REFUSED = {
  invalid: answer.bind(null, 400, { code: 'INVALID_IMAGE' }),
  'too-large': answer.bind(null, 413, { code: 'TOO_LARGE' }),
  conflict: answer.bind(null, 409, { code: 'CONFLICT' }),
};

// A browser sends Origin with every POST and DELETE, so another site cannot use this session.
const sameOrigin = (request: Request) =>
  request.headers.get('origin') === new URL(request.url).origin;

export async function GET(request: Request) {
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  const object = await readAvatar(actor);
  if (!object) return answer(404, { code: 'NO_AVATAR' });
  return new Response(object.body, {
    headers: {
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      // Opened directly, the response can run nothing and load nothing.
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return answer(403, { code: 'FORBIDDEN' });
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  // Refuse an oversized body before reading it. The form adds a little around the file.
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > AVATAR_MAX_BYTES + 4096) return REFUSED['too-large']();
  const form = await request.formData().catch(() => null);
  const file = form?.get('avatar');
  if (!(file instanceof File)) return REFUSED.invalid();
  const result = await setAvatar(actor, new Uint8Array(await file.arrayBuffer()));
  if (!result.saved) return REFUSED[result.reason]();
  return answer(200, { code: 'SAVED', version: avatarVersion(result.key) });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return answer(403, { code: 'FORBIDDEN' });
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  await removeAvatar(actor);
  return answer(200, { code: 'REMOVED' });
}
