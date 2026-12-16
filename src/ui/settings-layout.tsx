import type { ReactNode } from 'react';

interface SettingsLayoutProps {
  children: ReactNode;
  artwork: ReactNode;
  title: string;
  disabled?: boolean;
}

export function SettingsLayout({ children, artwork, title, disabled }: SettingsLayoutProps) {
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 items-start gap-8 @4xl:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)] @4xl:gap-10">
        {children}
        <fieldset disabled={disabled} className="min-w-0 rounded-control bg-surface p-5">
          <legend className="sr-only">{title}</legend>
          <h2 className="mb-3 text-lg">{title}</h2>
          {artwork}
        </fieldset>
      </div>
    </div>
  );
}
