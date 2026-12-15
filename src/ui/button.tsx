import Link from 'next/link';
import type { ComponentProps } from 'react';

const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-control px-5 text-sm font-semibold ' +
  'transition-control active:translate-y-px motion-reduce:active:translate-y-0 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0 ' +
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:active:translate-y-0';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary:
    'border border-control-border bg-background text-foreground hover:border-primary hover:bg-highlight',
};

// className and style are not accepted: the look comes from the variant only.
export type ButtonVariant = keyof typeof VARIANTS;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'style'> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={`${BASE} ${VARIANTS[variant]}`} />;
}

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className' | 'style'> {
  variant?: ButtonVariant;
}

// A link that leads somewhere and looks like the button, for the main way forward on a page.
export function ButtonLink({ variant = 'primary', ...props }: ButtonLinkProps) {
  return <Link {...props} className={`${BASE} ${VARIANTS[variant]} no-underline`} />;
}
