import { useCollection } from './context';
import { useEffect, useRef } from 'react';
import { Icon } from '../../../../ui/icon';
import { Button } from '../../../../ui/button';
import type { Entry } from '../../../../modules/lore';
import { EntryDetails } from './profile';

export function reveal(id: string, focus = false) {
  requestAnimationFrame(() => {
    const target = document.getElementById('preview-' + id);
    if (focus) target?.focus({ preventScroll: true });
    if (focus || !document.querySelector('dialog:modal'))
      target?.scrollIntoView({ block: 'nearest' });
  });
}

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
    const dialog = ref.current;
    if (!dialog) return;
    const compact = matchMedia('(width < 56rem)');
    function display() {
      dialog?.close();
      if (compact.matches) dialog?.showModal();
      else dialog?.show();
      dismiss.current?.focus({ preventScroll: true });
    }
    display();
    compact.addEventListener('change', display);
    return () => {
      compact.removeEventListener('change', display);
      dialog.close();
    };
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [entry.id]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (
        event.key === 'Escape' &&
        event.target instanceof Element &&
        event.target.closest('#lore-page') &&
        !event.defaultPrevented &&
        !document.querySelector('dialog:modal')
      ) {
        event.preventDefault();
        close();
      }
    }
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('keydown', escape);
    };
  }, [close]);
  return (
    <dialog
      ref={ref}
      aria-label="Quick preview"
      onCancel={close}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[80dvh] w-full max-w-none overflow-auto overscroll-contain rounded-t-control bg-surface px-5 pb-5 text-foreground backdrop:bg-rail/60 min-[56rem]:sticky min-[56rem]:top-4 min-[56rem]:bottom-auto min-[56rem]:max-h-[calc(100dvh-2rem)] min-[56rem]:rounded-control"
    >
      <div className="sticky top-0 z-10 mb-3 flex items-center justify-between bg-surface py-2">
        <span className="font-semibold">Quick preview</span>
        <div className="flex">
          {step && (
            <>
              <Button
                variant="swatch"
                aria-label={'Previous ' + labels.single}
                title={'Previous ' + labels.single}
                onClick={() => {
                  step(-1);
                }}
              >
                <Icon path="m15 6-6 6 6 6" />
              </Button>
              <Button
                variant="swatch"
                aria-label={'Next ' + labels.single}
                title={'Next ' + labels.single}
                onClick={() => {
                  step(1);
                }}
              >
                <Icon path="m9 6 6 6-6 6" />
              </Button>
            </>
          )}
          <Button
            ref={dismiss}
            variant="swatch"
            aria-label="Close preview"
            title="Close preview"
            onClick={close}
          >
            <Icon path="m6 6 12 12M18 6 6 18" />
          </Button>
        </div>
      </div>
      <div className="grid gap-3">
        <EntryDetails entry={entry} compact />
      </div>
    </dialog>
  );
}
