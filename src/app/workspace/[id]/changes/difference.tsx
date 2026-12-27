import { linkText, linkDomain, linkSchema } from '@/modules/faction';
import { type Domain, parseCollectionKind } from '@/modules/universe';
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
  domain,
  field,
  value,
  universe,
  preview,
  labels,
}: {
  field: string;
  value: unknown;
  universe: string;
  domain?: Domain;
  preview: boolean;
  labels: Record<string, string>;
}) {
  if (value == null || value === '') return <span className="text-muted">None</span>;
  if (field === 'coverKey' || field === 'iconKey' || field === 'image') {
    if (!preview || typeof value !== 'string') return <>Image on file at review time</>;
    return <ReviewImage domain={domain} field={field} universe={universe} value={value} />;
  }
  return <>{readable(field, value, labels)}</>;
}

function readable(field: string, value: unknown, labels: Record<string, string>) {
  if ((field === 'typeId' || field === 'parentId') && typeof value === 'string')
    return labels[value] ?? value;
  return formatValue(field, value, labels);
}

function profileValue(
  faction: boolean,
  name: string,
  value: unknown,
  labels: Record<string, string>,
) {
  if (name === 'links' && Array.isArray(value))
    return (
      value
        .map((item) => {
          const link = linkSchema.parse(item);
          return (
            linkText(link) +
            ' · ' +
            (labels[linkDomain[link.kind] + ':' + link.target] ?? 'Unavailable')
          );
        })
        .join('\n') || 'No links'
    );
  if (name === 'parentId')
    return (
      (faction ? 'Parent faction · ' : 'Parent location · ') +
      (typeof value === 'string' ? (labels[value] ?? value) : 'None')
    );
  return name + ' · ' + (Array.isArray(value) ? value.join(', ') || 'None' : String(value));
}

function formatValue(field: string, value: unknown, labels: Record<string, string>) {
  if (field === 'profile' && value && typeof value === 'object')
    return Object.entries(value)
      .map(([field, v]) =>
        profileValue('kind' in value && value.kind === 'faction', field, v, labels),
      )
      .join('\n');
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
    if (!value.length) return 'None';
    return (value as Entry['description']).map((span, index) => {
      if ('mention' in span)
        return (
          <span key={index} className="font-medium text-primary">
            @{labels['mention:' + span.mention] ?? labels[span.mention] ?? span.mention}
          </span>
        );
      const text = span.italic ? <em>{span.text}</em> : span.text;
      return span.bold ? <strong key={index}>{text}</strong> : <span key={index}>{text}</span>;
    });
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
  domain,
  field,
  universe,
  value,
}: {
  field: string;
  universe: string;
  value: string;
  domain?: Domain;
}) {
  const alt =
    field === 'image' ? 'Entry picture' : field === 'coverKey' ? 'Universe cover' : 'Universe icon';
  const path = field === 'image' ? 'lore' : 'universe';
  const suffix = domain ? '?domain=' + domain : '';
  return (
    <picture>
      <img
        alt={alt}
        className="max-h-44 max-w-full rounded-inner"
        src={`/api/${path}/${encodeURIComponent(universe)}/${encodeURIComponent(value)}${suffix}`}
      />
    </picture>
  );
}

const prefixes = {
  lore: '',
  location: 'Locations · ',
  faction: 'Factions · ',
  character: 'Characters · ',
} satisfies Record<Domain, string>;
const actions = {
  erase: 'Delete permanently',
  trash: 'Move to Trash',
  restore: 'Restore',
  create: 'Create',
  update: 'Edit',
  image: 'Change picture',
};
export function changeTitle(item: Proposal) {
  const route = parseCollectionKind(item.kind);
  if (!route) return 'Edit universe';
  const name = item.before.name ?? item.after.name;
  return (
    prefixes[route.domain] +
    actions[route.action] +
    ' · ' +
    (typeof name === 'string' ? name : 'Deleted record')
  );
}
function Stamp({ item }: { item: Proposal }) {
  const stamp = new Date(item.createdAt).toISOString();
  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
      <strong className="capitalize text-primary">{item.status}</strong>
      <span>{item.requester}</span>
      <time dateTime={stamp}>
        {stamp.slice(0, 10)} {stamp.slice(11, 16)} UTC
      </time>
    </span>
  );
}
function pendingNote(item: Proposal) {
  if (item.kind.endsWith('.erase'))
    return 'Only you can approve permanent deletion. This removes the record and its fields. You cannot undo it.';
  if (item.kind.endsWith('.restore'))
    return 'Only you can approve a restore, even with automatic approval on.';
  return '';
}
function visibleChange(item: Proposal, field: string) {
  if (['op', 'id', 'create'].includes(field)) return false;
  const a = item.before[field],
    b = item.after[field];
  if (a === undefined && b && typeof b === 'object' && !Object.keys(b).length) return false;
  return JSON.stringify(a) !== JSON.stringify(b);
}
function Comparison({ item, universe }: { item: Proposal; universe: string }) {
  const affected = Array.isArray(item.before.affected) ? item.before.affected.map(String) : [];
  const fields = Object.keys(item.after).filter((field) => visibleChange(item, field));
  return (
    <div className="min-w-0 space-y-3">
      {affected.length > 0 && (
        <p className="text-sm">
          <strong>Related records ({affected.length})</strong> · {affected.join(', ')}
        </p>
      )}
      {fields.map((field) => (
        <div key={field} className="grid gap-1">
          <p className="font-medium capitalize">{field.replace(/(Key|Id)$/, '')}</p>
          <dl className="grid gap-1 sm:grid-cols-2">
            {(['before', 'after'] as const).map((side) => (
              <div
                key={side}
                className={
                  side === 'before'
                    ? 'min-w-0 rounded-inner bg-surface px-3 py-2'
                    : 'min-w-0 rounded-inner bg-highlight px-3 py-2'
                }
              >
                <dt className="text-sm font-medium text-muted capitalize">{side}</dt>
                <dd className="whitespace-pre-wrap">
                  <Value
                    field={field}
                    domain={parseCollectionKind(item.kind)?.domain}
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
export function Difference({ item, universe }: { item: Proposal; universe: string }) {
  const body = <Comparison item={item} universe={universe} />;
  if (item.status !== 'pending')
    return (
      <details>
        <summary className="min-h-11 cursor-pointer py-3 hover:text-primary">
          <span className="font-serif font-medium">{changeTitle(item)}</span>
          <Stamp item={item} />
        </summary>
        {item.status === 'stale' && (
          <p className="mb-2 text-sm text-muted">
            The record changed before this request could be applied. Request a new proposal using
            the current version.
          </p>
        )}
        {body}
        <p className="my-3 text-sm text-muted">Request {item.id.slice(0, 8)}</p>
      </details>
    );
  const note = pendingNote(item);
  return (
    <div className="grid min-w-0 gap-3">
      <div className="space-y-1">
        <h3 className="font-serif text-lg font-semibold">{changeTitle(item)}</h3>
        <Stamp item={item} />
      </div>
      {note && (
        <p className={item.kind.endsWith('.erase') ? 'font-medium text-danger' : 'font-medium'}>
          {note}
        </p>
      )}
      {body}
      {typeof item.after.id === 'string' && (
        <details className="text-sm text-muted">
          <summary className="cursor-pointer min-h-11 py-3 hover:text-primary">
            Record and request IDs
          </summary>
          <p>Record · {item.after.id}</p>
          <p>Request · {item.id}</p>
        </details>
      )}
    </div>
  );
}
