import { Icon, trashPath } from './icon';
import Link from 'next/link';
import type { ComponentProps } from 'react';

const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-control text-base font-semibold ' +
  'transition-control active:translate-y-px motion-reduce:active:translate-y-0 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0 ' +
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:active:translate-y-0';

const VARIANTS = {
  artwork:
    'group relative min-w-0 cursor-zoom-in justify-self-center overflow-hidden hover:ring-2 hover:ring-primary',
  disclosure:
    'w-full justify-start! gap-3 p-5 text-left text-foreground hover:bg-highlight hover:text-primary',
  menu: 'w-full justify-start! gap-3 px-3 text-foreground hover:bg-highlight hover:text-primary',
  quiet: 'px-3 text-foreground hover:bg-highlight hover:text-primary',
  delete: 'gap-2 px-3 bg-delete text-action-foreground enabled:hover:bg-delete-hover',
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

export const buttonClasses = (variant: ButtonVariant) => `${BASE} ${VARIANTS[variant]}`;

interface ButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'style'> {
  variant?: ButtonVariant;
}

export function Button({ variant = 'primary', type = 'button', children, ...props }: ButtonProps) {
  return (
    <button {...props} type={type} className={buttonClasses(variant)}>
      {variant === 'delete' && (
        <span className="shrink-0 text-delete-icon">
          <Icon path={trashPath} />
        </span>
      )}
      {children}
    </button>
  );
}

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className' | 'style'> {
  variant?: Exclude<ButtonVariant, 'delete'>;
}

// A link that leads somewhere and looks like the button, for the main way forward on a page.
export function ButtonLink({ variant = 'primary', ...props }: ButtonLinkProps) {
  return <Link {...props} className={`${buttonClasses(variant)} no-underline`} />;
}
