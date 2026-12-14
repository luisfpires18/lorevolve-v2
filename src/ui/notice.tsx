import type { ReactNode } from 'react';

const TONES = {
  info: 'border-border bg-surface text-foreground',
  error: 'border-danger text-danger',
};

// A message about the whole form or page. Errors interrupt a screen reader; the rest wait.
export function Notice({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-control border px-3 py-2.5 text-sm wrap-anywhere ${TONES[tone]}`}
    >
      {children}
    </p>
  );
}
