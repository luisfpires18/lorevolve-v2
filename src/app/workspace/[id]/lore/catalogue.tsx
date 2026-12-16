import { useState } from 'react';
import { query, type Entry, type Query } from '../../../../modules/lore';
import { Icon } from '../../../../ui/icon';
import { NewLink, ViewSwitch } from '../../../../ui/collection';
import { usePreference } from '../../../../ui/use-preference';
import { Button } from '../../../../ui/button';
import { Checkbox } from '../../../../ui/checkbox';
import { Results } from '../../../../ui/results';
import { Notice } from '../../../../ui/notice';
import { useLore } from './context';
import { Summary } from './summary';
import { Preview, reveal } from './preview';
import { Removal } from './removal';
import { LoreHeader } from './tabs';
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
  const { remember } = useLore();
  const [active, setActive] = useState('');
  const [recent, setRecent] = useState('');
  const position = entries.findIndex((item) => item.id === active);
  const preview = entries[position];
  if (active && !preview) setActive('');
  function show(id: string) {
    setActive(id);
    setRecent(id);
    remember(id);
    reveal(id);
  }
  function close() {
    setActive('');
    reveal(active, true);
  }
  const [selected, setSelected] = useState<string[]>([]);
  const items = entries.filter((item) => selected.includes(item.id));
  return (
    <>
      {items.length > 0 && (
        <Removal key={items.map((e) => e.id).join()} destination="catalogue" items={items} />
      )}
      <div
        className={
          preview ? 'grid items-start gap-6 min-[56rem]:grid-cols-[minmax(0,1fr)_21rem]' : 'min-w-0'
        }
      >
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
                aria-pressed={entry.id === active}
                id={'preview-' + entry.id}
                onClick={() => {
                  if (entry.id === active) close();
                  else show(entry.id);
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
      </div>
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
    <LoreHeader route="catalogue" total={total}>
      {total > 0 && (
        <Button
          variant="quiet"
          aria-pressed={selecting}
          title={selecting ? 'Cancel selection' : 'Select entries'}
          onClick={() => {
            setSelecting(!selecting);
          }}
        >
          <span className="sm:hidden">
            <Icon path="M4 5h16v15H4zM8 12l3 3 6-7" />
          </span>
          <span className="max-sm:sr-only">
            {selecting ? 'Cancel selection' : 'Select entries'}
          </span>
        </Button>
      )}
      <NewLink href={hasTypes ? '#new-entry' : '#new-type'}>
        {hasTypes ? 'New entry' : 'New type'}
      </NewLink>
    </LoreHeader>
  );
}
function emptyMessage(hasTypes: boolean, entries: Entry[]) {
  if (!hasTypes) return 'Create a type such as Rune or Profession to start your collection.';
  if (!entries.some((entry) => !entry.trashed))
    return 'No entries yet. Choose New entry to start writing.';
  return 'No matching entries. Try another search or reset your filters.';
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
        <p className="text-muted">{emptyMessage(hasTypes, state.entries)}</p>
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
