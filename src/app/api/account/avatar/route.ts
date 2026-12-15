// The signed-in user's own avatar. There is no user id in the URL: the account always comes
// from the session, so one account cannot read or change another's picture.
import { AVATAR_MAX_BYTES, type Actor } from '../../../../modules/account';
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

// A browser sends Origin with every POST, PATCH and DELETE, so another site cannot use this session.
const sameOrigin = (request: Request) =>
  request.headers.get('origin') === new URL(request.url).origin;

export async function GET(request: Request) {
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  const object = await readAvatar(
    actor,
    undefined,
    new URL(request.url).searchParams.has('original'),
  );
  if (!object) return answer(404, { code: 'NO_AVATAR' });
  return new Response(object.body, {
    headers: {
      'x-avatar-crop': object.customMetadata?.crop ?? '',
      'content-type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      // Opened directly, the response can run nothing and load nothing.
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}

// Keeps at most `limit` bytes, whatever length the request declared, so memory use is bounded.
// The rest of an oversized body is read and dropped: answering mid-body breaks some proxies.
async function readUpTo(body: ReadableStream<Uint8Array> | null, limit: number) {
  const bytes = new Uint8Array(limit);
  const reader = body?.getReader();
  let size = 0;
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    if (size + part.value.byteLength <= limit) bytes.set(part.value, size);
    size += part.value.byteLength;
  }
  return size > limit ? null : bytes.subarray(0, size);
}

// The request body is the file itself.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return answer(403, { code: 'FORBIDDEN' });
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  const bytes = await readUpTo(request.body, AVATAR_MAX_BYTES);
  if (!bytes) return REFUSED['too-large']();
  return save(actor, bytes, request);
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return answer(403, { code: 'FORBIDDEN' });
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  return save(actor, null, request);
}

async function save(actor: Actor, bytes: Uint8Array | null, request: Request) {
  const raw = request.headers.get('x-avatar-crop');
  let crop: unknown;
  try {
    if (raw !== null) crop = JSON.parse(raw);
  } catch {
    return REFUSED.invalid();
  }
  const version = request.headers.get('if-match') ?? undefined;
  const result = await setAvatar(actor, bytes, undefined, crop, version);
  if (!result.saved) return REFUSED[result.reason]();
  return answer(200, { code: 'SAVED', version: avatarVersion(result.key) });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return answer(403, { code: 'FORBIDDEN' });
  const actor = await getActor(request.headers);
  if (!actor) return answer(401, { code: 'UNAUTHORIZED' });
  return (await removeAvatar(actor)) ? answer(200, { code: 'REMOVED' }) : REFUSED.conflict();
}
