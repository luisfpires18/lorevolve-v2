import Link from 'next/link';
import { query, type Entry, type Lore } from '../../../modules/lore';
import { ButtonLink } from '../../../ui/button';
import { Icon } from '../../../ui/icon';
import { EntryImage } from './_collection/images.client';
import { TypeIcon } from './_collection/type-icon';

// Match catalogue scope, including each subtype in its ancestors' totals.
function branches(state: Lore) {
  const types = new Map(state.types.filter((t) => !t.trashed).map((t) => [t.id, t]));
  const totals = new Map<string, number>();
  for (const entry of state.entries) {
    if (!entry.trashed) totals.set(entry.typeId, (totals.get(entry.typeId) ?? 0) + 1);
  }
  const counts = new Map(totals);
  for (const [id, count] of totals) {
    let parent = types.get(id)?.parentId;
    let depth = types.size;
    while (parent && depth-- > 0) {
      counts.set(parent, (counts.get(parent) ?? 0) + count);
      parent = types.get(parent)?.parentId;
    }
  }
  return [...types.values()]
    .map(({ id, name }) => ({ id, name, count: counts.get(id) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'en'));
}

function excerpt(entry: Entry, names: Map<string, string>) {
  let text = '';
  for (const span of entry.description) {
    text += 'text' in span ? span.text : (names.get(span.mention) ?? 'Unavailable entry');
    if (text.length > 150) return Array.from(text).slice(0, 150).join('') + '…';
  }
  return text;
}

function EntryLinks({
  state,
  items,
  universeId,
}: {
  state: Lore;
  items: Entry[];
  universeId: string;
}) {
  const types = new Map(state.types.map((t) => [t.id, t.name]));
  const names = new Map(state.entries.filter((e) => !e.trashed).map((e) => [e.id, e.name]));
  return (
    <ul className="divide-y divide-border">
      {items.map((entry) => {
        const { id, image, name } = entry;
        const type = types.get(entry.typeId) ?? '';
        return (
          <li key={id}>
            <Link
              href={'/workspace/' + universeId + '/lore#entry/' + id}
              className="flex items-center gap-3 rounded-control py-3 pr-1 text-foreground no-underline hover:bg-highlight hover:text-primary sm:gap-4"
            >
              <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-control bg-highlight text-primary">
                {image ? (
                  <EntryImage domain="lore" entry={{ id, image, name }} universeId={universeId} />
                ) : (
                  <TypeIcon name={type} />
                )}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere">
                <span className="line-clamp-2 font-serif font-semibold">{name}</span>
                <span className="mt-0.5 line-clamp-2 text-sm text-muted sm:line-clamp-1">
                  {excerpt(entry, names) || type}
                </span>
              </span>
              <Icon path="m10 8 4 4-4 4" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function LoreIndex({ state, universeId }: { state: Lore; universeId: string }) {
  const base = '/workspace/' + universeId + '/lore';
  const { items, total } = query(state, { limit: 5 });
  const types = branches(state);
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] md:gap-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Lore</h2>
          {total > 0 && (
            <ButtonLink href={base} variant="secondary">
              <Icon path="M6 18 18 6M6 6h12v12" />
              {total === 1 ? 'All entries' : 'All ' + String(total) + ' entries'}
            </ButtonLink>
          )}
        </div>
        {total > 0 ? (
          <EntryLinks state={state} items={items} universeId={universeId} />
        ) : (
          <div className="mt-3 flex max-w-prose flex-col items-start gap-4">
            <p className="text-muted">
              {types.length
                ? 'Add your first entry to give a character, place or idea a home.'
                : 'Start with a type, such as Rune or Profession. Then add entries that share its fields.'}
            </p>
            <ButtonLink href={base + (types.length ? '#new-entry' : '#new-type')}>
              <Icon path="M12 5v14M5 12h14" />
              {types.length ? 'Create an entry' : 'Create a type'}
            </ButtonLink>
          </div>
        )}
      </div>
      {types.length > 0 && (
        <div className="md:border-l md:border-border md:pl-7">
          <h2 className="flex min-h-11 items-center text-lg">Browse by type</h2>
          <ul>
            {types.slice(0, 10).map(({ id, name, count }) => (
              <li key={id}>
                <Link
                  href={base + '#catalogue/' + id}
                  className="flex min-h-11 items-center gap-2 rounded-control py-1 text-foreground no-underline hover:bg-highlight hover:text-primary"
                >
                  <TypeIcon name={name} />
                  <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
                  <span className="text-sm text-muted tabular-nums">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
          {types.length > 10 && (
            <div className="mt-3">
              <ButtonLink href={base + '#types'} variant="secondary">
                <Icon path="M6 18 18 6M6 6h12v12" />
                All types
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
