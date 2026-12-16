import { useState } from 'react';
import { type Entry } from '../../../../modules/lore';
import { Icon } from '../../../../ui/icon';
import { NewLink, ViewSwitch } from '../../../../ui/collection';
import { usePreference } from '../../../../ui/use-preference';
import { Button } from '../../../../ui/button';
import { SelectRow } from '../../../../ui/checkbox';
import { Results } from '../../../../ui/results';
import { Notice } from '../../../../ui/notice';
import { type Criteria, useCollection } from './context';
import { Summary } from './summary';
import { Preview } from './preview';
import { Removal } from './removal';
import { CatalogueTitle } from './tabs';
import { Search, type SearchProps } from './search';

function Matches({
  entries,
  list,
  selecting,
}: {
  entries: Entry[];
  list: boolean;
  selecting: boolean;
}) {
  const { remember } = useCollection();
  const [active, setActive] = useState('');
  const [recent, setRecent] = useState('');
  const position = entries.findIndex((item) => item.id === active);
  const preview = entries[position];
  if (active && !preview) setActive('');
  function show(id: string) {
    setActive(id);
    setRecent(id);
    remember(id);
  }
  function close() {
    setActive('');
    requestAnimationFrame(() => {
      const target = document.getElementById('preview-' + active);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    });
  }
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
            className={[
              '@container flex min-w-0 items-center gap-2 hover:bg-highlight max-md:[&_button]:scroll-mt-44',
              list ? 'py-0.5 px-2' : 'rounded-control bg-surface p-3',
              entry.id === active || selected.includes(entry.id)
                ? 'ring-2 ring-primary ring-inset'
                : entry.id === recent && !active
                  ? 'ring-1 ring-control-border ring-inset'
                  : '',
            ].join(' ')}
          >
            {selecting && (
              <SelectRow id={entry.id} selected={selected} update={setSelected}>
                {entry.name}
              </SelectRow>
            )}
            <Button
              variant="result"
              aria-haspopup="dialog"
              aria-pressed={entry.id === active}
              id={'preview-' + entry.id}
              onClick={() => {
                show(entry.id);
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
          close={close}
          step={
            entries.length > 1
              ? (delta) => {
                  const next = entries[(position + delta + entries.length) % entries.length];
                  if (next) show(next.id);
                }
              : undefined
          }
        />
      )}
    </>
  );
}

type Collection = ReturnType<typeof useCollection>;
function matches({ state, labels }: Collection, options: Criteria) {
  try {
    const { offset = 0, limit = 24 } = options;
    const page = labels.find(state, options);
    if (!offset || offset < page.total) return { ...page, offset, error: '' };
    // Removing the final item on the last page must leave a reachable page.
    const last = Math.max(0, Math.ceil(page.total / limit) - 1) * limit;
    return { ...labels.find(state, { ...options, offset: last }), offset: last, error: '' };
  } catch {
    return {
      items: [],
      offset: 0,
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
  const { labels } = useCollection();
  const select = selecting ? 'Cancel selection' : 'Select ' + labels.plural;
  return (
    <CatalogueTitle route="catalogue" total={total}>
      {total > 0 && (
        <Button
          variant="quiet"
          aria-pressed={selecting}
          title={select}
          onClick={() => {
            setSelecting(!selecting);
          }}
        >
          <span className="sm:hidden">
            <Icon path="M4 5h16v15H4zM8 12l3 3 6-7" />
          </span>
          <span className="max-sm:sr-only">{select}</span>
        </Button>
      )}
      <NewLink href={hasTypes ? '#new-entry' : '#new-type'}>
        {hasTypes ? 'New ' + labels.single : 'New type'}
      </NewLink>
    </CatalogueTitle>
  );
}
function emptyMessage(hasTypes: boolean, entries: Entry[], labels: Collection['labels']) {
  if (!hasTypes) return 'Create a type such as ' + labels.examples + ' to start your collection.';
  if (!entries.some((entry) => !entry.trashed))
    return 'No ' + labels.plural + ' yet. Choose New ' + labels.single + ' to start writing.';
  return 'No matching ' + labels.plural + '. Try another search or reset your filters.';
}

export function Catalogue({ criteria, update }: SearchProps) {
  const collection = useCollection();
  const { state, domain, labels } = collection;
  const [selecting, setSelecting] = useState(false);
  const [view, setView] = usePreference(domain + ':layout');
  const { limit: size = 24 } = criteria;
  const { items, total, error, offset } = matches(collection, { ...criteria, limit: size });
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
          criteria={{ ...criteria, limit: size }}
          update={(next) => {
            update({ ...next, offset: 0 });
          }}
        >
          <ViewSwitch
            list={view === 'list'}
            change={(list) => {
              setView(list ? 'list' : 'cards');
            }}
          />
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
        <p className="text-muted">{emptyMessage(hasTypes, state.entries, labels)}</p>
      )}
      {total > size && (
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
          <span role="status">
            Page {offset / size + 1} of {Math.ceil(total / size)}
          </span>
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
