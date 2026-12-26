import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { type Entry } from '../../../../modules/lore';
import { Icon } from '../../../../ui/icon';
import { NewLink, ViewSwitch } from '../../../../ui/collection';
import { usePreference } from '../../../../ui/use-preference';
import { Button } from '../../../../ui/button';
import { SelectRow } from '../../../../ui/checkbox';
import { Results } from '../../../../ui/results';
import { Notice } from '../../../../ui/notice';
import { type Criteria, type SearchProps, useCollection } from './context';
import { Summary } from './summary';
import { Preview } from './preview';
import { SelectionActions } from './removal';
import { CatalogueTitle } from './tabs';
import { Search } from './search';

import { Pagination, usePagination } from './pagination';

function Matches({
  index,
  results,
  offset,
  total,
  move,
  entries,
  list,
  selecting,
}: {
  index: number;
  results: RefObject<HTMLUListElement | null>;
  offset: number;
  total: number;
  move: (index: number) => void;
  entries: Entry[];
  list: boolean;
  selecting: boolean;
}) {
  const { remember, state } = useCollection();
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState('');

  const preview = open ? entries[index - offset] : undefined;
  const active = preview?.id;
  function show(index: number) {
    move(index);
    setOpen(true);
  }
  function rememberEntry(id: string) {
    setRecent(id);
    remember(id);
  }
  function close() {
    setOpen(false);
    if (!active) return;

    requestAnimationFrame(() => {
      const target = document.getElementById('preview-' + active);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    });
  }
  const [selected, setSelected] = useState<string[]>([]);
  const items = state.entries.filter((item) => !item.trashed && selected.includes(item.id));
  return (
    <>
      <SelectionActions items={items} destination="catalogue" />
      <Results catalogue={results} list={list}>
        {entries.map((entry, i) => (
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
                show(offset + i);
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
          position={index}
          total={total}
          step={(delta) => {
            show((index + delta + total) % total);
          }}
          remember={rememberEntry}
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
  if (!hasTypes)
    return (
      'Create a type such as ' +
      labels.examples +
      ' before adding your first ' +
      labels.single +
      '.'
    );
  if (!entries.some((entry) => !entry.trashed))
    return 'No ' + labels.plural + ' yet. Choose New ' + labels.single + ' to start writing.';
  return 'No matching ' + labels.plural + '. Try another search or reset your filters.';
}

export function Catalogue({ criteria, update }: SearchProps) {
  const collection = useCollection();
  const { state, domain, labels } = collection;
  const [selecting, setSelecting] = useState(false);
  const [view, setView] = usePreference(domain + ':layout');
  const { size, choice, results, controls } = usePagination(domain);
  const paging = useRef(false);
  const index = criteria.offset ?? 0;
  // Focus the first action during the page change, before a new keystroke can target a row.
  useLayoutEffect(() => {
    if (!paging.current) return;
    paging.current = false;
    const first = results.current?.querySelector<HTMLElement>('input[type=checkbox], button');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'nearest' });
  }, [index, results]);
  const { items, total, error, offset } = matches(collection, {
    ...criteria,
    limit: size,
    offset: Math.floor(index / size) * size,
  });
  function move(next: number) {
    update({ ...criteria, offset: next });
  }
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
          {choice}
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
          index={Math.min(index, total - 1)}
          results={results}
          offset={offset}
          total={total}
          move={move}
          selecting={selecting}
          entries={items}
          list={view === 'list'}
        />
      ) : (
        <div className="grid gap-1">
          {!hasTypes && <h2>No {labels.plural} yet</h2>}
          <p className="text-muted">{emptyMessage(hasTypes, state.entries, labels)}</p>
        </div>
      )}
      <Pagination
        controls={controls}
        total={total}
        offset={offset}
        size={size}
        move={(next) => {
          paging.current = true;
          move(next);
        }}
      />
    </>
  );
}
