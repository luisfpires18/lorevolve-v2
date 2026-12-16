'use client';

import { useActionState, useState } from 'react';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';

export function CreateUniverse({
  create,
}: {
  create: (previous: string, data: FormData) => Promise<string>;
}) {
  const [name, setName] = useState('');
  const [error, action] = useActionState(create, '');
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <Field
          name="name"
          label="Universe name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
          required
          maxLength={100}
          error={error}
        />
      </div>
      <div className="sm:mt-6.5">
        <SubmitButton pending="Creating…">Create universe</SubmitButton>
      </div>
    </form>
  );
}
