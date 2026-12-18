'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PICTURE_MAX_BYTES, ENTRY_MAX_BYTES } from '../media/limits';
import type { Crop } from '../media/crop';
import { ImageCropDialog, openPicture } from './image-crop.client';
import { Button } from './button';
import { Field } from './field';
import { Notice } from './notice';

interface Props {
  aspect?: number;
  kind: 'picture' | 'portrait' | 'icon' | 'cover';
  url: string | null;
  endpoint: string;
  version: number;
  children?: ReactNode;
  onSaved: (response: Response) => Promise<void> | void;
}

function cropAspect(kind: Props['kind'], aspect?: number) {
  return aspect ?? (kind === 'cover' ? 16 / 9 : 1);
}
function limit(kind: Props['kind']) {
  return kind === 'picture' || kind === 'portrait' ? ENTRY_MAX_BYTES : PICTURE_MAX_BYTES;
}
function formats(kind: Props['kind']) {
  return 'PNG, JPEG or WebP up to ' + String(limit(kind) / (1024 * 1024)) + ' MiB';
}
export function PictureHint({ kind }: { kind: Props['kind'] }) {
  return (
    <p className="text-sm text-muted text-pretty">
      {formats(kind)}. Image changes save immediately.
    </p>
  );
}
async function openDraft(url: string, kind: Props['kind'], file?: File) {
  if (file) {
    if (file.size > limit(kind)) throw new Error('Image exceeds upload limit.');
    return { picture: await openPicture(file), file, initial: null };
  }
  const source = new URL(url, window.location.origin);
  source.searchParams.set('source', '1');
  const response = await fetch(source, { cache: 'no-store' });
  if (!response.ok) throw new Error('Original unavailable.');
  const initial: unknown = JSON.parse(response.headers.get('x-image-crop') ?? 'null');
  return { picture: await openPicture(await response.blob()), file, initial };
}

export async function publish(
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

export function PictureEditor({ aspect, kind, url, endpoint, version, children, onSaved }: Props) {
  const [draft, setDraft] = useState<Awaited<ReturnType<typeof openDraft>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  // Removal disables the chooser until React commits the completed operation.
  useEffect(() => {
    if (busy || draft) return;
    trigger.current?.focus();
    trigger.current = null;
  }, [busy, draft]);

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
      setDraft(await openDraft(url ?? '', kind, file));
    } catch {
      setError(
        file
          ? 'Could not open this image. Use ' + formats(kind) + '.'
          : 'Could not load the original. Try again or choose a replacement.',
      );
    } finally {
      setBusy(false);
    }
  }
  function close() {
    setDraft(null);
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
    <div
      className={
        url && (kind === 'picture' || kind === 'portrait')
          ? 'grid min-w-0 grid-cols-1 items-start gap-3 @min-[18rem]/picture:grid-cols-[auto_1fr] [&_p]:col-span-full'
          : 'flex min-w-0 flex-col items-start gap-3'
      }
    >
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
            variant="delete"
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
          aspect={cropAspect(kind, aspect)}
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
