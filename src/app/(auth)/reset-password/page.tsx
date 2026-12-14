import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice } from '../../../ui/notice';
import { ResetForm } from './reset-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Choose a new password' };

interface Props {
  searchParams: Promise<{ token?: string; error?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, error } = await searchParams;
  return (
    <>
      <h1>Choose a new password</h1>
      {token && !error ? (
        <ResetForm token={token} />
      ) : (
        <>
          <Notice tone="error">This link is invalid, has expired or was already used.</Notice>
          <p className="flex flex-wrap gap-x-6">
            <Link href="/forgot-password" className="link-row">
              Request a new link
            </Link>
            <Link href="/sign-in" className="link-row">
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </>
  );
}
