import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { safeNext } from '../../../modules/account';
import { authSettings } from '../../../modules/account/server';
import { currentActor } from '../../actor';
import { SessionCheck } from '../../session-check.client';
import { Notice } from '../../../ui/notice';
import { AccessForm } from '../access-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in' };

interface Props {
  searchParams: Promise<{ next?: string }>;
}

export default async function SignInPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next, '/workspace');
  if (await currentActor()) redirect(next);
  const { turnstileSiteKey, signUpOpen } = authSettings();
  return (
    <>
      <SessionCheck actor="" />
      <h1>Sign in</h1>
      {turnstileSiteKey ? (
        <AccessForm mode="login" siteKey={turnstileSiteKey} next={next} />
      ) : (
        <Notice>Sign-in is not available on this site yet.</Notice>
      )}
      {signUpOpen && turnstileSiteKey ? (
        <p className="border-t border-border pt-4 text-sm text-muted">
          New to LorEvolve? <Link href="/sign-up">Create an account</Link>
        </p>
      ) : null}
    </>
  );
}
