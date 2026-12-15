'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState } from 'react';
import { authMessage, postAuth } from '../../../modules/account';
import { Notice } from '../../../ui/notice';
import { AuthForm, NewPasswordFields } from '../auth-form';
import { focusOnMount, INITIAL, passwordError, result, text, type FormState } from '../form-state';

export function ResetForm({ token }: { token?: string }) {
  const router = useRouter();
  const [state, action] = useActionState(async (previous: FormState, data: FormData) => {
    const failure =
      passwordError(data) ??
      (await postAuth('reset-password', {
        newPassword: text(data, 'password'),
        token,
      }));
    // Reset also revokes this device's session if the link was opened while signed in.
    if (!failure) router.refresh();
    return result(previous, failure);
  }, INITIAL);

  if (state.done) {
    return (
      <>
        <Notice ref={focusOnMount}>
          Password changed. This account is signed out on every device.
        </Notice>
        <Link href="/sign-in" className="link-row self-start">
          Sign in with the new password
        </Link>
      </>
    );
  }

  return (
    <>
      {!token || state.failure?.code === 'INVALID_TOKEN' ? (
        <>
          <Notice tone="error" ref={state.failure ? focusOnMount : undefined}>
            {authMessage({ code: 'INVALID_TOKEN', status: 400 })}
          </Notice>
          <Link href="/forgot-password" className="link-row self-start">
            Request a new link
          </Link>
        </>
      ) : (
        <AuthForm
          action={action}
          state={state}
          pending="Saving password"
          submit="Save new password"
        >
          <p className="text-muted">Changing your password signs you out on all devices.</p>
          <NewPasswordFields state={state} label="New password" />
        </AuthForm>
      )}
      <Link href="/sign-in" className="link-row self-start text-sm">
        Back to sign in
      </Link>
    </>
  );
}
