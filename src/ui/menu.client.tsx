'use client';

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icon } from './icon';
import { Button } from './button';

// A button that shows and hides a panel of links and controls (a disclosure, not an
// ARIA menu: Tab moves through the panel like any other content). Escape, a click outside,
// focus leaving, or following a link closes it. The panel hangs from the bottom right of the
// nearest positioned ancestor, not from the button: the button may wrap to the left on a narrow
// screen, and the panel must stay on screen.
export function Menu({
  label,
  children,
  trigger,
}: {
  label: ReactNode;
  children: ReactNode;
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const panel = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, trigger]);
  return (
    <div ref={root} className="menu-disclosure">
      <Button
        ref={trigger}
        variant="menu"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="flex min-w-0 items-center gap-2">
          {label}
          <Icon path="m8 9 4-4 4 4m-8 6 4 4 4-4" />
        </span>
      </Button>
      <div
        id={panel}
        hidden={!open}
        onClick={(event) => {
          if (!(event.target as Element).closest('a')) return;
          setOpen(false);
          trigger.current?.focus();
        }}
        className="menu-panel absolute top-full right-0 z-10 mt-1 flex max-h-[75dvh] w-64 max-w-[calc(100vw-2rem)] flex-col overflow-y-auto rounded-control border border-border bg-surface p-1.5 shadow-overlay"
      >
        {children}
      </div>
    </div>
  );
}
