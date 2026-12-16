'use client';

import Image from 'next/image';
import { PictureEditor } from '../../../../ui/picture-editor.client';

interface Props {
  id: string;
  version: number;
  coverKey: string | null;
  iconKey: string | null;
}
type Kind = 'cover' | 'icon';

function Editor({ props, kind }: { props: Props; kind: Kind }) {
  const key = props[`${kind}Key`];
  const url = key ? '/api/universe/' + props.id + '/' + key : null;
  return (
    <PictureEditor
      kind={kind}
      url={url}
      endpoint={'/api/universe/' + props.id + '?kind=' + kind}
      version={props.version}
      onSaved={() => {
        window.location.reload();
      }}
    >
      {url ? (
        <Image
          unoptimized
          src={url}
          alt={'Current ' + kind}
          width={kind === 'cover' ? 320 : 88}
          height={kind === 'cover' ? 180 : 88}
          className="max-w-full rounded-control border border-border object-cover"
        />
      ) : null}
    </PictureEditor>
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
