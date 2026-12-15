import type { ReactNode } from 'react';

// One narrow column for every sign-in, registration and recovery screen.
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-sm flex-col gap-6">{children}</div>;
}
