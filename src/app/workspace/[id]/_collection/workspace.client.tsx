'use client';
import type { LinkTarget } from '@/modules/faction';

import type { MentionSource } from '@/modules/universe';
import { useEffect, useRef, useState, useTransition } from 'react';
import type { Change, Lore, MentionTarget } from '../../../../modules/lore';
import { Button } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import {
  Context,
  useLocation,
  useCollection,
  type Snapshot,
  type Domain,
  type Criteria,
} from './context';
import { Tabs } from './tabs';
import { navigateAfterSave, useDraftConflict } from './draft';
import { Catalogue } from './catalogue';
import { EditEntry } from './entry';
import { EntryDetails } from './profile';
import { Restore, Trash } from './trash';
import { EditType, Types } from './types';

interface Props {
  domain: Domain;
  incoming: MentionSource[];
  endpoints: LinkTarget[];
  targets: MentionTarget[];
  state: Lore;
  version: number;
  universeId: string;
  save: (revision: number, changes: Change[]) => Promise<Snapshot>;
}

function DetailPage({ view, id }: { view: string; id?: string }) {
  const { state } = useCollection();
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
  criteria: Criteria;
  update: (criteria: Criteria) => void;
}) {
  const [view, id] = route.split('/');
  const { labels } = useCollection();
  if (!route) return <p role="status">Loading {labels.catalogue.toLowerCase()}…</p>;
  if (view === 'catalogue') return <Catalogue criteria={criteria} update={update} />;
  if (view === 'trash') return <Trash />;
  if (view === 'types') return <Types />;
  if (view === 'new-type') return <EditType parent={id} />;
  if (view === 'new-entry') return <EditEntry initialType={criteria.typeId} />;
  return <DetailPage view={view ?? ''} id={id} />;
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
      // The user may already have skipped the rail or focused a control in the new view.
      if (document.activeElement?.matches('#universe-content, a[href="#main"], #lore-page *'))
        return;
      window.scrollTo(0, y);
      const target = route === 'catalogue' ? document.getElementById(opener.current) : null;
      if (target) target.focus({ preventScroll: true });
      else if (location.hash) {
        const heading =
          document.querySelector<HTMLElement>('#lore-page [data-view-title]') ??
          document.querySelector<HTMLElement>('#lore-page h1');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      }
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

// An overview link opens a type subtree. Once opened, filters belong to
// this workspace so they survive entry navigation and the Back to lore link.
function useCatalogueQuery() {
  const hash = useLocation();
  const type = hash.startsWith('catalogue/') ? hash.slice(10) : '';
  const [criteria, update] = useState<Criteria>({});
  const [previous, setPrevious] = useState('');
  if (type !== previous) {
    setPrevious(type);
    if (type) update({ typeId: type });
  }
  return { route: type ? 'catalogue' : hash, criteria, update };
}

export function CollectionWorkspace({
  state,
  version,
  universeId,
  save,
  domain,
  targets,
  incoming,
  endpoints,
}: Props) {
  const [snapshot, setSnapshot] = useState<Snapshot>({ state, version, errors: [] });
  const { route, criteria, update } = useCatalogueQuery();
  const [busy, start] = useTransition();
  const { conflict, setConflictRoute, discarded, locked } = useDraftConflict(route, busy);
  const remember = useRestorePosition(route);
  const errors = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (snapshot.errors.length) errors.current?.focus();
  }, [snapshot.errors]);
  function submit(changes: Change[], destination: string) {
    if (locked) return;
    start(async () => {
      try {
        const result = await save(snapshot.version, changes);
        if (
          result.errors.length &&
          result.version !== snapshot.version &&
          /^(edit|new-type|new-entry|type|restore)\b/.test(route)
        ) {
          setConflictRoute(route);
          setSnapshot({ ...snapshot, errors: result.errors });
          return;
        }
        setSnapshot(result);
        if (!result.errors.length) navigateAfterSave(destination);
      } catch {
        setSnapshot({
          ...snapshot,
          errors: ['Could not save your changes. Check your connection and try again.'],
        });
      }
    });
  }
  if (discarded) return <p role="status">Loading latest version…</p>;
  return (
    <Context.Provider
      value={{
        ...snapshot,
        domain,
        incoming,
        endpoints,
        targets:
          domain !== 'lore' ? targets : snapshot.state.entries.filter((item) => !item.trashed),
        universeId,
        remember,
        busy: locked,
        onSaved: setSnapshot,
        save: submit,
      }}
    >
      <div
        className={
          route.startsWith('restore/')
            ? 'grid max-w-6xl gap-5 wrap-anywhere'
            : /^(entry|edit|new-entry|type|new-type)\b/.test(route)
              ? 'entry-page mx-auto grid w-full max-w-[68rem] gap-3 wrap-anywhere'
              : 'grid gap-5 wrap-anywhere'
        }
      >
        {route && !['catalogue', 'types', 'trash'].includes(route) && <Tabs route={route} />}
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
        {busy && <p role="status">Saving changes…</p>}
        <div className="@container grid min-w-0 gap-4 sm:gap-5" id="lore-page" key={route}>
          <Pages route={route} criteria={criteria} update={update} />
        </div>
      </div>
    </Context.Provider>
  );
}
