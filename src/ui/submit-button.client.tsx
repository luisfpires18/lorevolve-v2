'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Button, type ButtonVariant } from './button';

// Submit button for a <form action>: shows the pending label while the action runs.
export function SubmitButton({
  children,
  pending,
  variant,
}: {
  children: ReactNode;
  pending: string;
  variant?: ButtonVariant;
}) {
  const status = useFormStatus();
  return (
    // aria-disabled keeps keyboard focus on the button while the action runs.
    <Button
      type="submit"
      variant={variant}
      aria-disabled={status.pending}
      aria-busy={status.pending}
      onClick={(event) => {
        if (status.pending) event.preventDefault();
      }}
    >
      {status.pending ? pending : children}
    </Button>
  );
}
