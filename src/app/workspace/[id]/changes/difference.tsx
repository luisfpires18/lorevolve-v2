import type { Definition, Entry } from '../../../../modules/lore';
export interface Proposal {
  id: string;
  kind: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  status: string;
  requester: string;
  createdAt: number;
}

function Value({
  field,
  value,
  universe,
  preview,
  labels,
}: {
  field: string;
  value: unknown;
  universe: string;
  preview: boolean;
  labels: Record<string, string>;
}) {
  if (value == null || value === '') return <span className="text-muted">None</span>;
  if (field === 'coverKey' || field === 'iconKey' || field === 'image') {
    if (!preview || typeof value !== 'string') return <>Image on file at review time</>;
    return <ReviewImage field={field} universe={universe} value={value} />;
  }
  return <>{readable(field, value, labels)}</>;
}

function readable(field: string, value: unknown, labels: Record<string, string>) {
  if ((field === 'typeId' || field === 'parentId') && typeof value === 'string')
    return labels[value] ?? value;
  return formatValue(field, value, labels);
}

function formatValue(field: string, value: unknown, labels: Record<string, string>) {
  if (field === 'fields' && Array.isArray(value)) {
    return (
      (value as Definition[])
        .map(
          (f) =>
            f.name +
            ' · ' +
            f.kind +
            (f.required ? ' · required' : '') +
            (f.options ? ' · ' + f.options.join(', ') : ''),
        )
        .join('\n') || 'None'
    );
  }
  if (field === 'description' && Array.isArray(value)) {
    return (
      (value as Entry['description'])
        .map((span) =>
          'mention' in span ? '@' + (labels[span.mention] ?? span.mention) : span.text,
        )
        .join('') || 'None'
    );
  }
  return formatMapping(field, value, labels);
}

function formatMapping(field: string, value: unknown, labels: Record<string, string>) {
  if (value && typeof value === 'object')
    return (
      Object.entries(value)
        .map(
          ([k, v]) =>
            (labels[k] ?? k) +
            ' · ' +
            (field === 'mapping' ? (labels[String(v)] ?? String(v)) : JSON.stringify(v)),
        )
        .join('\n') || 'None'
    );
  return String(value);
}

function ReviewImage({
  field,
  universe,
  value,
}: {
  field: string;
  universe: string;
  value: string;
}) {
  const alt =
    field === 'image' ? 'Entry picture' : field === 'coverKey' ? 'Universe cover' : 'Universe icon';
  const path = field === 'image' ? 'lore' : 'universe';
  return (
    <picture>
      <img
        alt={alt}
        className="max-h-44 max-w-full rounded-inner"
        src={`/api/${path}/${encodeURIComponent(universe)}/${encodeURIComponent(value)}`}
      />
    </picture>
  );
}

function LoreSummary({ item }: { item: Proposal }) {
  const { before, after } = item;
  const name = before.name ?? after.name;
  const title = typeof name === 'string' ? name : 'Deleted record';
  const affected = Array.isArray(before.affected) ? before.affected.map(String) : [];
  const label: Record<string, string> = {
    'lore.erase': 'Delete permanently',
    'lore.trash': 'Move to Trash',
    'lore.restore': 'Restore',
    'lore.create': 'Create',
    'lore.update': 'Edit',
    'lore.image': 'Change picture',
  };
  return (
    <div>
      <h3 className="font-serif text-lg font-semibold">
        {label[item.kind]} · {title}
      </h3>
      {item.kind === 'lore.erase' && item.status === 'pending' && (
        <p className="text-danger">
          This deletes the record and its fields permanently. You cannot undo it.
        </p>
      )}
      {affected.length > 0 && (
        <p>
          Related records ({affected.length}) · {affected.join(', ')}
        </p>
      )}
      <p className="text-sm text-muted">{String(after.id)}</p>
    </div>
  );
}

export function Difference({ item, universe }: { item: Proposal; universe: string }) {
  const stamp = new Date(item.createdAt).toISOString();
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <strong className="capitalize text-primary">{item.status}</strong>
        <span>{item.requester}</span>
        <time className="text-muted" dateTime={stamp}>
          {stamp.slice(0, 10)} {stamp.slice(11, 16)} UTC
        </time>
        {item.status !== 'pending' && <span className="text-muted">{item.id.slice(0, 8)}</span>}
      </p>
      {item.kind.startsWith('lore.') && <LoreSummary item={item} />}
      {Object.keys(item.after)
        .filter(
          (field) => !item.kind.startsWith('lore.') || !['op', 'id', 'create'].includes(field),
        )
        .map((field) => (
          <div key={field}>
            <h3 className="mb-1 font-semibold capitalize">{field.replace(/(Key|Id)$/, '')}</h3>
            <dl className="grid gap-1 text-sm sm:grid-cols-2">
              {(['before', 'after'] as const).map((side) => (
                <div
                  key={side}
                  className={
                    side === 'before'
                      ? 'rounded-inner bg-surface p-3'
                      : 'rounded-inner bg-highlight p-3'
                  }
                >
                  <dt className="mb-1 font-medium capitalize">{side}</dt>
                  <dd className="whitespace-pre-wrap">
                    <Value
                      field={field}
                      labels={(item.before.labels ?? {}) as Record<string, string>}
                      value={item[side][field]}
                      universe={universe}
                      preview={item.status === 'pending'}
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
    </div>
  );
}
