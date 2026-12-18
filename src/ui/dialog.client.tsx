'use client';
import { useId, type ReactNode, type RefObject } from 'react';
import { Button } from './button';
import { Icon } from './icon';

export function Dialog({
  ref,
  title,
  tools,
  size = 'default',
  onKeyDown,
  closeLabel,
  closeRef,
  children,
  onClose,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  tools?: ReactNode;
  size?: 'default' | 'wide';
  onKeyDown?: React.KeyboardEventHandler<HTMLDialogElement>;
  closeLabel?: string;
  closeRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
  onClose?: () => void;
}) {
  const id = useId();
  return (
    <dialog
      ref={ref}
      onKeyDown={onKeyDown}
      aria-labelledby={id}
      onClose={onClose}
      className={
        (size === 'wide' ? 'w-4xl wrap-anywhere ' : 'w-xl ') +
        'm-auto max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-control border border-border bg-surface p-4 text-foreground shadow-overlay backdrop:bg-scrim sm:p-6'
      }
    >
      <div
        className={
          tools
            ? 'sticky -top-4 z-10 -mt-4 mb-2 flex items-center gap-1 bg-surface pt-4 pb-2 sm:-top-6 sm:-mt-6 sm:pt-6'
            : 'mb-4 flex items-center justify-between gap-3'
        }
      >
        <h2
          className={
            (size === 'wide' && tools ? 'max-sm:sr-only ' : '') +
            'mr-auto font-sans text-lg font-semibold max-[23rem]:text-base'
          }
          id={id}
        >
          {title}
        </h2>
        {tools}
        <Button
          ref={closeRef}
          variant="swatch"
          aria-label={closeLabel ?? 'Close ' + title}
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
