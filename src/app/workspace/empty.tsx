import Image from 'next/image';
import type { ReactNode } from 'react';

// Only the signed-in workspace includes the creation form.
export function EmptyWorkspace({ children }: { children?: ReactNode }) {
  if (children)
    return (
      <section className="mt-8 max-w-2xl sm:mt-16">
        <h2>No universes yet</h2>
        <p className="mt-3 mb-6 max-w-prose font-serif text-lg leading-relaxed">
          Give your first world a name. You can rename it, add a cover and start writing Lore at any
          time.
        </p>
        {children}
        <p className="mt-4 text-sm text-muted">Each universe is private to your account.</p>
      </section>
    );
  return (
    <div className="flex flex-col items-center border-y border-border py-8 text-center">
      <Image src="/brand-mark.png" width={128} height={128} unoptimized alt="" />
      <h2 className="mt-4">No universes yet</h2>
      <p className="mt-2 max-w-sm text-muted">
        A universe holds one world’s lore, stories and timeline. Each universe is private to your
        account.
      </p>
    </div>
  );
}
