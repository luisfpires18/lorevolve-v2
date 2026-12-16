import type { ReactNode } from 'react';

// The header carries the mark on small screens. Leave all available width for the form there.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto grid md:my-auto w-full max-w-4xl items-center md:grid-cols-[2fr_3fr] md:overflow-hidden md:rounded-control md:bg-surface">
      <div aria-hidden="true" className="auth-illustration hidden self-stretch md:block" />
      <div className="mx-auto flex w-full max-w-md min-w-0 flex-col gap-6 md:p-8">{children}</div>
    </div>
  );
}
