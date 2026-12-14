'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { authMessage, postAuth } from '../../../modules/account';
import { Field } from '../../../ui/field';
import { Notice } from '../../../ui/notice';
import { SubmitButton } from '../../../ui/submit-button.client';
import { focusOnMount, INITIAL, text, type FormState } from '../form-state';

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState(
    async (previous: FormState, data: FormData): Promise<FormState> => {
      const failure = await postAuth('reset-password', {
        newPassword: text(data, 'password'),
        token,
      });
      return failure
        ? { failure, attempt: previous.attempt + 1 }
        : { done: true, attempt: previous.attempt };
    },
    INITIAL,
  );
  if (state.done) {
    return (
      <>
        <Notice ref={focusOnMount}>Password changed. You are signed out on every device.</Notice>
        <p>
          <Link href="/sign-in" className="link-row">
            Sign in with the new password
          </Link>
        </p>
      </>
    );
  }
  const weak = state.failure?.code.startsWith('PASSWORD_');
  const message = state.failure ? authMessage(state.failure) : undefined;
  return (
    <form action={action} className="flex flex-col gap-4">
      {message && !weak ? (
        <Notice tone="error">
          {message}{' '}
          {state.failure?.code === 'INVALID_TOKEN' ? (
            <Link href="/forgot-password">Request a new link</Link>
          ) : null}
        </Notice>
      ) : null}
      <Field
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        error={weak ? message : undefined}
      />
      <SubmitButton pending="Saving password">Save new password</SubmitButton>
      <p className="text-sm">
        <Link href="/sign-in" className="link-row">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
