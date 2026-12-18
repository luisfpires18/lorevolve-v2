import type { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="access mx-auto my-auto flex w-full min-w-0 flex-col gap-6 sm:gap-8">
      {children}
    </div>
  );
}
