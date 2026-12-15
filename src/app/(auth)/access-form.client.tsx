'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { postAuth } from '../../modules/account';
import { Button } from '../../ui/button';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { AuthForm, EmailField, fieldError, NewPasswordFields } from './auth-form';
import {
  captcha,
  emailError,
  focusOnMount,
  INITIAL,
  passwordError,
  result,
  text,
  type FormState,
} from './form-state';
import { LinkRequest } from './request-link.client';

type Props = { siteKey: string } & ({ mode: 'register' } | { mode: 'login'; next: string });

async function access(props: Props, previous: FormState, data: FormData): Promise<FormState> {
  const email = text(data, 'email').trim();
  const credentials = { email, password: text(data, 'password'), callbackURL: '/verified' };
  const invalid = emailError(email);
  if (props.mode === 'register') {
    const name = text(data, 'name').trim();
    const failure =
      invalid ??
      passwordError(data) ??
      (await postAuth('sign-up/email', { ...credentials, name }, captcha(data)));
    return { ...result(previous, failure, email), name };
  }
  const failure = invalid ?? (await postAuth('sign-in/email', credentials, captcha(data)));
  if (failure) return result(previous, failure, email);
  // Keep the form pending until a full navigation renders the new session.
  window.location.replace(props.next);
  return new Promise<FormState>(() => undefined);
}

function verificationRequired(state: FormState) {
  return state.done || state.failure?.code === 'EMAIL_NOT_VERIFIED';
}

export function AccessForm(props: Props) {
  const register = props.mode === 'register';
  const [state, action] = useActionState(access.bind(null, props), INITIAL);
  if (verificationRequired(state)) {
    return (
      <>
        <Notice tone={register ? 'info' : 'error'} ref={focusOnMount}>
          {register ? 'Check your email.' : 'Verify your email before signing in.'} Look for a
          verification link to <bdi>{state.email}</bdi>.
        </Notice>
        <p className="text-sm text-muted">
          No email after a few minutes? Check your spam folder or request a new link.
        </p>
        <LinkRequest purpose="verify" email={state.email} />
        {register ? null : (
          <Button
            variant="secondary"
            onClick={() => {
              window.location.reload();
            }}
          >
            Try signing in again
          </Button>
        )}
      </>
    );
  }
  return (
    <AuthForm
      action={action}
      state={state}
      siteKey={props.siteKey}
      pending={register ? 'Creating account' : 'Signing in'}
      submit={register ? 'Create account' : 'Sign in'}
    >
      {register ? (
        <Field
          key={state.attempt}
          name="name"
          label="Name"
          autoComplete="name"
          required
          maxLength={80}
          defaultValue={state.name}
          {...fieldError(state, 'name')}
        />
      ) : null}
      <EmailField state={state} />
      {register ? (
        <NewPasswordFields state={state} label="Password" />
      ) : (
        <>
          <Field
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Link className="link-row -my-2 self-end text-sm" href="/forgot-password">
            Forgot your password?
          </Link>
        </>
      )}
    </AuthForm>
  );
}
