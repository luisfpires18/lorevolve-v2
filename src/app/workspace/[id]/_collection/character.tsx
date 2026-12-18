import { useState } from 'react';
import { isCharacter, statuses, profileSchema, type Profile } from '@/modules/character';
import type { Entry } from '@/modules/lore';
import { Field, TextArea } from '@/ui/field';
import { Select } from '@/ui/select';
import { FactList } from './fields';

type Status = Profile['status'];
export function StatusPicker({
  filter,
  value,
  update,
}: {
  filter?: boolean;
  value?: Status;
  update: (next?: Status) => void;
}) {
  return (
    <Select
      label={filter ? 'Filter by status' : 'Status'}
      value={value ?? ''}
      onChange={(event) => {
        update(statuses.find((s) => s === event.target.value));
      }}
    >
      {filter && <option value="">All statuses</option>}
      {statuses.map((status) => (
        <option key={status}>{status}</option>
      ))}
    </Select>
  );
}

export function useProfile(entry: Entry | undefined, character: boolean) {
  const [initial] = useState<Profile | undefined>(() =>
    character
      ? entry && isCharacter(entry)
        ? entry.profile
        : { status: 'Idea', aliases: [] }
      : undefined,
  );
  const [draft, setDraft] = useState(initial);
  if (!draft) return { dirty: false, invalid: false, fields: null, data: {} };
  const profile = { ...draft, aliases: draft.aliases.filter((item) => item.trim()) };
  const result = profileSchema.safeParse(profile);
  const issues = result.error?.issues ?? [];
  function error(name: keyof Profile) {
    const issue = issues.find((i) => i.path[0] === name);
    if (!issue) return;
    if (issue.code === 'custom') return issue.message;
    if (name === 'aliases') return 'Use up to 100 aliases of 160 characters each.';
    if (name === 'age') return 'Enter a whole number of zero or more.';
    return 'Enter a year or a valid date in YYYY-MM-DD format.';
  }
  return {
    dirty: draft !== initial,
    data: { profile },
    invalid: !result.success,
    fields: <ProfileFields draft={draft} onChange={setDraft} error={error} />,
  };
}

function ProfileFields({
  draft,
  onChange,
  error,
}: {
  draft: Profile;
  onChange: (next: Profile) => void;
  error: (field: keyof Profile) => string | undefined;
}) {
  return (
    <>
      <StatusPicker
        value={draft.status}
        update={(status) => {
          if (status) onChange({ ...draft, status });
        }}
      />
      <TextArea
        label="Aliases (one per line)"
        rows={2}
        value={draft.aliases.join('\n')}
        error={error('aliases')}
        onChange={(event) => {
          onChange({ ...draft, aliases: event.target.value.split('\n') });
        }}
      />
      <fieldset className="grid min-w-0 gap-3">
        <legend className="mb-1 font-serif text-lg font-semibold">Chronology</legend>
        <p className="text-sm text-muted">
          Enter a year or a date (YYYY-MM-DD). Leave unknown dates blank.
        </p>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
          {(['birth', 'death'] as const).map((key) => (
            <Field
              key={key}
              label={key === 'birth' ? 'Birth' : 'Death'}
              name={key}
              value={draft[key] ?? ''}
              error={error(key)}
              maxLength={11}
              onChange={(event) => {
                onChange({ ...draft, [key]: event.target.value || undefined });
              }}
            />
          ))}
        </div>
        <Field
          label="Manual age"
          name="age"
          type="number"
          min={0}
          step={1}
          value={draft.age ?? ''}
          error={error('age')}
          onChange={(event) => {
            onChange({
              ...draft,
              age: event.target.value ? event.target.valueAsNumber : undefined,
            });
          }}
        />
      </fieldset>
    </>
  );
}

export function Status({ entry }: { entry: Entry }) {
  return isCharacter(entry) ? (
    <span className="text-sm font-semibold text-muted">{entry.profile.status}</span>
  ) : null;
}
export function Identity({ entry }: { entry: Entry }) {
  if (!isCharacter(entry)) return null;
  const { aliases } = entry.profile;
  return (
    <div className="grid gap-1">
      {aliases.length > 0 && (
        <p className="font-serif text-muted italic">Also known as {aliases.join(', ')}</p>
      )}
    </div>
  );
}

export function CharacterFacts({ entry }: { entry: Entry }) {
  if (!isCharacter(entry)) return null;
  const { birth, death, age } = entry.profile;
  const rows = [
    { id: 'birth', name: 'Birth', value: birth },
    { id: 'death', name: 'Death', value: death },
    { id: 'age', name: 'Age', value: age },
  ].filter((row) => row.value !== undefined);
  return rows.length ? <FactList rows={rows} /> : null;
}
