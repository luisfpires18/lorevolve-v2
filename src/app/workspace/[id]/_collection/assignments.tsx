import { type Assignment, type FactionLink } from '@/modules/faction';
import { historicalDate, chronological } from '@/modules/lore';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Field } from '@/ui/field';
const labels = { rank: 'Rank', role: 'Role', start: 'Start', end: 'End' } as const;
function error(row: Assignment, key: keyof typeof labels) {
  if (key === 'rank' || key === 'role') return;
  if (row[key] && !historicalDate.safeParse(row[key]).success) return 'Enter a year or YYYY-MM-DD.';
  if (key === 'end' && !chronological(row.start, row.end)) return 'End cannot precede start.';
}
export function TerritoryPeriod({
  row,
  change,
}: {
  row: Extract<FactionLink, { kind: 'territory' }>;
  change: (next: typeof row) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {!row.end && (
        <Checkbox
          checked={row.former ?? false}
          onChange={(former) => {
            change({ ...row, former });
          }}
        >
          Former territory
        </Checkbox>
      )}
      {row.end && (
        <p className="text-sm text-muted">
          Former territory. Clear the end date to mark this territory as current.
        </p>
      )}
      <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
        {(['start', 'end'] as const).map((key) => (
          <Field
            key={key}
            name={'territory-' + row.target + key}
            label={'Control ' + key}
            value={row[key] ?? ''}
            error={error(row, key)}
            onChange={(event) => {
              const value = event.target.value || undefined;
              change({ ...row, [key]: value, former: key === 'end' && value ? true : row.former });
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function Service({
  id,
  rows,
  change,
}: {
  id: string;
  rows: Assignment[];
  change: (rows: Assignment[]) => void;
}) {
  return (
    <div className="grid gap-3">
      {rows.map((row, i) => {
        const replace = (patch: Assignment) => {
          change(rows.map((item, index) => (index === i ? { ...row, ...patch } : item)));
        };
        return (
          <fieldset key={i} className="grid min-w-0 gap-2 sm:grid-cols-2">
            <legend className="mb-1 text-sm text-muted">Assignment {i + 1}</legend>
            {(['rank', 'role', 'start', 'end'] as const).map((key) => (
              <Field
                key={key}
                name={id + key + String(i)}
                label={labels[key]}
                value={row[key] ?? ''}
                maxLength={160}
                error={error(row, key)}
                onChange={(event) => {
                  replace({ [key]: event.target.value || undefined });
                }}
              />
            ))}
            <Checkbox
              checked={row.leader ?? false}
              onChange={(leader) => {
                replace({ leader });
              }}
            >
              Leader
            </Checkbox>
            {rows.length > 1 && (
              <Button
                variant="quiet"
                onClick={() => {
                  change(rows.filter((_, index) => index !== i));
                }}
              >
                Remove assignment
              </Button>
            )}
          </fieldset>
        );
      })}
      <Button
        variant="secondary"
        onClick={() => {
          change([...rows, {}]);
        }}
      >
        Add assignment
      </Button>
    </div>
  );
}
