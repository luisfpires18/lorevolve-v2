'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../ui/button';

const destinations = [
  ['', 'Overview'],
  ['/lore', 'Lore'],
  ['/changes', 'AI Changes'],
  ['/connections', 'MCP connections'],
  ['/settings', 'Universe settings'],
] as const;

function Navigation({ id, close }: { id: string; close?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Universe" className="flex flex-col gap-1">
      {destinations.map(([suffix, label]) => {
        const href = '/workspace/' + id + suffix;
        return (
          <Link
            href={href}
            key={href}
            onClick={close}
            aria-current={path === href ? 'page' : undefined}
            className="flex min-h-11 items-center rounded-control px-3 text-foreground no-underline hover:bg-surface aria-current:bg-highlight aria-current:text-primary aria-current:font-semibold"
          >
            {label}
          </Link>
        );
      })}
      <Link href="/workspace" onClick={close} className="link-row mt-4 border-t border-border px-3">
        Switch universe
      </Link>
    </nav>
  );
}

export function WorkspaceNavigation({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  return (
    <>
      <div className="mb-6 flex items-center gap-3 border-b border-border pb-4">
        <div className="hidden md:block">
          <Button
            variant="secondary"
            aria-expanded={!collapsed}
            aria-controls="sidebar"
            onClick={() => {
              setCollapsed(!collapsed);
            }}
          >
            {collapsed ? 'Show sidebar' : 'Hide sidebar'}
          </Button>
        </div>
        <div className="md:hidden">
          <Button
            variant="secondary"
            aria-haspopup="dialog"
            onClick={() => drawer.current?.showModal()}
          >
            Menu
          </Button>
        </div>
        <span className="min-w-0 truncate font-serif text-lg font-semibold">{name}</span>
      </div>
      <dialog
        ref={drawer}
        aria-label="Universe navigation"
        className="m-0 h-dvh max-h-dvh w-72 bg-background p-4 text-foreground backdrop:bg-foreground/30"
      >
        <div className="mb-6">
          <Button variant="secondary" onClick={close}>
            Close menu
          </Button>
        </div>
        <Navigation id={id} close={close} />
      </dialog>
      <div className="flex flex-1 items-start gap-8">
        <aside
          id="sidebar"
          className={
            collapsed ? 'hidden' : 'hidden w-56 shrink-0 border-r border-border pr-5 md:block'
          }
        >
          <Navigation id={id} />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
