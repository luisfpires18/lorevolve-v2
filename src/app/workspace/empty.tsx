import type { ReactNode } from 'react';

export function EmptyWorkspace({ children }: { children: ReactNode }) {
  return (
    <section className="mt-3 max-w-2xl sm:mt-6">
      <h2>No universes yet</h2>
      <p className="mt-3 mb-6 max-w-prose font-serif text-lg leading-relaxed">
        Give your first world a name. You can rename it, add a cover and start writing Lore at any
        time.
      </p>
      {children}
      <p className="mt-4 text-sm text-muted">Each universe is private to your account.</p>
    </section>
  );
}
