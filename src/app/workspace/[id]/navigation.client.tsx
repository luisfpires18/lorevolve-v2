'use client';

import Image from 'next/image';
import { UniversePicture, type Identity } from '../universe-picture.client';
import { useLocation } from './_collection/context';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useHydrated } from '../../../ui/use-hydrated';
import { Button } from '../../../ui/button';
import { destinations, collectionPaths } from './destinations';
import { Icon } from '../../../ui/icon';

function sectionHash(route: string) {
  const section = route.split('/')[0];
  if (section === 'type' || section === 'types' || section === 'new-type') return '#types';
  if (section === 'trash' || section === 'restore') return '#trash';
  return '';
}

function Navigation({ universe, close }: { universe: Identity; close?: () => void }) {
  const base = '/workspace/' + universe.id;
  const path = usePathname();
  const route = useLocation();
  const collection =
    Object.values(collectionPaths).find((suffix) => path === base + suffix) ?? collectionPaths.lore;
  const browsing = path === base + collection;
  const current = browsing ? path + sectionHash(route) : path;
  return (
    <nav aria-label="Universe" className="flex flex-col gap-1">
      <Link
        href="/workspace"
        onClick={close}
        title={universe.name}
        aria-label={'Switch universe, ' + universe.name}
        className="mb-5 flex min-h-11 items-center gap-3 rounded-control px-1 py-1 text-foreground no-underline hover:bg-highlight hover:text-primary"
      >
        <span className="size-11 shrink-0 overflow-hidden rounded-control">
          <UniversePicture universe={universe} />
        </span>
        <span className="line-clamp-3 min-w-0 flex-1 font-serif font-semibold leading-5 wrap-anywhere">
          {universe.name}
        </span>
        <Icon path="m7 9 5-5 5 5m-10 6 5 5 5-5" />
      </Link>
      {destinations.map(([suffix, label, icon]) => {
        const target = suffix.replace('/lore#', collection + '#');
        const active = current === base + target;
        const hash =
          browsing && target.startsWith(collection)
            ? target.slice(collection.length) || '#catalogue'
            : '';
        const Item = hash ? 'a' : Link;
        return (
          <div key={suffix}>
            {suffix === '/changes' && (
              <p className="mt-6 mb-2 px-3 text-sm font-semibold tracking-widest text-muted uppercase">
                Manage
              </p>
            )}
            <Item
              href={hash || base + suffix}
              onClick={close}
              aria-current={active ? 'page' : undefined}
              className="flex min-h-11 items-center gap-3 rounded-control border-0 px-3 font-medium text-foreground no-underline transition-control hover:bg-highlight hover:text-primary aria-[current=page]:bg-highlight aria-[current=page]:text-primary aria-[current=page]:font-semibold"
            >
              <Icon path={icon} />
              {label}
            </Item>
          </div>
        );
      })}
    </nav>
  );
}

function MobileNavigation({ universe }: { universe: Identity }) {
  const hydrated = useHydrated();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  useEffect(() => {
    const wide = matchMedia('(min-width: 64rem)');
    function closeOnDesktop() {
      if (wide.matches) drawer.current?.close();
    }
    wide.addEventListener('change', closeOnDesktop);
    return () => {
      wide.removeEventListener('change', closeOnDesktop);
    };
  }, []);
  return (
    <>
      <div className="flex min-h-15 items-center gap-1 bg-rail pr-16 pl-1 lg:hidden">
        <Button
          variant="swatch"
          aria-label="Menu"
          disabled={!hydrated}
          aria-haspopup="dialog"
          onClick={() => drawer.current?.showModal()}
        >
          <Icon path="M3 6h18M3 12h18M3 18h18" />
        </Button>
        <Link
          href="/workspace"
          aria-label={'Switch universe, ' + universe.name}
          className="link-row min-w-0 gap-2 font-serif font-semibold text-foreground no-underline hover:text-primary"
        >
          <span className="truncate">{universe.name}</span>
          <Icon path="m7 10 5 5 5-5" />
        </Link>
      </div>
      <dialog
        ref={drawer}
        aria-label="Universe navigation"
        className="m-0 h-dvh max-h-dvh w-72 bg-rail p-4 text-foreground backdrop:bg-foreground/30"
      >
        <div className="mb-6 flex items-center justify-between">
          <Brand />
          <Button variant="swatch" onClick={close} aria-label="Close menu">
            <Icon path="m6 6 12 12M6 18 18 6" />
          </Button>
        </div>
        <Navigation universe={universe} close={close} />
      </dialog>
    </>
  );
}

function Brand() {
  return (
    <Link
      href="/workspace"
      className="link-row gap-2 font-serif text-xl font-semibold text-foreground no-underline hover:text-primary"
    >
      <Image src="/brand-mark.png" unoptimized width={36} height={36} alt="" />
      LorEvolve
    </Link>
  );
}

export function WorkspaceNavigation({
  universe,
  children,
}: {
  universe: Identity;
  children: ReactNode;
}) {
  const hydrated = useHydrated();
  const [collapsed, setCollapsed] = useState(false);
  const toggle = collapsed ? 'Show sidebar' : 'Hide sidebar';
  const overview = usePathname() === '/workspace/' + universe.id;
  return (
    <div className="universe-workspace flex flex-1 flex-col lg:flex-row" data-collapsed={collapsed}>
      <aside className="workspace-rail sticky top-0 hidden h-dvh shrink-0 flex-col bg-rail lg:flex">
        <div className="flex items-center justify-between px-2 py-4">
          {!collapsed && (
            <div className="pl-2">
              <Brand />
            </div>
          )}
          <Button
            variant="swatch"
            title={toggle}
            disabled={!hydrated}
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
        <div id="sidebar" hidden={collapsed} className="overflow-y-auto px-4 pt-2 pb-5">
          <Navigation universe={universe} />
        </div>
      </aside>
      <MobileNavigation universe={universe} />
      <div
        id="universe-content"
        tabIndex={-1}
        className="relative isolate min-w-0 flex-1 px-4 py-4 sm:px-6 lg:py-6 xl:px-8"
      >
        {!overview && universe.coverKey && (
          <div className="workspace-atmosphere pointer-events-none absolute inset-x-0 top-0 -z-10 h-64">
            <UniversePicture universe={universe} cover />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
