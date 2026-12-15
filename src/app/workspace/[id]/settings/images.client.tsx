'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { AVATAR_MAX_BYTES } from '../../../../modules/account';
import { ImageCropDialog, openPicture } from '../../../../ui/image-crop.client';
import { Button } from '../../../../ui/button';
import { Field } from '../../../../ui/field';
import { Notice } from '../../../../ui/notice';
import type { Crop } from '../../../../media/crop';

interface Props {
  id: string;
  version: number;
  coverKey: string | null;
  iconKey: string | null;
}
type Kind = 'cover' | 'icon';

async function openDraft(url: string, file?: File) {
  if (file) {
    if (file.size > AVATAR_MAX_BYTES) throw new Error('Image exceeds 2 MiB.');
    return { picture: await openPicture(file), file, initial: null };
  }
  const response = await fetch(url + '?source=1', { cache: 'no-store' });
  if (!response.ok) throw new Error('Original unavailable.');
  const initial: unknown = JSON.parse(response.headers.get('x-image-crop') ?? 'null');
  return { picture: await openPicture(await response.blob()), file, initial };
}

async function save(props: Props, kind: Kind, file?: File, crop?: Crop) {
  const url =
    '/api/universe/' + props.id + '?kind=' + kind + '&action=' + (crop ? 'save' : 'remove');
  try {
    const headers = new Headers({ 'if-match': String(props.version) });
    if (crop) headers.set('x-image-crop', JSON.stringify(crop));
    const response = await fetch(url, { method: 'POST', headers, body: file });
    if (response.status === 409) return 'The universe changed. Reload before editing again.';
    if (!response.ok) return 'Could not save this image. Check the file and try again.';
    window.location.reload();
    return null;
  } catch {
    return 'Could not reach LorEvolve. Check your connection and retry.';
  }
}

function Editor({ props, kind }: { props: Props; kind: Kind }) {
  const key = props[`${kind}Key`];
  const url = '/api/universe/' + props.id + '/' + String(key);
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof openDraft>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.picture.url);
    },
    [draft],
  );

  async function edit(element: HTMLElement, file?: File) {
    trigger.current = element;
    setBusy(true);
    setError(null);
    try {
      setDraft(await openDraft(url, file));
    } catch {
      setError('Could not open this image. Use PNG, JPEG or WebP up to 2 MB.');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError(await save(props, kind));
    setBusy(false);
  }
  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      {key ? (
        <Image
          unoptimized
          src={url}
          alt={'Current ' + kind}
          width={kind === 'cover' ? 320 : 88}
          height={kind === 'cover' ? 180 : 88}
          className="max-w-full rounded-control border border-border object-cover"
        />
      ) : null}
      <Field
        label={(key ? 'Replace ' : 'Add ') + kind}
        type="file"
        name={kind}
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={(event) => {
          const element = event.currentTarget;
          const file = element.files?.[0];
          element.value = '';
          if (file) void edit(element, file);
        }}
      />
      {key ? (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={'Re-crop ' + kind}
            onClick={(event) => {
              void edit(event.currentTarget);
            }}
          >
            Re-crop
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            aria-label={'Remove ' + kind}
            onClick={() => {
              void remove();
            }}
          >
            Remove
          </Button>
        </div>
      ) : null}
      {busy ? <p role="status">Updating {kind}…</p> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {draft ? (
        <ImageCropDialog
          picture={draft.picture}
          aspect={kind === 'cover' ? 16 / 9 : 1}
          initial={draft.initial}
          onCancel={() => {
            setDraft(null);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
          onSave={(crop, report) => {
            report('Saving ' + kind);
            return save(props, kind, draft.file, crop);
          }}
        />
      ) : null}
    </div>
  );
}

export function UniverseImages(props: Props) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        PNG, JPEG or WebP up to 2 MB. Image changes save immediately.
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <Editor props={props} kind="cover" />
        <Editor props={props} kind="icon" />
      </div>
    </div>
  );
}
