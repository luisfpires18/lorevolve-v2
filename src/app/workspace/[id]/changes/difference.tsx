export interface Proposal {
  id: string;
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
}: {
  field: string;
  value: unknown;
  universe: string;
  preview: boolean;
}) {
  if (value == null || value === '') return <span className="text-muted">None</span>;
  if (field === 'coverKey' || field === 'iconKey') {
    if (!preview || typeof value !== 'string') return <>Image on file at review time</>;
    return (
      <picture>
        <img
          alt={field === 'coverKey' ? 'Universe cover' : 'Universe icon'}
          className="max-h-44 max-w-full rounded-inner"
          src={`/api/universe/${encodeURIComponent(universe)}/${encodeURIComponent(value)}`}
        />
      </picture>
    );
  }
  return <>{typeof value === 'string' ? value : JSON.stringify(value)}</>;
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
      {Object.keys(item.after).map((field) => (
        <div key={field}>
          <h3 className="mb-1 font-semibold capitalize">{field.replace(/Key$/, '')}</h3>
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
