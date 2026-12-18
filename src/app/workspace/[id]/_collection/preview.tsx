import { useCollection } from './context';
import { useEffect, useRef, useEffectEvent } from 'react';
import { Icon } from '../../../../ui/icon';
import { Button } from '../../../../ui/button';
import type { Entry } from '../../../../modules/lore';
import { EntryDetails } from './profile';
import { Dialog } from '@/ui/dialog.client';

interface Props {
  entry: Entry;
  close: () => void;
  position: number;
  total: number;
  remember: (id: string) => void;
  step: (delta: number) => void;
}

export function Preview({ entry, close, step, total, position, remember }: Props) {
  const { labels } = useCollection();
  const ref = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    dismiss.current?.focus({ preventScroll: true });
  }, []);
  const rememberCurrent = useEffectEvent(() => {
    remember(entry.id);
  });
  useEffect(() => {
    rememberCurrent();
    if (ref.current) ref.current.scrollTop = 0;
  }, [entry.id]);
  return (
    <Dialog
      ref={ref}
      size="wide"
      onKeyDown={(event) => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === 'ArrowRight') step(1);
        if (event.key === 'ArrowLeft') step(-1);
      }}
      title="Quick preview"
      closeLabel="Close preview"
      closeRef={dismiss}
      onClose={close}
      tools={
        <>
          <span className="mr-auto text-sm text-muted tabular-nums sm:mr-3" role="status">
            {position + 1} of {total}
          </span>
          {total > 1 &&
            ([-1, 1] as const).map((delta) => {
              const label = (delta === -1 ? 'Previous ' : 'Next ') + labels.single;
              return (
                <Button
                  key={delta}
                  variant="swatch"
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    step(delta);
                  }}
                >
                  <Icon path={delta === -1 ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
                </Button>
              );
            })}
        </>
      }
    >
      <EntryDetails key={entry.id} entry={entry} compact />
    </Dialog>
  );
}
