'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { Icon } from './icon';
import { THEME_KEY, THEMES, type Theme } from './theme';

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const symbols = {
  system: 'M3 4h18v13H3zM12 17v3m-4 0h8',
  light:
    'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  dark: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
};
const CHANGE = 'themechange';
// Both account controls share one queue in the browser, including across route transitions.
let saving = Promise.resolve();
function enqueue(save: () => Promise<void>) {
  const result = saving.then(save);
  saving = result.catch(() => undefined);
  return result;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
  };
}

function read(): Theme {
  const stored = document.documentElement.dataset.theme;
  return stored === 'light' || stored === 'dark' ? stored : 'system';
}

function apply(theme: Theme) {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage is blocked or full: the choice still applies until the page is reloaded.
  }
  window.dispatchEvent(new Event(CHANGE));
}

// `save` stores the choice with the account, for a signed-in user. Without it the choice is local.
export function ThemeSwitch({ save }: { save?: (theme: Theme) => Promise<void> }) {
  const current = useSyncExternalStore(subscribe, read, () => 'system' as const);
  // A generated group name: a second switch on the page stays its own radio group.
  const group = useId();
  const [unsaved, setUnsaved] = useState(false);
  // Saves run one after another, in the order chosen: the last choice is the one stored.
  const choose = (theme: Theme) => {
    // Both handlers below fire on one click: save once.
    if (save && read() !== theme) {
      void enqueue(() => save(theme)).then(
        () => {
          setUnsaved(false);
        },
        () => {
          setUnsaved(true);
        },
      );
    }
    apply(theme);
  };
  return (
    <>
      <fieldset
        className={
          save
            ? 'grid w-full max-w-lg grid-cols-3 gap-1 rounded-control bg-rail p-1'
            : 'flex rounded-control bg-rail p-0.5'
        }
      >
        <legend className="sr-only">Theme</legend>
        {THEMES.map((theme) => (
          <label
            key={theme}
            className={
              (save
                ? 'flex-col gap-1 py-1 sm:flex-row sm:gap-2 has-checked:bg-action has-checked:text-action-foreground hover:has-checked:text-action-foreground'
                : 'has-checked:bg-highlight has-checked:text-primary has-checked:underline has-checked:underline-offset-4') +
              ' flex justify-center min-h-11 cursor-pointer items-center rounded-inner px-2 text-sm sm:px-3 font-medium text-muted transition-control hover:text-foreground has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
            }
          >
            <input
              type="radio"
              name={group}
              value={theme}
              checked={current === theme}
              onChange={() => {
                choose(theme);
              }}
              // A click before hydration checks the radio natively, so no change event follows.
              onClick={() => {
                choose(theme);
              }}
              className="sr-only"
            />
            {save && <Icon path={symbols[theme]} />}
            {LABELS[theme]}
          </label>
        ))}
      </fieldset>
      {unsaved ? (
        <p role="alert" className="text-sm text-danger">
          The theme was not saved to your account. Reload the page and try again.
        </p>
      ) : null}
    </>
  );
}
