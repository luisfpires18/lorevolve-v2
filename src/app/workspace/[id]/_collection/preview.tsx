import { useCollection } from './context';
import { useEffect, useRef } from 'react';
import { Icon } from '../../../../ui/icon';
import { Button } from '../../../../ui/button';
import type { Entry } from '../../../../modules/lore';
import { EntryDetails } from './profile';
import { Dialog } from '@/ui/dialog.client';

interface Props {
  entry: Entry;
  close: () => void;
  step?: (delta: number) => void;
}

export function Preview({ entry, close, step }: Props) {
  const { labels } = useCollection();
  const ref = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    dismiss.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [entry.id]);
  return (
    <Dialog
      ref={ref}
      title="Quick preview"
      closeLabel="Close preview"
      closeRef={dismiss}
      onClose={close}
      tools={
        step && (
          <>
            {([-1, 1] as const).map((delta) => {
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
        )
      }
    >
      <EntryDetails entry={entry} compact />
    </Dialog>
  );
}
