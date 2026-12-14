'use client';

import { useActionState } from 'react';
import { authMessage, postAuth } from '../../modules/account';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { SubmitButton } from '../../ui/submit-button.client';
import { focusOnMount, INITIAL, text, type FormState } from './form-state';

// Sends a new verification link. With a known address it is one button; otherwise it asks for one.
export function ResendForm({ email }: { email?: string }) {
  const [state, action] = useActionState(
    async (previous: FormState, data: FormData): Promise<FormState> => {
      const to = email ?? text(data, 'email');
      const failure = await postAuth('send-verification-email', {
        email: to,
        callbackURL: '/verified',
      });
      // Only a throttle, a server fault or no connection is reported: anything else would reveal
      // whether the address has an account.
      const real = failure && (failure.status === 429 || failure.status >= 500 || !failure.status);
      return real
        ? { failure, email: to, attempt: previous.attempt + 1 }
        : { done: true, email: to, attempt: previous.attempt + 1 };
    },
    INITIAL,
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.failure ? (
        <Notice tone="error">
          {state.failure.status >= 500
            ? 'We could not send the email. Try again in a few minutes.'
            : authMessage(state.failure)}
        </Notice>
      ) : null}
      {state.done ? (
        <Notice key={state.attempt} ref={focusOnMount}>
          If that address has an account waiting for verification, a new link is on its way.
        </Notice>
      ) : null}
      {email ? null : (
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          hint="We will send a new verification link to this address."
          defaultValue={state.email}
        />
      )}
      <SubmitButton pending="Sending link">Send a new link</SubmitButton>
    </form>
  );
}
