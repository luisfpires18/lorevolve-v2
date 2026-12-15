import { useId, type ComponentProps } from 'react';

interface FieldProps extends Omit<ComponentProps<'input'>, 'id' | 'className' | 'style'> {
  name: string;
  label: string;
  hint?: string;
  error?: string;
}

// A labelled text input. The hint and the error sit under their own field and are announced with it.
export function Field({ name, label, hint, error, ...input }: FieldProps) {
  // Generated ids: two forms on one page may both have a field called "email".
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        {...input}
        id={id}
        name={name}
        aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : undefined}
        className="min-h-11 rounded-control border border-control-border bg-background px-3 text-base transition-control placeholder:text-muted hover:border-foreground file:mr-3 file:h-11 file:border-y-0 file:border-r file:border-l-0 file:border-solid file:border-control-border file:bg-transparent file:pr-3 file:text-sm file:font-medium file:text-foreground disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger"
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
