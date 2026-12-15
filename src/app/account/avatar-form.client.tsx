'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';
import {
  authMessage,
  AVATAR_MAX_BYTES,
  deleteAvatar,
  uploadAvatar,
  type AuthFailure,
} from '../../modules/account';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { SubmitButton } from '../../ui/submit-button.client';
import { focusOnMount } from '../(auth)/form-state';

interface State {
  // Changes with the picture; null when there is none.
  version: string | null;
  failure?: AuthFailure;
  done?: string;
  attempt: number;
}

async function change(previous: State, data: FormData): Promise<State> {
  const next = { version: previous.version, attempt: previous.attempt + 1 };
  if (data.get('intent') === 'remove') {
    const failure = await deleteAvatar();
    return failure ? { ...next, failure } : { ...next, version: null, done: 'Picture removed.' };
  }
  const file = data.get('avatar');
  if (!(file instanceof File) || file.size === 0) {
    return { ...next, failure: { code: 'INVALID_IMAGE', status: 400 } };
  }
  // Checked again on the server; this saves sending a file that will be refused.
  if (file.size > AVATAR_MAX_BYTES) return { ...next, failure: { code: 'TOO_LARGE', status: 413 } };
  const result = await uploadAvatar(file);
  return 'version' in result
    ? { ...next, version: result.version, done: 'Picture updated.' }
    : { ...next, failure: result };
}

// The account's picture with upload, replace and remove. `initial` stands in when there is none
// or it cannot be loaded.
export function AvatarForm({ version, initial }: { version: string | null; initial: string }) {
  const [state, action] = useActionState(change, { version, attempt: 0 });
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className="mt-6 flex flex-col gap-4">
      {state.version && broken !== state.version ? (
        <Image
          unoptimized
          key={state.version}
          src={`/api/account/avatar?v=${state.version}`}
          alt="Your picture"
          width={96}
          height={96}
          className="size-24 rounded-full border border-border object-cover"
          onError={() => {
            setBroken(state.version);
          }}
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-24 items-center justify-center rounded-full border border-border bg-surface text-2xl font-semibold"
        >
          {initial.trim().charAt(0).toUpperCase()}
        </span>
      )}
      {state.done ? (
        <Notice key={state.attempt} ref={focusOnMount}>
          {state.done}
        </Notice>
      ) : null}
      <form action={action} className="flex flex-col gap-4">
        <Field
          name="avatar"
          label="Picture"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          required
          hint="PNG, JPEG or WebP, up to 2 MB. Only you can see it."
          error={state.failure ? authMessage(state.failure) : undefined}
        />
        <div>
          <SubmitButton pending="Uploading picture">
            {state.version ? 'Replace picture' : 'Upload picture'}
          </SubmitButton>
        </div>
      </form>
      {state.version ? (
        <form action={action}>
          <input type="hidden" name="intent" value="remove" />
          <SubmitButton variant="secondary" pending="Removing picture">
            Remove picture
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
