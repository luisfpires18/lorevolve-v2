import { useId, type ComponentProps } from 'react';
import { buttonClasses } from './button';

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
  const props = {
    ...input,
    id,
    name,
    'aria-describedby':
      [input['aria-describedby'], hintId, errorId].filter(Boolean).join(' ') || undefined,
    'aria-invalid': error ? true : undefined,
  };
  return (
    <div className="flex flex-col gap-1.5">
      {input.type === 'file' ? (
        <label
          className={`${buttonClasses('secondary')} relative self-start has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring`}
        >
          {label}
          <input
            {...props}
            className="absolute inset-0 size-full min-h-11 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </label>
      ) : (
        <>
          <label htmlFor={id} className="text-sm font-medium">
            {label}
          </label>
          <input
            {...props}
            className="min-h-11 rounded-control border border-control-border bg-background px-3 text-base transition-control placeholder:text-muted hover:border-foreground disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger"
          />
        </>
      )}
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

export function TextArea({
  label,
  ...props
}: Omit<ComponentProps<'textarea'>, 'id' | 'className' | 'style'> & { label: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        {...props}
        id={id}
        className="min-h-24 resize-y rounded-control border border-control-border bg-background px-3 py-2 text-base transition-control hover:border-foreground disabled:opacity-60"
      />
    </div>
  );
}
