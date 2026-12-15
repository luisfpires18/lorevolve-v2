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
  // A refused upload, shown under the file field.
  failure?: AuthFailure;
  // A removal that did not happen.
  removal?: AuthFailure;
  done?: string;
  attempt: number;
}

async function change(previous: State, data: FormData): Promise<State> {
  const next = { version: previous.version, attempt: previous.attempt + 1 };
  if (data.get('intent') === 'remove') {
    const failure = await deleteAvatar();
    return failure
      ? { ...next, removal: failure }
      : { ...next, version: null, done: 'Picture removed.' };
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

// The picture, or the first letter of the name when there is none or it cannot be loaded.
function Picture({ version, initial }: { version: string | null; initial: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (version && broken !== version) {
    return (
      <Image
        unoptimized
        key={version}
        src={`/api/account/avatar?v=${version}`}
        alt="Your picture"
        width={96}
        height={96}
        className="size-24 rounded-full border border-border object-cover"
        onError={() => {
          setBroken(version);
        }}
      />
    );
  }
  return (
    <>
      <span
        aria-hidden="true"
        className="flex size-24 items-center justify-center rounded-full border border-border bg-surface text-2xl font-semibold"
      >
        {Array.from(initial.trim())[0]?.toUpperCase()}
      </span>
      {version ? (
        <p className="text-sm text-muted">
          Your picture could not be loaded. Reload the page, or upload it again.
        </p>
      ) : null}
    </>
  );
}

// The account's picture with upload, replace and remove.
export function AvatarForm({ version, initial }: { version: string | null; initial: string }) {
  const [state, action] = useActionState(change, { version, attempt: 0 });
  return (
    <div className="mt-6 flex flex-col gap-4">
      <Picture version={state.version} initial={initial} />
      {state.done ? (
        <Notice key={state.attempt} ref={focusOnMount}>
          {state.done}
        </Notice>
      ) : null}
      {state.removal ? (
        <Notice key={state.attempt} tone="error" ref={focusOnMount}>
          {authMessage(state.removal)}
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
