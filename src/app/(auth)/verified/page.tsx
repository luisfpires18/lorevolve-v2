import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authSettings } from '../../../modules/account/server';
import { currentActor } from '../../actor';
import { Notice } from '../../../ui/notice';
import { LinkRequest } from '../request-link.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Email verification' };

interface Props {
  searchParams: Promise<{ error?: string }>;
}

// Where a verification link lands: into the workspace when it worked, here when it did not.
export default async function VerifiedPage({ searchParams }: Props) {
  const { signUpOpen } = authSettings();
  const { error } = await searchParams;
  if (!error && (await currentActor())) redirect('/workspace');
  return (
    <>
      <h1>Email verification</h1>
      {error ? (
        <>
          <Notice tone="error">This verification link is invalid or has expired.</Notice>
          {signUpOpen ? (
            <LinkRequest purpose="verify" />
          ) : (
            <Notice>Verification emails are unavailable.</Notice>
          )}
          <p className="border-t border-border pt-4 text-sm text-muted">
            Already verified? <Link href="/sign-in">Sign in</Link>
          </p>
        </>
      ) : (
        <>
          {/* Reached with no session: a used link, or a direct visit. Nothing here proves which. */}
          <Notice>A verification link works once. If you already used yours, sign in.</Notice>
          <p>
            <Link href="/sign-in" className="link-row">
              Sign in
            </Link>
          </p>
        </>
      )}
    </>
  );
}
