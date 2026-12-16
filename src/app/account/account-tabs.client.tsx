'use client';

import { useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { useHydrated } from '../../ui/use-hydrated';
import { Button } from '../../ui/button';

const tabs = ['Profile', 'Password', 'Appearance'] as const;
type Panel = (typeof tabs)[number];

function subscribe(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => {
    window.removeEventListener('hashchange', update);
  };
}

function current() {
  return tabs.find((name) => location.hash === '#' + name.toLowerCase()) ?? tabs[0];
}

function navigate(event: KeyboardEvent, index: number) {
  const keys = new Map([
    ['Home', 0],
    ['End', tabs.length - 1],
    ['ArrowLeft', (index + tabs.length - 1) % tabs.length],
    ['ArrowRight', (index + 1) % tabs.length],
  ]);
  const next = keys.get(event.key);
  if (next === undefined) return;
  event.preventDefault();
  const target = tabs[next];
  if (!target) return;
  document.getElementById('tab-' + target)?.focus();
  location.hash = target.toLowerCase();
}

export function AccountTabs({ panels }: { panels: Record<Panel, ReactNode> }) {
  const hydrated = useHydrated();
  const selected = useSyncExternalStore(subscribe, current, () => tabs[0]);
  return (
    <>
      <div role="tablist" aria-label="Account" className="flex flex-wrap border-b border-border">
        {tabs.map((name, index) => (
          <Button
            key={name}
            variant="tab"
            disabled={!hydrated}
            role="tab"
            id={'tab-' + name}
            aria-selected={selected === name}
            aria-controls={'panel-' + name}
            tabIndex={selected === name ? 0 : -1}
            onClick={() => {
              location.hash = name.toLowerCase();
            }}
            onKeyDown={(event) => {
              navigate(event, index);
            }}
          >
            {name}
          </Button>
        ))}
      </div>
      {tabs.map((name) => (
        <section
          key={name}
          id={'panel-' + name}
          role="tabpanel"
          aria-labelledby={'tab-' + name}
          hidden={selected !== name}
          className="max-w-2xl pt-6"
        >
          {panels[name]}
        </section>
      ))}
    </>
  );
}
