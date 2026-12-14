import type { ComponentProps } from 'react';

const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-control px-4 text-base font-medium ' +
  'transition-colors duration-150 active:translate-y-px ' +
  'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary: 'border border-control-border bg-background text-foreground hover:bg-surface',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
}

export function Button({ variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]}`} {...props} />;
}
