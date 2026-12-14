import type { ReactNode, Ref } from 'react';

const TONES = {
  info: 'border-border bg-surface text-foreground',
  error: 'border-danger text-danger',
};

// A message about the whole form or page. Errors interrupt a screen reader; the rest wait.
// With a `ref` the notice can take focus: use it for a result that replaces what had focus.
export function Notice({
  tone = 'info',
  ref,
  children,
}: {
  tone?: keyof typeof TONES;
  ref?: Ref<HTMLParagraphElement>;
  children: ReactNode;
}) {
  return (
    <p
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-control border px-3 py-2.5 text-sm wrap-anywhere ${TONES[tone]}`}
    >
      {children}
    </p>
  );
}
