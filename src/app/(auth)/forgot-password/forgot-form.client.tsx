'use client';

import { useActionState } from 'react';
import { authMessage, postAuth } from '../../../modules/account';
import { Field } from '../../../ui/field';
import { Notice } from '../../../ui/notice';
import { SubmitButton } from '../../../ui/submit-button.client';
import { Turnstile } from '../../../ui/turnstile.client';
import { captcha, focusOnMount, INITIAL, text, type FormState } from '../form-state';

export function ForgotForm({ siteKey }: { siteKey: string }) {
  const [state, action] = useActionState(
    async (previous: FormState, data: FormData): Promise<FormState> => {
      const email = text(data, 'email');
      const failure = await postAuth(
        'request-password-reset',
        { email, redirectTo: '/reset-password' },
        captcha(data),
      );
      return failure
        ? { failure, email, attempt: previous.attempt + 1 }
        : { done: true, email, attempt: previous.attempt + 1 };
    },
    INITIAL,
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.failure ? <Notice tone="error">{authMessage(state.failure)}</Notice> : null}
      {state.done ? (
        <Notice key={state.attempt} ref={focusOnMount}>
          If {state.email} has an account, a reset link is on its way. The link works once and
          expires after an hour.
        </Notice>
      ) : null}
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.email}
      />
      <Turnstile key={state.attempt} siteKey={siteKey} />
      <SubmitButton pending="Sending link">Send reset link</SubmitButton>
    </form>
  );
}
