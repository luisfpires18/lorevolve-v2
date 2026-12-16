'use client';
import { useId, type ReactNode, type RefObject } from 'react';
import { Button } from './button';
import { Icon } from './icon';

export function Dialog({
  ref,
  title,
  children,
  onClose,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  children: ReactNode;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      className="m-auto max-h-[90dvh] w-xl max-w-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-control border border-border bg-surface p-4 text-foreground shadow-overlay backdrop:bg-scrim sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-sans text-lg font-semibold" id={id}>
          {title}
        </h2>
        <Button
          variant="swatch"
          aria-label={'Close ' + title}
          onClick={() => {
            ref.current?.close();
          }}
        >
          <Icon path="m6 6 12 12M6 18 18 6" />
        </Button>
      </div>
      {children}
    </dialog>
  );
}
