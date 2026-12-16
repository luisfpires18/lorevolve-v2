import Link from 'next/link';
import type { ComponentProps } from 'react';

const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-control text-base font-semibold ' +
  'transition-control active:translate-y-px motion-reduce:active:translate-y-0 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0 ' +
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:active:translate-y-0';

const VARIANTS = {
  tab: '-mb-px inline-flex min-h-11 items-center justify-center border-b-2 border-transparent px-2 text-sm font-medium text-muted hover:text-foreground aria-selected:border-primary aria-selected:font-semibold aria-selected:text-foreground sm:px-4',
  menu: 'w-full justify-start! gap-3 px-3 text-foreground hover:bg-highlight hover:text-primary',
  quiet: 'px-3 text-foreground hover:bg-highlight hover:text-primary',
  danger: 'gap-2 px-3 text-danger hover:bg-surface hover:underline',
  result: 'min-w-0 flex-1 gap-3 text-left hover:text-primary',
  swatch:
    'w-11 min-w-11 border-2 border-transparent hover:bg-highlight aria-pressed:border-primary aria-pressed:bg-highlight',
  primary: 'gap-2 px-4 bg-action text-action-foreground hover:bg-action-hover',
  secondary:
    'gap-2 px-4 border border-control-border bg-background text-foreground hover:border-primary hover:bg-highlight aria-pressed:border-primary aria-pressed:bg-highlight',
};

// className and style are not accepted: the look comes from the variant only.
export type ButtonVariant = keyof typeof VARIANTS;

export const buttonClasses = (variant: ButtonVariant) =>
  variant === 'tab' ? VARIANTS.tab : `${BASE} ${VARIANTS[variant]}`;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'style'> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={buttonClasses(variant)} />;
}

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className' | 'style'> {
  variant?: ButtonVariant;
}

// A link that leads somewhere and looks like the button, for the main way forward on a page.
export function ButtonLink({ variant = 'primary', ...props }: ButtonLinkProps) {
  return <Link {...props} className={`${buttonClasses(variant)} no-underline`} />;
}
