'use client';

import { useActionState } from 'react';
import { authMessage, postAuth, type AuthFailure } from '../../modules/account';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { SubmitButton } from '../../ui/submit-button.client';
import { focusOnMount, INITIAL, text, type FormState } from '../(auth)/form-state';

// The field a failure belongs under; anything else is shown above the form.
function fieldOf(failure: AuthFailure | undefined) {
  if (failure?.code === 'INVALID_PASSWORD') return 'current';
  return failure?.code.startsWith('PASSWORD_') ? 'new' : null;
}

// Changes the password of the signed-in account. The current password is required, and every
// other session of the account ends.
export function PasswordForm() {
  const [state, action] = useActionState(
    async (previous: FormState, data: FormData): Promise<FormState> => {
      const failure = await postAuth('change-password', {
        currentPassword: text(data, 'current'),
        newPassword: text(data, 'new'),
        revokeOtherSessions: true,
      });
      const attempt = previous.attempt + 1;
      return failure ? { failure, attempt } : { done: true, attempt };
    },
    INITIAL,
  );
  const field = fieldOf(state.failure);
  const message = state.failure ? authMessage(state.failure) : undefined;
  return (
    <form action={action} className="flex max-w-lg flex-col gap-4">
      {message && !field ? <Notice tone="error">{message}</Notice> : null}
      {state.done ? (
        <Notice key={state.attempt} ref={focusOnMount}>
          Password changed. Your other devices are signed out.
        </Notice>
      ) : null}
      <Field
        key={`current-${String(state.attempt)}`}
        ref={field === 'current' ? focusOnMount : undefined}
        name="current"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        error={field === 'current' ? message : undefined}
      />
      <Field
        key={`new-${String(state.attempt)}`}
        ref={field === 'new' ? focusOnMount : undefined}
        name="new"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={field === 'new' ? message : undefined}
      />
      <div>
        <SubmitButton pending="Changing password">Change password</SubmitButton>
      </div>
    </form>
  );
}
