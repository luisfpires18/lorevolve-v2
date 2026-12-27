import { LinkImpact } from './links';
import { sourceName } from '@/modules/universe';
import { children as childEntries } from '@/modules/lore';
import { useEffect, useRef, useState } from 'react';
import { selectionWarning, type Change, type Entry, type LoreType } from '../../../../modules/lore';
import { Button } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import { useCollection, previewError } from './context';

type Item = Entry | LoreType;
function Impact({ item }: { item: Item }) {
  const { state, domain, labels, incoming } = useCollection();
  const places =
    ['location', 'faction'].includes(domain) && 'image' in item ? childEntries(state, item.id) : [];
  const local =
    domain !== 'lore'
      ? []
      : state.entries.filter((entry) =>
          entry.description.some((span) => 'mention' in span && span.mention === item.id),
        );
  const mentions = [
    ...local.map((e) => e.name + (e.trashed ? ' (in Trash)' : '')),
    ...incoming.filter((row) => row.target === item.id).map(sourceName),
  ];
  const children = state.types.filter((type) => type.parentId === item.id);
  const entries = state.entries.filter((entry) => entry.typeId === item.id);
  return (
    <li className="border-b border-border py-2">
      <strong>{item.name}</strong> · {'parentId' in item ? 'Type' : labels.label}
      {'image' in item && item.image && ' with ' + labels.picture}
      {places.length > 0 && (
        <p>The parent will be unavailable for {places.map((p) => p.name).join(', ')}.</p>
      )}
      <LinkImpact item={item} />
      {mentions.length > 0 && <p>Links will be unavailable in {mentions.join(', ')}.</p>}
      {children.length + entries.length > 0 && (
        <p>
          Depends on this type:{' '}
          {[...children, ...entries]
            .map((e) => e.name + (e.trashed ? ' (in Trash)' : ''))
            .join(', ')}
          .
        </p>
      )}
    </li>
  );
}

function Confirm({
  items,
  erase,
  cancel,
  destination,
}: {
  items: Item[];
  erase: boolean;
  cancel: () => void;
  destination: string;
}) {
  const collection = useCollection();
  const { busy, save } = collection;
  const safeAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    safeAction.current?.focus();
  }, []);
  const changes = items.map((item): Change => ({ op: erase ? 'erase' : 'trash', id: item.id }));
  function failure(item: Item) {
    const trash: Change = { op: 'trash', id: item.id };
    const steps: Change[] = erase && !item.trashed ? [trash] : [];
    steps.push({ op: erase ? 'erase' : 'trash', id: item.id });
    const error = previewError(collection, steps);
    return error ? item.name + ' · ' + error : '';
  }
  const errors = items.map(failure).filter(Boolean);
  return (
    <div
      className="grid min-w-0 basis-full gap-3 rounded-control border border-control-border bg-surface p-4 wrap-anywhere"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !busy) {
          event.stopPropagation();
          cancel();
        }
      }}
    >
      <h2>{erase ? 'Delete permanently?' : 'Move to Trash?'}</h2>
      <p>
        {erase
          ? 'This removes the selected records and their fields. You cannot undo this. If deletion fails after a move, open Trash to restore the record or try again.'
          : 'You can restore these records from Trash.'}
      </p>
      <ul>
        {items.map((item) => (
          <Impact key={item.id} item={item} />
        ))}
      </ul>
      {errors.length > 0 && <Notice tone="error">{errors.join(' ')}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button ref={safeAction} variant="secondary" disabled={busy} onClick={cancel}>
          Cancel
        </Button>
        <Button
          variant={erase ? 'delete' : 'primary'}
          disabled={busy || errors.length === items.length}
          onClick={() => {
            save(changes, destination);
            cancel();
          }}
        >
          {erase ? 'Confirm permanent deletion' : 'Confirm move'}
        </Button>
      </div>
    </div>
  );
}

export function SelectionActions({
  items,
  destination,
}: {
  items: Item[];
  destination: 'catalogue' | 'trash';
}) {
  const { busy, save } = useCollection();
  if (!items.length) return null;
  const warning = selectionWarning(items.length);
  if (warning)
    return (
      <div className="sticky top-0 z-10 rounded-control bg-background">
        <Notice tone="error">{warning}</Notice>
      </div>
    );
  const remove = (
    <Removal destination={destination} items={items} key={items.map((i) => i.id).join()} />
  );
  if (destination === 'catalogue') return remove;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        disabled={busy}
        onClick={() => {
          save(
            items.map(({ id }) => ({ op: 'restore', id })),
            'trash',
          );
        }}
      >
        Restore selected
      </Button>
      {remove}
    </div>
  );
}

export function Removal({ items, destination }: { items: Item[]; destination: string }) {
  const [mode, setMode] = useState('');
  const move = useRef<HTMLButtonElement>(null);
  const erase = useRef<HTMLButtonElement>(null);
  const previous = useRef('');
  useEffect(() => {
    if (!mode && previous.current) (previous.current === 'trash' ? move : erase).current?.focus();
    previous.current = mode;
  }, [mode]);
  if (mode)
    return (
      <Confirm
        items={items}
        destination={destination}
        erase={mode === 'erase'}
        cancel={() => {
          setMode('');
        }}
      />
    );
  return (
    <div className="flex flex-wrap gap-2">
      {items.some((item) => !item.trashed) && (
        <Button
          ref={move}
          variant="secondary"
          onClick={() => {
            setMode('trash');
          }}
        >
          Move to Trash
        </Button>
      )}
      <Button
        ref={erase}
        variant="delete"
        onClick={() => {
          setMode('erase');
        }}
      >
        Delete permanently
      </Button>
    </div>
  );
}
