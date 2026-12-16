'use client';
import { useHydrated } from '../../ui/use-hydrated';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { accentRule, effectiveAccent, PRESETS, validHex } from '../../ui/accent';
import { AccentPicker } from '../../ui/accent-picker.client';
import { Button } from '../../ui/button';
import { Checkbox } from '../../ui/checkbox';
import { Notice } from '../../ui/notice';

interface Props {
  account: { id: string; avatar: string | null; accent: string; useUniverseAccent: boolean } | null;
  save:
    | ((accent: string, follow: boolean) => Promise<{ accent: string; useUniverseAccent: boolean }>)
    | null;
}

const guest = { id: '', avatar: null, accent: '', useUniverseAccent: true };
function useIdentity({
  id,
  avatar,
  accent: colour,
  useUniverseAccent,
}: NonNullable<Props['account']>) {
  const [owner, setOwner] = useState(id);
  const [picture, setPicture] = useState(avatar);
  const [savedColour, setSavedColour] = useState({
    accent: colour,
    useUniverseAccent: useUniverseAccent,
  });
  const [accent, setAccent] = useState(savedColour.accent);
  const [useUniverse, setFollow] = useState(savedColour.useUniverseAccent);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  // Session changes must clear preferences without remounting an active password reset.
  if (owner !== id) {
    const next = { accent: colour, useUniverseAccent: useUniverseAccent };
    setOwner(id);
    setPicture(avatar);
    setSavedColour(next);
    setAccent(next.accent);
    setFollow(next.useUniverseAccent);
    setStatus('idle');
  }
  return {
    owner,
    picture,
    setPicture,
    accent,
    setAccent,
    useUniverse,
    setFollow,
    status,
    setStatus,
    savedColour,
    setSavedColour,
  };
}
function usePreferences({ account, save }: Props) {
  const model = useIdentity(account ?? guest);
  const { owner, useUniverse, setStatus, setSavedColour, setAccent, setFollow, status } = model;
  const reset = () => {
    setStatus('idle');
  };
  const submit = async (value: string) => {
    if (!save || !validHex(value) || status === 'saving') return;
    setStatus('saving');
    try {
      const saved = await save(value, useUniverse);
      if (document.querySelector('header')?.dataset.actor !== owner) return;
      const sheet = document.getElementById('account-accent');
      if (sheet) sheet.textContent = accentRule(saved.accent);
      const world = document.getElementById('universe-accent');
      if (world) world.textContent = accentRule(effectiveAccent(saved, world.dataset.accent), true);
      setSavedColour(saved);
      setAccent(saved.accent);
      setFollow(saved.useUniverseAccent);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };
  return { ...model, reset, submit };
}

const Preferences = createContext<ReturnType<typeof usePreferences> | null>(null);
export function AccountProvider({ children, ...props }: Props & { children: ReactNode }) {
  const model = usePreferences(props);
  return <Preferences.Provider value={model}>{children}</Preferences.Provider>;
}

function useAccountPreferences() {
  const model = useContext(Preferences);
  if (!model) throw Error('Missing account preferences');
  return model;
}

export function usePicture() {
  const { picture, setPicture } = useAccountPreferences();
  return [picture, setPicture] as const;
}

export function useSavedColour() {
  return useAccountPreferences().savedColour;
}

export function AccentSettings({ embedded = false }: { embedded?: boolean }) {
  const hydrated = useHydrated();
  const { accent, setAccent, useUniverse, setFollow, status, reset, submit } =
    useAccountPreferences();
  return (
    <form
      className={embedded ? 'mt-5 max-w-lg' : 'mt-5 max-w-lg border-t border-border pt-5'}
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
