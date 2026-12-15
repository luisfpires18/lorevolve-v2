import type { ReactNode } from 'react';
import { authMessage } from '../../modules/account';
import { Field } from '../../ui/field';
import { Notice } from '../../ui/notice';
import { SubmitButton } from '../../ui/submit-button.client';
import { Turnstile } from '../../ui/turnstile.client';
import { focusOnMount, type FormState } from './form-state';

interface Props {
  action: (data: FormData) => void;
  state: FormState;
  children: ReactNode;
  siteKey?: string;
  submit: string;
  pending: string;
}

export function AuthForm({ action, state, children, siteKey, submit, pending }: Props) {
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.failure && !state.field ? (
        <Notice key={`error-${String(state.attempt)}`} tone="error" ref={focusOnMount}>
          {authMessage(state.failure)}
        </Notice>
      ) : null}
      {children}
      {siteKey ? <Turnstile key={state.attempt} siteKey={siteKey} /> : null}
      <SubmitButton pending={pending}>{submit}</SubmitButton>
    </form>
  );
}

export function fieldError(state: FormState, field: FormState['field']) {
  if (state.failure && state.field === field) {
    return { error: authMessage(state.failure), ref: focusOnMount };
  }
  return {};
}

export function EmailField({ state }: { state: FormState }) {
  return (
    <Field
      key={state.attempt}
      name="email"
      label="Email"
      type="email"
      autoComplete="email"
      required
      defaultValue={state.email}
      {...fieldError(state, 'email')}
    />
  );
}

export function NewPasswordFields({ state, label }: { state: FormState; label: string }) {
  return (
    <>
      <Field
        key={state.attempt}
        name="password"
        label={label}
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="Use 8 to 128 characters."
        {...fieldError(state, 'password')}
      />
      <Field
        name="confirmation"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        required
        {...fieldError(state, 'confirmation')}
      />
    </>
  );
}
