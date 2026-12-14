'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from './button';

// Submit button for a <form action>: shows the pending label while the action runs.
export function SubmitButton({ children, pending }: { children: ReactNode; pending: string }) {
  const status = useFormStatus();
  return (
    <Button type="submit" disabled={status.pending}>
      {status.pending ? pending : children}
    </Button>
  );
}
