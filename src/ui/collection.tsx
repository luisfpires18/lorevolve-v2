import type { ReactNode } from 'react';
import { Button, buttonClasses } from './button';
import { Field } from './field';
import { Icon } from './icon';
import { Select } from './select';

interface HeadingProps {
  title: string;
  count?: ReactNode;
  tools?: ReactNode;
  children?: ReactNode;
}

export function CollectionHeader({ title, count, tools, children }: HeadingProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-4">
      <h1 className="text-2xl tracking-tight sm:text-3xl">{title}</h1>
      {count !== undefined && (
        <span role="status" className="text-sm text-muted tabular-nums sm:text-base">
          {count}
        </span>
      )}
      {tools}
      {children && (
        <div className="ml-auto flex flex-wrap items-center gap-1 sm:gap-2">{children}</div>
      )}
    </div>
  );
}

export function NewLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className={buttonClasses('primary') + ' no-underline'}>
      <span className="max-sm:hidden">
        <Icon path="M12 5v14M5 12h14" />
      </span>
      {children}
    </a>
  );
}

export function CollectionTools({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1 max-md:py-1 sm:justify-start sm:gap-3 [&_label]:sr-only">
      {children}
    </div>
  );
}

export function SearchField({
  label,
  value,
  update,
}: {
  label: string;
  value: string;
  update: (value: string) => void;
}) {
  return (
    <div className="relative min-w-40 flex-1 basis-full sm:basis-40 [&_input]:pl-10">
      <span className="absolute left-3 top-3 pointer-events-none text-muted">
        <Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6" />
      </span>
      <Field
        placeholder={label}
        label={label}
        name="search"
        type="search"
        maxLength={160}
        value={value}
        onChange={(event) => {
          update(event.target.value);
        }}
      />
    </div>
  );
}

export function NameOrder({
  value,
  update,
  fullWidth = false,
}: {
  fullWidth?: boolean;
  value: 'asc' | 'desc';
  update: (value: 'asc' | 'desc') => void;
}) {
  return (
    <div className={fullWidth ? 'min-w-0' : 'w-24'}>
      <Select
        label="Sort by name"
        value={value}
        onChange={(e) => {
          update(e.target.value === 'desc' ? 'desc' : 'asc');
        }}
      >
        <option value="asc">A to Z</option>
        <option value="desc">Z to A</option>
      </Select>
    </div>
  );
}

export function ViewSwitch({ list, change }: { list: boolean; change: (list: boolean) => void }) {
  return (
    <div
      role="group"
      aria-label="Catalogue layout"
      className="flex items-center rounded-control bg-rail p-0.5 [&_button[aria-pressed=true]]:bg-highlight [&_button[aria-pressed=true]]:text-primary"
    >
      {(['Grid', 'List'] as const).map((label) => (
        <Button
          key={label}
          variant="quiet"
          aria-label={label}
          title={label}
          aria-pressed={list === (label === 'List')}
          onClick={() => {
            change(label === 'List');
          }}
        >
          <Icon
            path={
              label === 'List'
                ? 'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12'
                : 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
            }
          />
          <span className="hidden pl-2 xl:inline">{label}</span>
        </Button>
      ))}
    </div>
  );
}
