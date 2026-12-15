import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authSettings } from '../../../modules/account/server';
import { currentActor } from '../../actor';
import { Notice } from '../../../ui/notice';
import { AccessForm } from '../access-form.client';
import { SessionCheck } from '../../session-check.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create an account' };

export default async function SignUpPage() {
  if (await currentActor()) redirect('/workspace');
  const { turnstileSiteKey, signUpOpen } = authSettings();
  return (
    <>
      <SessionCheck actor="" />
      <h1>Create an account</h1>
      {signUpOpen && turnstileSiteKey ? (
        <AccessForm mode="register" siteKey={turnstileSiteKey} />
      ) : (
        <Notice>Registration is closed.</Notice>
      )}
      {turnstileSiteKey ? (
        <p className="border-t border-border pt-4 text-sm text-muted">
          Already have an account? <Link href="/sign-in">Sign in</Link>
        </p>
      ) : null}
    </>
  );
}
