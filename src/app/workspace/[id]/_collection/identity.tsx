import type { ZodError } from 'zod';
import { useState } from 'react';
import { isCharacter, profileSchema, type Profile } from '@/modules/character';
import { locationProfileSchema, isLocation, type Location } from '@/modules/location';
import type { Domain } from './context';
import { ParentPicker } from './geography';
import { statuses, type Entry } from '@/modules/lore';
import { Field, TextArea } from '@/ui/field';
import { Select } from '@/ui/select';
import { DetailSection, type Fact } from './details';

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

function initialProfile(
  entry: Entry | undefined,
  domain: Domain,
): Profile | Location['profile'] | undefined {
  const empty = { status: 'Idea' as const, aliases: [] };
  switch (domain) {
    case 'lore':
      return;
    case 'character':
      return entry && isCharacter(entry) ? entry.profile : empty;
    case 'location':
      return entry && isLocation(entry) ? entry.profile : { ...empty, parentId: null };
  }
}

function profileErrors(error: ZodError | undefined) {
  const issues = error?.issues ?? [];
  return function message(name: keyof Profile) {
    const issue = issues.find((i) => i.path[0] === name);
    if (!issue) return;
    if (issue.code === 'custom') return issue.message;
    if (name === 'aliases') return 'Use up to 100 aliases of 160 characters each.';
    if (name === 'age') return 'Enter a whole number of zero or more.';
    return 'Enter a year or a valid date in YYYY-MM-DD format.';
  };
}

const profileSchemas = {
  character: profileSchema,
  location: locationProfileSchema,
} satisfies Record<Exclude<Domain, 'lore'>, unknown>;

export function useProfile(entry: Entry | undefined, domain: Domain) {
  const [initial] = useState(() => initialProfile(entry, domain));
  const [draft, setDraft] = useState(initial);
  if (domain === 'lore' || !draft) return { dirty: false, invalid: false, data: {} };
  const profile = { ...draft, aliases: draft.aliases.filter((item) => item.trim()) };
  const schema = profileSchemas[domain];
  const result = schema.safeParse(profile);
  const error = profileErrors(result.error);
  return {
    dirty: draft !== initial,
    data: { profile },
    invalid: !result.success,
    status: (
      <StatusPicker
        value={draft.status}
        update={(status) => {
          if (status) setDraft({ ...draft, status });
        }}
      />
    ),
    aliases: (
      <TextArea
        label="Aliases (one per line)"
        rows={2}
        value={draft.aliases.join('\n')}
        error={error('aliases')}
        onChange={(event) => {
          setDraft({ ...draft, aliases: event.target.value.split('\n') });
        }}
      />
    ),
    support:
      domain === 'location' && 'parentId' in draft ? (
        <ParentPicker
          id={entry?.id}
          value={draft.parentId}
          onChange={(parentId) => {
            setDraft({ ...draft, parentId });
          }}
        />
      ) : (
        <Chronology draft={draft} onChange={setDraft} error={error} />
      ),
  };
}

function Chronology({
  draft,
  onChange,
  error,
}: {
  draft: Profile;
  onChange: (next: Profile) => void;
  error: (field: keyof Profile) => string | undefined;
}) {
  return (
    <DetailSection title="Chronology" icon="date">
      <p className="text-sm text-muted">Use a year or YYYY-MM-DD.</p>
      <div className="grid min-w-0 gap-3 grid-cols-2">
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
    </DetailSection>
  );
}

export function Identity({ entry }: { entry: Entry }) {
  if (!isLocation(entry) && !isCharacter(entry)) return null;
  const { aliases } = entry.profile;
  return aliases.length ? (
    <p className="font-serif text-muted italic">Also known as {aliases.join(', ')}</p>
  ) : null;
}

export function profileFacts(entry: Entry): Fact[] {
  if (!isLocation(entry) && !isCharacter(entry)) return [];
  const { status } = entry.profile;
  const rows: Fact[] = [{ id: 'status', name: 'Status', icon: 'status', value: status }];
  if (isLocation(entry)) return rows;
  const { birth, death, age } = entry.profile;
  if (age !== undefined) rows.push({ id: 'age', name: 'Age', value: age, icon: 'age' });
  if (birth) rows.push({ id: 'birth', name: 'Birth', icon: 'date', value: birth });
  if (death) rows.push({ id: 'death', name: 'Death', icon: 'date', value: death });
  return rows;
}
