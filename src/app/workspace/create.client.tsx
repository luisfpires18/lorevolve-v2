'use client';

import { useActionState, useState } from 'react';
import { useHydrated } from '../../ui/use-hydrated';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';

export function CreateUniverse({
  create,
}: {
  create: (previous: string, data: FormData) => Promise<string>;
}) {
  const hydrated = useHydrated();
  const [name, setName] = useState('');
  const [error, action, pending] = useActionState(create, '');
  const [edited, setEdited] = useState(false);
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setEdited(false);
      }}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
    >
      <div className="min-w-0 flex-1">
        <Field
          name="name"
          label="Universe name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setEdited(true);
          }}
          required
          maxLength={100}
          readOnly={!hydrated || pending}
          error={edited || pending ? undefined : error}
        />
      </div>
      <div className="sm:mt-6.5">
        <SubmitButton pending="Creating…">Create universe</SubmitButton>
      </div>
    </form>
  );
}
