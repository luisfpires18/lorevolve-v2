'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { frame, pixels, validCrop, type Crop, type Size } from '../media/crop';
import { Button } from './button';
import { Field } from './field';
import { Notice } from './notice';

interface Picture extends Size {
  url: string;
}

interface Props {
  picture: Picture;
  aspect: number;
  initial: unknown;
  roundPreview?: boolean;
  onCancel: () => void;
  onSave: (crop: Crop, report: (stage: string) => void) => Promise<string | null>;
}

/** Decode once and release the object URL when the dialog closes. */
export async function openPicture(blob: Blob): Promise<Picture> {
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    return { url: image.src, width: image.naturalWidth, height: image.naturalHeight };
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
}

const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
const middle = (crop: Crop) => ({ x: crop.x + crop.width / 2, y: crop.y + crop.height / 2 });

function viewBox(picture: Picture, crop: Crop) {
  const { left, top, width, height } = pixels(picture, crop);
  return [left, top, width, height].join(' ');
}

export function ImageCropDialog({
  picture,
  aspect,
  initial,
  onCancel,
  onSave,
  roundPreview = aspect === 1,
}: Props) {
  const centered = frame(picture, aspect);
  const [crop, setCrop] = useState(() => validCrop(picture, aspect, initial) ?? centered);
  const [zoom, setZoom] = useState(() => Math.min(4, Math.max(1, centered.width / crop.width)));
  const [busy, report] = useState('');
  const [error, setError] = useState<string | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const hint = useId();
  const box = viewBox(picture, crop);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
    };
  }, []);

  function pan(start: Crop, x: number, y: number) {
    const center = middle(start);
    setCrop(frame(picture, aspect, zoom, { x: center.x + x, y: center.y + y }));
  }

  async function save() {
    setError(null);
    try {
      setError(await onSave(crop, report));
    } catch {
      setError('Could not save your picture. Please try again.');
    } finally {
      report('');
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      aria-describedby={hint}
      className="m-auto w-full max-w-md rounded-control border border-border bg-background p-4 text-foreground backdrop:bg-background/75 sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="flex flex-col gap-4">
        <h2 id={title}>Crop picture</h2>
        <p id={hint} className="text-sm text-muted">
          Drag or use the arrow keys to move the picture. Tap a point to centre it.
        </p>
        <CropStage picture={picture} crop={crop} pan={pan} busy={busy} hint={hint} />
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <Field
              type="range"
              min={1}
              max={4}
              step={0.01}
              name="zoom"
              label="Zoom"
              value={zoom}
              disabled={!!busy}
              onChange={(event) => {
                const value = Number(event.target.value);
                setZoom(value);
                setCrop(frame(picture, aspect, value, middle(crop)));
              }}
            />
          </div>
          <svg
            role="img"
            aria-label="Crop preview"
            viewBox={box}
            className={
              roundPreview ? 'size-16 rounded-full bg-surface' : 'w-20 rounded-inner bg-surface'
            }
          >
            <image href={picture.url} width={picture.width} height={picture.height} />
          </svg>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className="grid grid-cols-2 gap-2 max-sm:[&>*:last-child]:col-span-2 sm:flex sm:flex-wrap sm:justify-end">
          <div className="grid sm:mr-auto">
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() => {
                setZoom(1);
                setCrop(centered);
              }}
            >
              Reset
            </Button>
          </div>
          <Button variant="secondary" disabled={!!busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button
            disabled={!!busy}
            onClick={() => {
              void save();
            }}
          >
            <span aria-live="polite">{busy || 'Save picture'}</span>
          </Button>
        </div>
      </div>
    </dialog>
  );
}

function CropStage({
  picture,
  crop,
  pan,
  busy,
  hint,
}: {
  picture: Picture;
  crop: Crop;
  pan: (start: Crop, x: number, y: number) => void;
  busy: string;
  hint: string;
}) {
  const drag = useRef<{ x: number; y: number; start: Crop } | null>(null);
  const box = viewBox(picture, crop);
  return (
    <svg
      role="application"
      aria-label="Move picture"
      aria-describedby={hint}
      tabIndex={0}
      viewBox={box}
      className="mx-auto w-full max-w-80 cursor-grab touch-none overflow-hidden rounded-inner bg-surface active:cursor-grabbing"
      onKeyDown={(event) => {
        const delta = arrows[event.key];
        if (!delta || busy) return;
        event.preventDefault();
        const step = event.shiftKey
          ? 1
          : Math.max(1, Math.round((crop.width * picture.width) / 24));
        pan(crop, (-delta[0] * step) / picture.width, (-delta[1] * step) / picture.height);
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || busy) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, start: crop };
      }}
      onPointerMove={(event) => {
        const from = drag.current;
        if (!from || !event.isPrimary || busy) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        pan(
          from.start,
          ((from.x - event.clientX) / bounds.width) * crop.width,
          ((from.y - event.clientY) / bounds.height) * crop.height,
        );
      }}
      onPointerUp={(event) => {
        const from = drag.current;
        if (!from || !event.isPrimary || busy) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (Math.hypot(event.clientX - from.x, event.clientY - from.y) < 3) {
          pan(
            from.start,
            ((from.x - bounds.left) / bounds.width - 0.5) * crop.width,
            ((from.y - bounds.top) / bounds.height - 0.5) * crop.height,
          );
        }
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <image href={picture.url} width={picture.width} height={picture.height} />
    </svg>
  );
}
