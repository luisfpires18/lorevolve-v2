import { useId, type ComponentProps } from 'react';

export function Select({
  label,
  children,
  ...props
}: Omit<ComponentProps<'select'>, 'style' | 'className' | 'id'> & { label: string }) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        {...props}
        className="min-h-11 w-full min-w-0 rounded-control border border-control-border bg-background px-3 text-base transition-control hover:border-foreground disabled:opacity-60"
      >
        {children}
      </select>
    </div>
  );
}
