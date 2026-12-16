import { useId, type ComponentProps } from 'react';
import { Icon } from './icon';
import { buttonClasses } from './button';

export const fieldClasses =
  'min-h-11 w-full min-w-0 rounded-control border border-control-border bg-background px-3 text-base transition-control placeholder:text-muted hover:border-foreground disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger';

interface FieldProps extends Omit<ComponentProps<'input'>, 'id' | 'className' | 'style'> {
  name: string;
  label: string;
  fileIcon?: string;
  hint?: string;
  error?: string;
}

function fileClasses(icon?: string) {
  const base = icon
    ? buttonClasses('primary') + ' size-11 rounded-full! p-0! ring-4 ring-surface'
    : buttonClasses('secondary');
  return (
    base +
    ' relative self-start has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
  );
}

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? (
    <p id={id + '-error'} role="alert" className="text-sm text-danger">
      {error}
    </p>
  ) : null;
}

// A labelled text input. The hint and the error sit under their own field and are announced with it.
export function Field({ name, label, hint, error, fileIcon, ...input }: FieldProps) {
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
    <div className="flex min-w-0 flex-col gap-1.5">
      {input.type === 'file' ? (
        <label title={fileIcon ? label : undefined} className={fileClasses(fileIcon)}>
          {fileIcon ? (
            <>
              <Icon path={fileIcon} />
              <span className="sr-only">{label}</span>
            </>
          ) : (
            label
          )}
          <input
            {...props}
            className="absolute inset-0 size-full min-h-11 cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
        </label>
      ) : (
        <>
          <label htmlFor={id} className="text-sm font-semibold text-muted">
            {label}
          </label>
          <input {...props} className={fieldClasses} />
        </>
      )}
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <FieldError id={id} error={error} />
    </div>
  );
}

export function TextArea({
  label,
  error,
  ...props
}: Omit<ComponentProps<'textarea'>, 'id' | 'className' | 'style'> & {
  label: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-muted">
        {label}
      </label>
      <textarea
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? id + '-error' : props['aria-describedby']}
        className={`${fieldClasses} resize-y py-2`}
        rows={props.rows ?? 4}
      />
      <FieldError id={id} error={error} />
    </div>
  );
}
