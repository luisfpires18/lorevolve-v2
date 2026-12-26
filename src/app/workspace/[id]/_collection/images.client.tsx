'use client';
import { useCollection, type Domain } from './context';
import { TypeIcon } from './type-icon';
import Image from 'next/image';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog.client';
import { Icon } from '@/ui/icon';
import { useState, useRef } from 'react';
import type { Entry, Lore } from '../../../../modules/lore';
import { PictureEditor, PictureHint } from '../../../../ui/picture-editor.client';

type Props = { entry: Pick<Entry, 'id' | 'name' | 'image'>; universeId: string };
type Saved = { state: Lore; version: number; errors: string[] };

const pictureUrl = (id: string, image: string, domain: Domain) =>
  '/api/lore/' + id + '/' + image + '?domain=' + domain;

export function EntryImage({
  domain,
  entry,
  universeId,
  original = false,
  type,
}: Props & { domain: Domain; original?: boolean; type?: string }) {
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
  const url = pictureUrl(universeId, entry.image, domain) + '&entry=' + entry.id;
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

const dimensions = {
  editor: [
    '@min-[18rem]/picture:row-span-2 size-20 @min-[20rem]/picture:size-24',
    '@min-[18rem]/picture:row-span-2 w-24 aspect-video',
  ],
  row: ['size-11', 'w-16 aspect-video'],
  restore: ['size-20', 'w-24 aspect-video'],
} as const;
export function EntryThumbnail({
  entry,
  size,
  type,
}: {
  entry: Props['entry'];
  size: keyof typeof dimensions;
  type?: string;
}) {
  const { domain, labels, universeId } = useCollection();
  const [standard, wide] = dimensions[size];
  return (
    <span
      className={
        'shrink-0 overflow-hidden rounded-control ' +
        (labels.landscape && entry.image ? wide : standard)
      }
    >
      <EntryImage domain={domain} entry={entry} universeId={universeId} type={type} />
    </span>
  );
}

export function EntryPictureEditor({
  entry,
  universeId,
  version,
  onSaved,
}: Props & {
  version: number;
  onSaved: (result: Saved) => void;
}) {
  const { labels, domain } = useCollection();
  return (
    <div className="@container/picture space-y-2">
      <PictureHint kind={labels.picture} />
      <PictureEditor
        aspect={labels.landscape ? 16 / 9 : 1}
        kind={labels.picture}
        url={
          entry.image ? pictureUrl(universeId, entry.image, domain) + '&entry=' + entry.id : null
        }
        endpoint={pictureUrl(universeId, entry.id, domain)}
        version={version}
        onSaved={async (response) => {
          const saved = await response.json<Saved>();
          onSaved({ ...saved, errors: [] });
        }}
      >
        {entry.image ? <EntryThumbnail entry={entry} size="editor" /> : null}
      </PictureEditor>
    </div>
  );
}

export function Artwork({ entry, universeId }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [viewing, setViewing] = useState(false);
  const { domain, labels } = useCollection();
  const image = <EntryImage domain={domain} entry={entry} universeId={universeId} original />;
  return (
    <>
      <Button
        variant="artwork"
        aria-label={'Enlarge ' + labels.picture}
        aria-haspopup="dialog"
        onClick={() => {
          setViewing(true);
          dialog.current?.showModal();
        }}
      >
        {image}
        <span className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-control bg-surface text-foreground group-hover:text-primary">
          <Icon path="M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7" />
        </span>
      </Button>
      <Dialog
        title={entry.name}
        ref={dialog}
        size="wide"
        onClose={() => {
          setViewing(false);
        }}
      >
        {viewing && <div className="[&_img]:max-h-[72dvh]">{image}</div>}
      </Dialog>
    </>
  );
}
