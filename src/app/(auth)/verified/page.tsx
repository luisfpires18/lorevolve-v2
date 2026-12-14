import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getActor } from '../../../modules/account/server';
import { Notice } from '../../../ui/notice';
import { ResendForm } from '../resend-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Email verification' };

interface Props {
  searchParams: Promise<{ error?: string }>;
}

// Where a verification link lands: into the account when it worked, here when it did not.
export default async function VerifiedPage({ searchParams }: Props) {
  const { error } = await searchParams;
  if (!error && (await getActor(await headers()))) redirect('/account');
  return (
    <>
      <h1>Email verification</h1>
      {error ? (
        <>
          <Notice tone="error">This verification link is invalid or has expired.</Notice>
          <ResendForm />
          <p className="text-sm text-muted">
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
