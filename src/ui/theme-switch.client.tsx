'use client';

import { useSyncExternalStore } from 'react';
import { THEME_KEY, THEMES, type Theme } from './theme';

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const CHANGE = 'themechange';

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
  if (theme === 'system') {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem(THEME_KEY);
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function ThemeSwitch() {
  const current = useSyncExternalStore(subscribe, read, () => 'system' as const);
  return (
    <fieldset className="flex rounded-control border border-control-border p-0.5">
      <legend className="sr-only">Theme</legend>
      {THEMES.map((theme) => (
        <label
          key={theme}
          className="flex min-h-11 cursor-pointer items-center rounded-inner px-3 text-sm font-medium text-muted transition-colors duration-150 hover:text-foreground has-checked:bg-surface has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name="theme"
            value={theme}
            checked={current === theme}
            onChange={() => {
              apply(theme);
            }}
            // A click before hydration checks the radio natively, so no change event follows.
            onClick={() => {
              apply(theme);
            }}
            className="sr-only"
          />
          {LABELS[theme]}
        </label>
      ))}
    </fieldset>
  );
}
