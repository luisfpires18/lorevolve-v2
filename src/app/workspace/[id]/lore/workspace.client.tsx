'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import type { Change, Lore, Query } from '../../../../modules/lore';
import { Button } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import { Context, useLocation, useLore, type Snapshot } from './context';
import { Catalogue } from './catalogue';
import { EditEntry, EntryDetails } from './entry';
import { Restore, Trash } from './trash';
import { EditType, Types } from './types';

interface Props {
  state: Lore;
  version: number;
  universeId: string;
  save: (revision: number, changes: Change[]) => Promise<Snapshot>;
}

function DetailPage({ view, id }: { view: string; id?: string }) {
  const { state } = useLore();
  const entry = state.entries.find((item) => item.id === id);
  const type = state.types.find((item) => item.id === id);
  const item = entry ?? type;
  if (item?.trashed) return view === 'restore' ? <Restore item={item} /> : <h1>Record in Trash</h1>;
  if (type && view === 'type') return <EditType type={type} />;
  if (entry) {
    if (view === 'entry') return <EntryDetails entry={entry} />;
    if (view === 'edit') return <EditEntry entry={entry} />;
  }
  return <h1>This record is unavailable.</h1>;
}

function Pages({
  route,
  criteria,
  update,
}: {
  route: string;
  criteria: Query;
  update: (criteria: Query) => void;
}) {
  const [view, id] = route.split('/');
  if (!route) return <p role="status">Loading loreâ€¦</p>;
  if (view === 'catalogue') return <Catalogue criteria={criteria} update={update} />;
  if (view === 'trash') return <Trash />;
  if (view === 'types') return <Types />;
  if (view === 'new-type') return <EditType parent={id} />;
  if (view === 'new-entry') return <EditEntry initialType={criteria.typeId} />;
  return <DetailPage view={view ?? ''} id={id} />;
}

function Tabs({ route }: { route: string }) {
  const current = route.split('/')[0];
  return (
    <nav
      className="flex flex-wrap gap-1 border-b border-border text-sm font-medium"
      aria-label="Lore"
    >
      {['catalogue', 'types', 'trash'].map((view) => (
        <a
          key={view}
          className="link-row px-2 no-underline hover:bg-surface"
          href={'#' + view}
          aria-current={view === current ? 'page' : undefined}
        >
          {view === 'catalogue' && route !== 'catalogue'
            ? 'Back to lore'
            : view.charAt(0).toUpperCase() + view.slice(1)}
        </a>
      ))}
      {['types', 'trash', 'catalogue'].includes(route) && (
        <div className="ml-auto">
          <Button
            variant="swatch"
            aria-label="Refresh lore"
            title="Refresh lore"
            onClick={() => {
              location.reload();
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M20 5v5h-5M4 19v-5h5M4 10a8 8 0 0 1 15-2l1 2M20 14a8 8 0 0 1-15 2l-1-2" />
            </svg>
          </Button>
        </div>
      )}
    </nav>
  );
}

function useRestorePosition(route: string) {
  const positions = useRef(new Map<string, number>());
  const opener = useRef<string>('');
  useEffect(() => {
    if (!route) return;
    const positionsByRoute = positions.current;
    const y = positionsByRoute.get(route) ?? 0;
    // Browser history restoration and dialog teardown can reset focus during
    // the navigation task. Restore the opener after both have completed.
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, y);
      const target = route === 'catalogue' ? document.getElementById(opener.current) : null;
      if (target) target.focus({ preventScroll: true });
      else if (location.hash) document.getElementById('lore-page')?.focus({ preventScroll: true });
    });
    function capture() {
      positionsByRoute.set(route, window.scrollY);
    }
    window.addEventListener('scroll', capture);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', capture);
    };
  }, [route]);
  return (id: string) => {
    opener.current = 'preview-' + id;
  };
}

export function LoreWorkspace({ state, version, universeId, save }: Props) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ state, version, errors: [] });
  const [criteria, update] = useState<Query>({});
  const [busy, start] = useTransition();
  const [conflict, setConflict] = useState(false);
  const route = useLocation();
  const remember = useRestorePosition(route);
  const errors = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (snapshot.errors.length) errors.current?.focus();
  }, [snapshot.errors]);
  function submit(changes: Change[], destination: string) {
    if (busy || conflict) return;
    start(async () => {
      try {
        const result = await save(snapshot.version, changes);
        if (
          result.errors.length &&
          result.version !== snapshot.version &&
          /^(edit|new-type|new-entry|type|restore)\b/.test(route)
        ) {
          setConflict(true);
          setSnapshot({ ...snapshot, errors: result.errors });
          return;
        }
        setSnapshot(result);
        if (!result.errors.length) location.hash = destination;
      } catch {
        setSnapshot({
          ...snapshot,
          errors: ['Could not save your changes. Check your connection and try again.'],
        });
      }
    });
  }
  return (
    <Context.Provider
      value={{
        ...snapshot,
        universeId,
        remember,
        busy: busy || conflict,
        onSaved: setSnapshot,
        save: submit,
      }}
    >
      <div className="grid gap-5 wrap-anywhere">
        <Tabs route={route} />
        {snapshot.errors.length > 0 && (
          <Notice tone="error" ref={errors}>
            {snapshot.errors.join(' ')}
          </Notice>
        )}
        {conflict && (
          <div className="flex flex-wrap items-center gap-3">
            <p>Copy any unsaved text before reloading.</p>
            <Button
              variant="secondary"
              onClick={() => {
                location.reload();
              }}
            >
              Reload latest version
            </Button>
          </div>
        )}
        {busy && <p role="status">Saving changesâ€¦</p>}
        <div className="grid min-w-0 gap-5" id="lore-page" tabIndex={-1} key={route}>
          <Pages route={route} criteria={criteria} update={update} />
        </div>
      </div>
    </Context.Provider>
  );
}
