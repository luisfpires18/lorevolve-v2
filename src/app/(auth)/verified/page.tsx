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
        </>
      ) : (
        <>
          <Notice>Your email is verified.</Notice>
          <p>
            <Link href="/sign-in">Sign in</Link>
          </p>
        </>
      )}
    </>
  );
}
