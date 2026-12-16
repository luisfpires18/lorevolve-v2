import { useId, type ComponentProps } from 'react';

import { fieldClasses } from './field';

export function Select({
  label,
  children,
  ...props
}: Omit<ComponentProps<'select'>, 'style' | 'className' | 'id'> & { label: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-muted">
        {label}
      </label>
      <select id={id} {...props} className={fieldClasses}>
        {children}
      </select>
    </div>
  );
}
