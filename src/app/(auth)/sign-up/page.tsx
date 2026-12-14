import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authSettings } from '../../../modules/account/server';
import { currentActor } from '../../actor';
import { Notice } from '../../../ui/notice';
import { SignUpForm } from './sign-up-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create an account' };

export default async function SignUpPage() {
  if (await currentActor()) redirect('/workspace');
  const { turnstileSiteKey, signUpOpen } = authSettings();
  return (
    <>
      <h1>Create an account</h1>
      {signUpOpen && turnstileSiteKey ? (
        <SignUpForm siteKey={turnstileSiteKey} />
      ) : (
        <Notice>Registration is closed. Existing accounts can still sign in.</Notice>
      )}
      <p className="text-sm text-muted">
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </>
  );
}
