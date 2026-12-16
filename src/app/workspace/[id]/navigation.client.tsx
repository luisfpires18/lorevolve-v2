'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../ui/button';
import { Icon } from './icon';

const destinations = [
  ['', 'Overview', 'M3 10 12 3l9 7v11h-7v-7h-4v7H3z'],
  ['/lore', 'Lore', 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
  ['/changes', 'AI Changes', 'M4 5h16M4 12h8M4 19h6m4-2 2 2 5-6'],
  [
    '/connections',
    'MCP connections',
    'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  ],
  [
    '/settings',
    'Universe settings',
    'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m7 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
  ],
] as const;

function Navigation({ id, close }: { id: string; close?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Universe" className="flex flex-col gap-1">
      {destinations.map(([suffix, label, icon]) => {
        const href = '/workspace/' + id + suffix;
        return (
          <Link
            href={href}
            key={href}
            onClick={close}
            aria-current={path === href ? 'page' : undefined}
            className="flex min-h-11 items-center gap-3 rounded-control border-0 px-3 text-sm text-foreground no-underline hover:bg-background aria-[current=page]:bg-highlight aria-[current=page]:text-primary aria-[current=page]:font-semibold"
          >
            <Icon path={icon} />
            {label}
          </Link>
        );
      })}
      <Link
        href="/workspace"
        onClick={close}
        className="link-row mt-5 gap-3 px-3 text-sm no-underline hover:underline"
      >
        <Icon path="M3 8h18l-5-5m5 13H3l5 5" />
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
  const toggle = collapsed ? 'Show sidebar' : 'Hide sidebar';
  return (
    <div className="universe-workspace flex flex-1 flex-col lg:flex-row">
      <aside
        className={
          collapsed
            ? 'hidden bg-surface px-2 py-6 lg:block'
            : 'hidden w-60 shrink-0 bg-surface p-3 pt-6 lg:block'
        }
      >
        <div className="flex items-center justify-between gap-1">
          {!collapsed && (
            <span
              title={name}
              className="min-w-0 line-clamp-2 pl-3 font-serif font-semibold wrap-anywhere"
            >
              {name}
            </span>
          )}
          <Button
            variant="swatch"
            title={toggle}
            aria-label={toggle}
            aria-expanded={!collapsed}
            aria-controls="sidebar"
            onClick={() => {
              setCollapsed(!collapsed);
            }}
          >
            <Icon path="M3 4h18v16H3zM9 4v16" />
          </Button>
        </div>
        <div id="sidebar" hidden={collapsed} className="mt-4">
          <Navigation id={id} />
        </div>
      </aside>
      <div className="flex items-center gap-2 px-3 pt-2 sm:px-5 lg:hidden">
        <Button
          variant="swatch"
          aria-label="Menu"
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
        >
          <Icon path="M3 6h18M3 12h18M3 18h18" />
        </Button>
        <span className="min-w-0 truncate font-serif font-semibold">{name}</span>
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
      <div className="min-w-0 flex-1 px-4 pt-3 pb-8 sm:px-6 lg:py-6 xl:px-8">{children}</div>
    </div>
  );
}
