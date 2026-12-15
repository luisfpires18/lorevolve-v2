'use client';

import { useActionState } from 'react';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';
import type { RenameState } from './rename-state';

interface RenameFormProps {
  action: (state: RenameState, data: FormData) => Promise<RenameState>;
  name: string;
}

export function RenameForm({ action, name }: RenameFormProps) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-8 flex max-w-sm flex-col gap-4">
      <Field
        name="name"
        label="Name"
        autoComplete="name"
        defaultValue={state.name ?? name}
        required
        maxLength={80}
        error={state.error}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SubmitButton pending="Saving name">Save name</SubmitButton>
        <p role="status" className="text-sm text-muted">
          {state.saved ? 'Name saved.' : ''}
        </p>
      </div>
    </form>
  );
}
