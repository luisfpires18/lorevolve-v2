'use client';

import { useActionState } from 'react';
import { authMessage, postAuth, type AuthFailure } from '../../../modules/account';
import { Field } from '../../../ui/field';
import { Notice } from '../../../ui/notice';
import { SubmitButton } from '../../../ui/submit-button.client';
import { Turnstile } from '../../../ui/turnstile.client';
import { captcha, focusOnMount, INITIAL, text, type FormState } from '../form-state';
import { ResendForm } from '../resend-form.client';

interface SignUpState extends FormState {
  name?: string;
}

// The field a failure belongs under; anything else is shown above the form.
const fieldOf = (failure: AuthFailure | undefined) =>
  failure?.code.startsWith('PASSWORD_')
    ? 'password'
    : failure?.code === 'INVALID_EMAIL'
      ? 'email'
      : null;

export function SignUpForm({ siteKey }: { siteKey: string }) {
  const [state, action] = useActionState<SignUpState, FormData>(
    async (previous: SignUpState, data: FormData): Promise<SignUpState> => {
      const email = text(data, 'email');
      const name = text(data, 'name');
      const failure = await postAuth(
        'sign-up/email',
        { name, email, password: text(data, 'password'), callbackURL: '/verified' },
        captcha(data),
      );
      return failure
        ? { failure, email, name, attempt: previous.attempt + 1 }
        : { done: true, email, attempt: previous.attempt };
    },
    INITIAL,
  );
  if (state.done) {
    return (
      <>
        <Notice ref={focusOnMount}>
          Check your email. We sent a verification link to {state.email}. Open it to finish creating
          your account.
        </Notice>
        <p className="text-sm text-muted">
          No email after a few minutes? Check your spam folder, or send a new link.
        </p>
        <ResendForm email={state.email} />
      </>
    );
  }
  const field = fieldOf(state.failure);
  const message = state.failure ? authMessage(state.failure) : undefined;
  return (
    <form action={action} className="flex flex-col gap-4">
      {message && !field ? <Notice tone="error">{message}</Notice> : null}
      <Field
        name="name"
        label="Name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={state.name}
      />
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.email}
        error={field === 'email' ? message : undefined}
      />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={field === 'password' ? message : undefined}
      />
      <Turnstile key={state.attempt} siteKey={siteKey} />
      <SubmitButton pending="Creating account">Create account</SubmitButton>
    </form>
  );
}
