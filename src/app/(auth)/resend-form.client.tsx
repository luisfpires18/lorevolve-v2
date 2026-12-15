'use client';

import { useActionState } from 'react';
import { postAuth } from '../../modules/account';
import { Notice } from '../../ui/notice';
import { AuthForm, EmailField } from './auth-form';
import { emailError, focusOnMount, INITIAL, result, text, type FormState } from './form-state';

export function ResendForm({ email }: { email?: string }) {
  const [state, action] = useActionState(async (previous: FormState, data: FormData) => {
    const to = email ?? text(data, 'email').trim();
    const invalid = emailError(to);
    if (invalid) return result(previous, invalid, to);
    const failure = await postAuth('send-verification-email', {
      email: to,
      callbackURL: '/verified',
    });
    // Do not distinguish unknown from already verified addresses.
    const show = failure && (!failure.status || failure.status === 429 || failure.status >= 500);
    return result(previous, show ? failure : null, to);
  }, INITIAL);
  if (state.done) {
    return (
      <Notice ref={focusOnMount}>
        Request received. If your account needs verification, check <bdi>{state.email}</bdi> for a
        new link.
      </Notice>
    );
  }
  return (
    <AuthForm action={action} state={state} pending="Sending link" submit="Send a new link">
      {email ? null : <EmailField state={state} />}
    </AuthForm>
  );
}
