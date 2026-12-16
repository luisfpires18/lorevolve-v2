import { useState } from 'react';
import { apply, type Change, type Entry, type LoreType } from '../../../../modules/lore';
import { Button } from '../../../../ui/button';
import { Notice } from '../../../../ui/notice';
import { useLore } from './context';

type Item = Entry | LoreType;
function Impact({ item }: { item: Item }) {
  const { state } = useLore();
  const mentions = state.entries.filter((entry) =>
    entry.description.some((span) => 'mention' in span && span.mention === item.id),
  );
  const children = state.types.filter((type) => type.parentId === item.id);
  const entries = state.entries.filter((entry) => entry.typeId === item.id);
  return (
    <li className="border-b border-border py-2">
      <strong>{item.name}</strong> · {'parentId' in item ? 'Type' : 'Entry'}
      {'image' in item && item.image && ' with picture'}
      {mentions.length > 0 && (
        <p>Links will be unavailable in {mentions.map((e) => e.name).join(', ')}.</p>
      )}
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
  const { state, busy, save } = useLore();
  const changes = items.map((item): Change => ({ op: erase ? 'erase' : 'trash', id: item.id }));
  function failure(item: Item) {
    try {
      const before = erase && !item.trashed ? apply(state, { op: 'trash', id: item.id }) : state;
      apply(before, { op: erase ? 'erase' : 'trash', id: item.id });
      return '';
    } catch (error) {
      return error instanceof Error ? error.message : 'Cannot remove this item.';
    }
  }
  const errors = items.map(failure).filter(Boolean);
  return (
    <div className="grid gap-3 rounded-control border border-control-border p-4">
      <h2>{erase ? 'Delete permanently?' : 'Move to Trash?'}</h2>
      <p>
        {erase
          ? 'This permanently removes the selected records and their fields. You cannot undo this. If deletion fails after a move, check Trash.'
          : 'You can restore these records from Trash.'}
      </p>
      <ul>
        {items.map((item) => (
          <Impact key={item.id} item={item} />
        ))}
      </ul>
      {errors.length > 0 && <Notice tone="error">{errors.join(' ')}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={cancel}>
          Cancel
        </Button>
        <Button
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

export function Removal({ items, destination }: { items: Item[]; destination: string }) {
  const [mode, setMode] = useState('');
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
          variant="secondary"
          onClick={() => {
            setMode('trash');
          }}
        >
          Move to Trash
        </Button>
      )}
      <Button
        variant="secondary"
        onClick={() => {
          setMode('erase');
        }}
      >
        <span className="text-danger">Delete permanently</span>
      </Button>
    </div>
  );
}
