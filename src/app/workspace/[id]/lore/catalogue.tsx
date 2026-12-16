import { useEffect, useRef, useState } from 'react';
import { query, type Entry, type Query } from '../../../../modules/lore';
import { Icon } from '../icon';
import { Button, buttonClasses } from '../../../../ui/button';
import { Checkbox } from '../../../../ui/checkbox';
import { Results } from '../../../../ui/results';
import { Notice } from '../../../../ui/notice';
import { typePath, useLore, usePreference } from './context';
import { LoreImage } from './images.client';
import { EntryDetails } from './entry';
import { Removal } from './removal';
import { Tabs } from './tabs';
import { Search, type SearchProps } from './search';

function Summary({ entry, list }: { entry: Entry; list: boolean }) {
  const { state, universeId } = useLore();
  return (
    <>
      <span
        className={
          list
            ? 'size-11 shrink-0 overflow-hidden rounded-inner'
            : 'size-20 shrink-0 overflow-hidden rounded-control'
        }
      >
        <LoreImage entry={entry} universeId={universeId} />
      </span>
      <span
        className={
          list
            ? 'flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4'
            : 'grid min-w-0 flex-1 gap-1'
        }
      >
        <span className="line-clamp-2 font-serif text-base font-semibold">{entry.name}</span>
        <span className="line-clamp-2 text-sm font-normal text-muted">
          {typePath(state.types, entry.typeId)}
        </span>
      </span>
    </>
  );
}
function Preview({ entry, close }: { entry: Entry; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Quick preview"
      onCancel={close}
      className="fixed inset-y-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-background p-5 text-foreground backdrop:bg-foreground/30 sm:p-8"
    >
      <div className="grid gap-5">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <span className="text-sm font-semibold text-muted">Quick preview</span>
          <Button variant="secondary" onClick={close}>
            Close preview
          </Button>
        </div>
        <EntryDetails entry={entry} compact />
      </div>
    </dialog>
  );
}

function Matches({
  entries,
  list,
  selecting,
}: {
  entries: Entry[];
  list: boolean;
  selecting: boolean;
}) {
  const { remember } = useLore();
  const [preview, setPreview] = useState<Entry>();
  const [selected, setSelected] = useState<string[]>([]);
  const items = entries.filter((item) => selected.includes(item.id));
  return (
    <>
      {items.length > 0 && (
        <Removal key={items.map((e) => e.id).join()} destination="catalogue" items={items} />
      )}
      <Results list={list}>
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={
              list
                ? 'flex items-center gap-2 py-1 hover:bg-surface'
                : 'flex items-center gap-2 rounded-control bg-surface p-3 hover:bg-highlight'
            }
          >
            {selecting && (
              <Checkbox
                checked={selected.includes(entry.id)}
                onChange={(checked) => {
                  setSelected(
                    checked ? [...selected, entry.id] : selected.filter((id) => id !== entry.id),
                  );
                }}
              >
                <span className="sr-only">Select {entry.name}</span>
              </Checkbox>
            )}
            <Button
              variant="result"
              aria-haspopup="dialog"
              id={'preview-' + entry.id}
              onClick={() => {
                remember(entry.id);
                setPreview(entry);
              }}
            >
              <span className="sr-only">Preview </span>
              <Summary entry={entry} list={list} />
            </Button>
          </li>
        ))}
      </Results>
      {preview && (
        <Preview
          entry={preview}
          close={() => {
            setPreview(undefined);
            requestAnimationFrame(() =>
              document.getElementById('preview-' + preview.id)?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
    </>
  );
}

const size = 24;
function matches(state: Parameters<typeof query>[0], options: Query) {
  try {
    return { ...query(state, options), error: '' };
  } catch {
    return {
      items: [],
      total: 0,
      error: 'A filter no longer matches an available field. Reset filters to continue.',
    };
  }
}

function CatalogueHeader({
  total,
  hasTypes,
  selecting,
  setSelecting,
}: {
  total: number;
  hasTypes: boolean;
  selecting: boolean;
  setSelecting: (value: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:justify-start sm:gap-x-6">
      <h1 className="text-xl sm:text-2xl">
        Lore{' '}
        <span className="ml-1 font-sans text-base font-normal text-muted" role="status">
          {total}
        </span>
      </h1>
      <Tabs route="catalogue" />
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {total > 0 && (
          <Button
            variant="quiet"
            onClick={() => {
              setSelecting(!selecting);
            }}
          >
            {selecting ? 'Cancel selection' : 'Select entries'}
          </Button>
        )}
        <a
          href={hasTypes ? '#new-entry' : '#new-type'}
          className={buttonClasses('primary') + ' no-underline'}
        >
          {hasTypes ? 'New entry' : 'New type'}
        </a>
      </div>
    </div>
  );
}
export function Catalogue({ criteria, update }: SearchProps) {
  const { state } = useLore();
  const [selecting, setSelecting] = useState(false);
  const [view, setView] = usePreference('lore:layout');
  const { items, total, error } = matches(state, { ...criteria, limit: size });
  const offset = criteria.offset ?? 0;
  const hasTypes = state.types.some((t) => !t.trashed);
  return (
    <>
      <CatalogueHeader
        total={total}
        hasTypes={hasTypes}
        selecting={selecting}
        setSelecting={setSelecting}
      />
      {hasTypes && (
        <Search
          criteria={criteria}
          update={(next) => {
            update({ ...next, offset: 0 });
          }}
        >
          <div
            role="group"
            aria-label="Catalogue layout"
            className="flex items-center rounded-control bg-surface"
          >
            <Button
              variant="swatch"
              aria-label="Cards"
              title="Cards"
              aria-pressed={view !== 'list'}
              onClick={() => {
                setView('cards');
              }}
            >
              <Icon path="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
            </Button>
            <Button
              variant="swatch"
              aria-label="List"
              title="List"
              aria-pressed={view === 'list'}
              onClick={() => {
                setView('list');
              }}
            >
              <Icon path="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12" />
            </Button>
          </div>
        </Search>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {items.length ? (
        <Matches
          key={String(selecting)}
          selecting={selecting}
          entries={items}
          list={view === 'list'}
        />
      ) : (
        <p className="text-muted">
          {hasTypes
            ? 'No matching entries. Try another search or add an entry.'
            : 'Create a type such as Rune or Profession to start your collection.'}
        </p>
      )}
      {(total > size || offset > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            variant="secondary"
            disabled={!offset}
            onClick={() => {
              update({ ...criteria, offset: offset - size });
            }}
          >
            Previous
          </Button>
          <span>Page {offset / size + 1}</span>
          <Button
            variant="secondary"
            disabled={offset + size >= total}
            onClick={() => {
              update({ ...criteria, offset: offset + size });
            }}
          >
            Next
          </Button>
        </div>
      )}
    </>
  );
}
