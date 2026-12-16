'use client';
import { TypeIcon } from './type-icon';
import Image from 'next/image';
import { useState } from 'react';
import type { Entry, Lore } from '../../../../modules/lore';
import { PictureEditor } from '../../../../ui/picture-editor.client';

type Props = { entry: Pick<Entry, 'id' | 'name' | 'image'>; universeId: string };
type Saved = { state: Lore; version: number; errors: string[] };

const pictureUrl = (id: string, image: string) => '/api/lore/' + id + '/' + image;

export function LoreImage({
  entry,
  universeId,
  original = false,
  type,
}: Props & { original?: boolean; type?: string }) {
  const [missing, setMissing] = useState<string | null>(null);
  if (!entry.image || entry.image === missing)
    return (
      <span
        aria-hidden="true"
        className="grid size-full place-items-center bg-highlight font-serif text-xl text-primary"
      >
        {type ? <TypeIcon name={type} /> : Array.from(entry.name.trim())[0]?.toLocaleUpperCase()}
      </span>
    );
  const url = pictureUrl(universeId, entry.image) + '?entry=' + entry.id;
  return (
    <Image
      unoptimized
      src={original ? url + '&source=1' : url}
      width={640}
      height={640}
      alt=""
      className={original ? 'h-auto max-h-[36rem] w-full object-contain' : 'size-full object-cover'}
      onError={() => {
        setMissing(entry.image);
      }}
    />
  );
}

export function LorePictureEditor({
  entry,
  universeId,
  version,
  onSaved,
}: Props & {
  version: number;
  onSaved: (result: Saved) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">
        PNG, JPEG or WebP up to 2 MB. Picture changes save immediately.
      </p>
      <PictureEditor
        kind="picture"
        url={entry.image ? pictureUrl(universeId, entry.image) + '?entry=' + entry.id : null}
        endpoint={pictureUrl(universeId, entry.id)}
        version={version}
        onSaved={async (response) => {
          const saved = await response.json<Saved>();
          onSaved({ ...saved, errors: [] });
        }}
      >
        {entry.image ? (
          <div className="size-24 overflow-hidden rounded-control border border-border">
            <LoreImage entry={entry} universeId={universeId} />
          </div>
        ) : null}
      </PictureEditor>
    </div>
  );
}
