'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from './button';

// Submit button for a <form action>: shows the pending label while the action runs.
export function SubmitButton({ children, pending }: { children: ReactNode; pending: string }) {
  const status = useFormStatus();
  return (
    // aria-disabled keeps keyboard focus on the button while the action runs.
    <Button
      type="submit"
      aria-disabled={status.pending}
      onClick={(event) => {
        if (status.pending) event.preventDefault();
      }}
    >
      {status.pending ? pending : children}
    </Button>
  );
}
