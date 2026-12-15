'use client';

import Image from 'next/image';
import { useId, useRef, useState, useEffect, useSyncExternalStore } from 'react';
import {
  authMessage,
  AVATAR_MAX_BYTES,
  deleteAvatar,
  uploadAvatar,
  loadOriginal,
} from '../../modules/account';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { Button } from '../../ui/button';
import { ImageCropDialog, openPicture } from '../../ui/image-crop.client';
import { focusOnMount } from '../(auth)/form-state';

interface Draft {
  picture: Awaited<ReturnType<typeof openPicture>>;
  initial: unknown;
  source: File | string;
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
        className="size-24 shrink-0 rounded-full border border-border object-cover"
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
        className="flex size-24 shrink-0 items-center justify-center rounded-full border border-border bg-highlight font-serif text-2xl font-semibold text-primary"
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

// Avatar actions require their browser handlers. Avoid accepting clicks before hydration.
const subscribe = () => () => undefined;

export function AvatarForm({ version, initial }: { version: string | null; initial: string }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const hint = useId();
  const trigger = useRef<HTMLElement | null>(null);
  const [current, setCurrent] = useState(version);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.picture.url);
    },
    [draft],
  );

  async function edit(source: File | string) {
    setError('');
    setMessage('');
    if (typeof source !== 'string' && source.size > AVATAR_MAX_BYTES) {
      setError(authMessage({ code: 'TOO_LARGE', status: 413 }));
      return;
    }
    setBusy('Opening picture');
    try {
      const file =
        typeof source === 'string' ? await loadOriginal() : { blob: source, initial: null };
      const picture = await openPicture(file.blob);
      setDraft({ picture, source, initial: file.initial });
    } catch {
      setError(
        typeof source === 'string'
          ? 'Could not open your picture. Reload the page and try again.'
          : authMessage({ code: 'INVALID_IMAGE', status: 400 }),
      );
    } finally {
      setBusy('');
    }
  }

  // A native selection can finish while the page is still hydrating.
  function readSelection(input: HTMLInputElement | null) {
    const file = input?.files?.[0];
    if (!input || !file) return;
    trigger.current = input;
    input.value = '';
    void edit(file);
  }

  async function remove() {
    setBusy('Removing picture');
    setError('');
    setMessage('');
    const failure = await deleteAvatar();
    setBusy('');
    if (failure) setError(authMessage(failure));
    else {
      setCurrent(null);
      setMessage('Picture removed.');
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Picture version={current} initial={initial} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Field
              name="avatar"
              label={current ? 'Replace picture' : 'Add picture'}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!!busy}
              aria-describedby={hint}
              ref={readSelection}
              onChange={(event) => {
                readSelection(event.currentTarget);
              }}
            />
            {current ? (
              <>
                <Button
                  variant="secondary"
                  aria-label="Re-crop picture"
                  disabled={!hydrated || !!busy}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    void edit(current);
                  }}
                >
                  Re-crop
                </Button>
                <Button
                  variant="secondary"
                  aria-label="Remove picture"
                  disabled={!hydrated || !!busy}
                  onClick={() => {
                    void remove();
                  }}
                >
                  Remove
                </Button>
              </>
            ) : null}
          </div>
          <p className="mt-2 text-sm text-muted" id={hint}>
            PNG, JPEG or WebP up to 2 MB. Only you can see it.
          </p>
        </div>
      </div>
      {busy ? <p role="status">{busy}</p> : null}
      {message ? <Notice ref={focusOnMount}>{message}</Notice> : null}
      {error ? (
        <Notice tone="error" ref={focusOnMount}>
          {error}
        </Notice>
      ) : null}
      {draft ? (
        <ImageCropDialog
          picture={draft.picture}
          initial={draft.initial}
          aspect={1}
          onCancel={() => {
            setDraft(null);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
          onSave={async (crop, report) => {
            const result = await uploadAvatar(draft.source, crop, report);
            if (!('version' in result)) return authMessage(result);
            setCurrent(result.version);
            setDraft(null);
            setMessage('Picture updated.');
            return null;
          }}
        />
      ) : null}
    </div>
  );
}
