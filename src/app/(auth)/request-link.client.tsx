'use client';

import { useActionState } from 'react';
import { postAuth } from '../../modules/account';
import { Notice } from '../../ui/notice';
import { AuthForm, EmailField } from './auth-form';
import {
  captcha,
  emailError,
  focusOnMount,
  INITIAL,
  result,
  text,
  type FormState,
} from './form-state';

type Request = { purpose: 'reset'; siteKey: string } | { purpose: 'verify'; email?: string };

async function requestLink(request: Request, previous: FormState, data: FormData) {
  const known = request.purpose === 'verify' ? request.email : undefined;
  const email = known ?? text(data, 'email').trim();
  const invalid = emailError(email);
  if (invalid) return result(previous, invalid, email);
  if (request.purpose === 'reset') {
    const failure = await postAuth(
      'request-password-reset',
      { email, redirectTo: '/reset-password' },
      captcha(data),
    );
    return result(previous, failure, email);
  }
  const failure = await postAuth('send-verification-email', { email, callbackURL: '/verified' });
  // Do not distinguish unknown from already verified addresses.
  const show = failure && (!failure.status || failure.status === 429 || failure.status >= 500);
  return result(previous, show ? failure : null, email);
}

export function LinkRequest(request: Request) {
  const [state, action] = useActionState(requestLink.bind(null, request), INITIAL);
  const reset = request.purpose === 'reset';
  if (state.done) {
    return (
      <Notice ref={focusOnMount}>
        {reset ? (
          <>
            If <bdi>{state.email}</bdi> has an account, check your inbox and spam folder for a reset
            link. It works once and expires in one hour.
          </>
        ) : (
          <>
            Request received. If your account needs verification, check <bdi>{state.email}</bdi> for
            a new link.
          </>
        )}
      </Notice>
    );
  }
  return (
    <AuthForm
      action={action}
      state={state}
      pending="Sending link"
      siteKey={reset ? request.siteKey : undefined}
      submit={reset ? 'Send reset link' : 'Send a new link'}
    >
      {reset ? <p className="text-muted">Enter the email you use to sign in.</p> : null}
      {reset || !request.email ? <EmailField state={state} /> : null}
    </AuthForm>
  );
}
