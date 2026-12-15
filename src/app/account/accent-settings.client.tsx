'use client';
import { useHydrated } from '../../ui/use-hydrated';
import { useState } from 'react';
import { accentRule, PRESETS, validHex } from '../../ui/accent';
import { AccentPicker } from '../../ui/accent-picker.client';
import { Button } from '../../ui/button';
import { Checkbox } from '../../ui/checkbox';
import { Notice } from '../../ui/notice';

interface Props {
  initial: string;
  follow: boolean;
  save: (
    accent: string,
    follow: boolean,
  ) => Promise<{ accent: string; useUniverseAccent: boolean }>;
}

export function AccentSettings({ initial, follow, save }: Props) {
  const hydrated = useHydrated();
  const [accent, setAccent] = useState(initial);
  const [useUniverse, setFollow] = useState(follow);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const reset = () => {
    setStatus('idle');
  };
  const submit = async (value: string) => {
    if (!validHex(value) || status === 'saving') return;
    setStatus('saving');
    try {
      const saved = await save(value, useUniverse);
      const sheet = document.getElementById('account-accent');
      if (sheet) sheet.textContent = accentRule(saved.accent);
      setAccent(saved.accent);
      setFollow(saved.useUniverseAccent);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };
  return (
    <form
      className="mt-6 max-w-lg"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(accent);
      }}
    >
      <fieldset disabled={!hydrated || status === 'saving'} className="min-w-0">
        <legend className="sr-only">Colour preferences</legend>
        <AccentPicker
          value={accent}
          onChange={(value) => {
            reset();
            setAccent(value);
          }}
        />
        <Checkbox
          checked={useUniverse}
          onChange={(value) => {
            reset();
            setFollow(value);
          }}
        >
          Use universe accent when available
        </Checkbox>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button type="submit" disabled={!validHex(accent)}>
            {status === 'saving' ? 'Saving…' : 'Save accent'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              void submit(PRESETS.Crimson);
            }}
          >
            Reset accent
          </Button>
        </div>
      </fieldset>
      <div className="mt-3">
        {status === 'saved' ? <Notice>Accent settings saved.</Notice> : null}
        {status === 'error' ? (
          <Notice tone="error">Could not save your colours. Try again.</Notice>
        ) : null}
      </div>
    </form>
  );
}
