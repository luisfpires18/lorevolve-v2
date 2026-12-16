'use client';

import { useState, type ReactNode } from 'react';
import type { Universe } from '@/modules/universe';
import { accentTokens, validHex } from '@/ui/accent';
import { AccentPicker } from '@/ui/accent-picker.client';
import { Button } from '@/ui/button';
import { Field, TextArea } from '@/ui/field';
import { Notice } from '@/ui/notice';

type Details = Pick<Universe, 'name' | 'description' | 'accent'>;

interface SettingsProps {
  initial: Details;
  accountAccent: string;
  enabled: boolean;
  save: (patch: Details) => Promise<string>;
  children: ReactNode;
}

function Preview({ colour, name }: { colour: string; name: string }) {
  return (
    <div aria-label="Accent preview" role="group" className="grid gap-2 sm:grid-cols-2">
      <style>{`.universe-preview{${accentTokens(colour) || '--primary:var(--default-primary);--primary-foreground:var(--default-primary-foreground);'}}`}</style>
      {(['Light', 'Dark'] as const).map((mode) => (
        <div
          key={mode}
          className={`universe-preview flex min-w-0 items-center gap-3 rounded-control border border-border bg-background p-3 text-foreground ${mode === 'Light' ? 'scheme-light' : 'scheme-dark'}`}
        >
          <span className="text-sm text-muted">{mode}</span>
          <span className="truncate font-serif font-medium text-primary">
            {name.trim() || 'Universe'}
          </span>
        </div>
      ))}
    </div>
  );
}

function Appearance({
  name,
  accent,
  enabled,
  accountAccent,
  setAccent,
}: Pick<SettingsProps, 'enabled' | 'accountAccent'> &
  Pick<Details, 'name' | 'accent'> & { setAccent: (value: string | null) => void }) {
  return (
    <>
      <div className="mt-3">
        <h2 className="text-lg">Appearance</h2>
        <p className="mt-1 text-sm text-muted">
          {accent === null
            ? 'Using your account colour.'
            : 'This colour applies only to this universe.'}
        </p>
        {!enabled && (
          <p className="mt-1 text-sm text-muted">
            Your account ignores universe colours. You can still preview and save one.
          </p>
        )}
      </div>
      <AccentPicker value={accent ?? accountAccent} onChange={setAccent} />
      <div>
        <Button
          variant="secondary"
          disabled={accent === null}
          onClick={() => {
            setAccent(null);
          }}
        >
          Use account colour
        </Button>
      </div>
      {validHex(accent ?? accountAccent) && (
        <Preview colour={accent ?? accountAccent} name={name} />
      )}
    </>
  );
}
function changed(initial: Details, current: Details) {
  return (
    initial.name !== current.name ||
    initial.description !== current.description ||
    initial.accent !== current.accent
  );
}

export function UniverseSettings({
  initial,
  accountAccent,
  enabled,
  save,
  children,
}: SettingsProps) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [accent, setAccent] = useState(initial.accent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = changed(initial, { name, description, accent });
  const valid = !!name.trim() && (accent === null || validHex(accent));

  async function submit() {
    if (!dirty || !valid || busy) return;
    setBusy(true);
    setError('');
    try {
      const failure = await save({ name, description, accent });
      if (!failure) {
        window.location.reload();
        return;
      }
      setError(failure);
    } catch {
      setError('Save could not be confirmed. Reload to check your changes.');
    }
    setBusy(false);
  }

  return (
    <div className="mt-6 grid min-w-0 items-start gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)] xl:gap-10">
      <form
        className="min-w-0"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <legend className="mb-4 font-serif text-lg font-semibold">World details</legend>
          <Field
            name="name"
            label="Name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            maxLength={100}
            required
            error={!name.trim() ? 'Enter a universe name.' : undefined}
          />
          <TextArea
            name="description"
            label="Description"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
            maxLength={2000}
            rows={4}
          />
          <Appearance
            accent={accent}
            name={name}
            enabled={enabled}
            accountAccent={accountAccent}
            setAccent={setAccent}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={!dirty || !valid}>
              {busy ? 'Saving…' : 'Save changes'}
            </Button>
            {dirty && (
              <Button
                variant="secondary"
                onClick={() => {
                  setName(initial.name);
                  setDescription(initial.description);
                  setAccent(initial.accent);
                  setError('');
                }}
              >
                Discard edits
              </Button>
            )}
          </div>
        </fieldset>
      </form>
      <fieldset disabled={dirty || busy} className="min-w-0 rounded-control bg-surface p-5">
        <legend className="sr-only">Universe artwork</legend>
        <h2 className="mb-3 text-lg">Universe artwork</h2>
        {dirty && (
          <p role="status" className="mb-4 text-sm font-medium">
            Save or discard your edits before changing images.
          </p>
        )}
        {children}
      </fieldset>
    </div>
  );
}
