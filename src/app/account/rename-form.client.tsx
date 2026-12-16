'use client';

import { useActionState, useState } from 'react';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';
import type { RenameState } from './rename-state';

interface RenameFormProps {
  action: (state: RenameState, data: FormData) => Promise<RenameState>;
  name: string;
}

export function RenameForm({ action, name }: RenameFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [edited, setEdited] = useState(false);
  const showResult = !pending && !edited;
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setEdited(false);
      }}
      className="mt-8 flex max-w-sm flex-col gap-4"
    >
      <Field
        name="name"
        label="Name"
        autoComplete="name"
        defaultValue={state.name ?? name}
        required
        maxLength={80}
        readOnly={pending}
        onChange={() => {
          setEdited(true);
        }}
        error={showResult ? state.error : undefined}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SubmitButton pending="Saving name">Save name</SubmitButton>
        <p role="status" className="text-sm text-muted">
          {showResult && state.saved ? 'Name saved.' : ''}
        </p>
      </div>
    </form>
  );
}
