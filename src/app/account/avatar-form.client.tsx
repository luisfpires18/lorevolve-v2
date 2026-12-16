'use client';

import { usePicture } from './accent-settings.client';
import { useHydrated } from '../../ui/use-hydrated';
import { AccountPicture } from './account-picture.client';
import { useId, useRef, useState, useEffect, type ReactNode } from 'react';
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

export function AvatarForm({ initial, children }: { initial: string; children: ReactNode }) {
  const hydrated = useHydrated();
  const hint = useId();
  const trigger = useRef<HTMLElement | null>(null);
  const [current, setCurrent] = usePicture();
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
    <div className="relative flex min-w-0 flex-col items-center gap-3 px-4 pb-7 text-center">
      <div className="relative grid justify-items-center">
        <AccountPicture name={initial} />
        <div className="absolute top-21 left-1/2 ml-5">
          <Field
            name="avatar"
            fileIcon="M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0"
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
        </div>
      </div>
      <p className="sr-only" id={hint}>
        PNG, JPEG or WebP up to 2 MB. Only you can see it.
      </p>
      {children}
      {current ? (
        <div className="flex flex-wrap justify-center gap-x-1">
          <Button
            variant="quiet"
            disabled={!hydrated || !!busy}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              void edit(current);
            }}
          >
            Re-crop<span className="sr-only"> picture</span>
          </Button>
          <Button
            variant="quiet"
            disabled={!hydrated || !!busy}
            onClick={() => {
              void remove();
            }}
          >
            Remove picture
          </Button>
        </div>
      ) : null}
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
