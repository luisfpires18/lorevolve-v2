'use client';

import { useActionState } from 'react';
import { authMessage, postAuth } from '../../../modules/account';
import { Field } from '../../../ui/field';
import { Notice } from '../../../ui/notice';
import { SubmitButton } from '../../../ui/submit-button.client';
import { Turnstile } from '../../../ui/turnstile.client';
import { captcha, INITIAL, text, type FormState } from '../form-state';

export function SignInForm({ siteKey, next }: { siteKey: string; next: string }) {
  const [state, action] = useActionState(
    async (previous: FormState, data: FormData): Promise<FormState> => {
      const email = text(data, 'email');
      const failure = await postAuth(
        'sign-in/email',
        { email, password: text(data, 'password'), callbackURL: '/verified' },
        captcha(data),
      );
      if (failure) return { failure, email, attempt: previous.attempt + 1 };
      // A full navigation, so the server renders the next page with the new session.
      window.location.assign(next);
      // Never settles: the form stays pending until the next page replaces this one.
      return new Promise<FormState>(() => undefined);
    },
    INITIAL,
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.failure ? <Notice tone="error">{authMessage(state.failure)}</Notice> : null}
      <Field
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.email}
      />
      <Field
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
      />
      <Turnstile key={state.attempt} siteKey={siteKey} />
      <SubmitButton pending="Signing in">Sign in</SubmitButton>
    </form>
  );
}
