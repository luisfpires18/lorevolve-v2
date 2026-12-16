'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PICTURE_MAX_BYTES } from '../media/limits';
import type { Crop } from '../media/crop';
import { ImageCropDialog, openPicture } from './image-crop.client';
import { Button } from './button';
import { Field } from './field';
import { Notice } from './notice';

interface Props {
  kind: 'picture' | 'icon' | 'cover';
  url: string | null;
  endpoint: string;
  version: number;
  children?: ReactNode;
  onSaved: (response: Response) => Promise<void> | void;
}

async function openDraft(url: string, file?: File) {
  if (file) {
    if (file.size > PICTURE_MAX_BYTES) throw new Error('Image exceeds 2 MiB.');
    return { picture: await openPicture(file), file, initial: null };
  }
  const source = new URL(url, window.location.origin);
  source.searchParams.set('source', '1');
  const response = await fetch(source, { cache: 'no-store' });
  if (!response.ok) throw new Error('Original unavailable.');
  const initial: unknown = JSON.parse(response.headers.get('x-image-crop') ?? 'null');
  return { picture: await openPicture(await response.blob()), file, initial };
}

async function publish(
  endpoint: string,
  version: number,
  onSaved: Props['onSaved'],
  file?: File,
  crop?: Crop,
) {
  const url = new URL(endpoint, window.location.origin);
  url.searchParams.set('action', crop ? 'save' : 'remove');
  try {
    const headers = new Headers({ 'if-match': String(version) });
    if (crop) headers.set('x-image-crop', JSON.stringify(crop));
    const response = await fetch(url, { method: 'POST', headers, body: file });
    if (response.status === 409) return 'This record changed. Reload before editing again.';
    if (!response.ok) return 'Could not save this image. Check the file and try again.';
    await onSaved(response);
    return null;
  } catch {
    return 'Could not reach LorEvolve. Check your connection and retry.';
  }
}

export function PictureEditor({ kind, url, endpoint, version, children, onSaved }: Props) {
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof openDraft>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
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
      setDraft(await openDraft(url ?? '', file));
    } catch {
      setError(
        file
          ? 'Could not open this image. Use PNG, JPEG or WebP up to 2 MB.'
          : 'Could not load the original. Try again or choose a replacement.',
      );
    } finally {
      setBusy(false);
    }
  }
  function close() {
    setDraft(null);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  async function save(file?: File, crop?: Crop) {
    const issue = await publish(endpoint, version, onSaved, file, crop);
    if (!issue) close();
    return issue;
  }
  async function remove() {
    setBusy(true);
    trigger.current = chooser.current;
    setError(await save());
    setBusy(false);
  }
  return (
    <div className="flex min-w-0 flex-col items-start gap-3">
      {children}
      <Field
        label={(url ? 'Replace ' : 'Add ') + kind}
        ref={chooser}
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
      {url ? (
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
          roundPreview={kind === 'icon'}
          initial={draft.initial}
          onCancel={close}
          onSave={(crop, report) => {
            report('Saving ' + kind);
            return save(draft.file, crop);
          }}
        />
      ) : null}
    </div>
  );
}
