'use client';

import { useActionState, useRef, useState } from 'react';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { useHydrated } from '../../ui/use-hydrated';
import { focusOnMount } from '../(auth)/form-state';
import { Field } from '../../ui/field';
import { SubmitButton } from '../../ui/submit-button.client';
import type { RenameState } from './rename-state';

interface RenameFormProps {
  action: (state: RenameState, data: FormData) => Promise<RenameState>;
  name: string;
}

export function RenameForm({ action, name }: RenameFormProps) {
  const hydrated = useHydrated();
  const [editing, setEditing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setEditing(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  const [state, formAction, pending] = useActionState(
    async (previous: RenameState, data: FormData) => {
      const result = await action(previous, data);
      if (result.saved) close();
      return result;
    },
    {},
  );
  const [edited, setEdited] = useState(false);
  const showResult = !pending && !edited;
  if (!editing)
    return (
      <>
        <div className="flex items-center justify-center gap-1 pl-12">
          <h2 className="min-w-0 text-2xl wrap-anywhere">{name}</h2>
          <Button
            ref={trigger}
            disabled={!hydrated}
            aria-label="Edit name"
            title="Edit name"
            variant="swatch"
            onClick={() => {
              setEdited(true);
              setEditing(true);
            }}
          >
            <Icon path="m15 5 4 4M4 20l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15Z" />
          </Button>
        </div>
        {showResult && state.saved && (
          <p role="status" className="text-sm text-muted">
            Name saved.
          </p>
        )}
      </>
    );
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setEdited(false);
      }}
      className="mx-auto flex max-w-sm flex-col gap-3 text-left"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !pending) close();
      }}
    >
      <Field
        ref={focusOnMount}
        name="name"
        label="Name"
        autoComplete="name"
        defaultValue={edited ? name : (state.name ?? name)}
        required
        maxLength={80}
        readOnly={pending}
        onChange={() => {
          setEdited(true);
        }}
        error={showResult ? state.error : undefined}
      />
      <div className="flex flex-wrap justify-center gap-3">
        <SubmitButton pending="Saving name">Save name</SubmitButton>
        <Button variant="secondary" disabled={pending} onClick={close}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
