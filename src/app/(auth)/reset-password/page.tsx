import type { Metadata } from 'next';
import { ResetForm } from './reset-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };

interface Props {
  searchParams: Promise<{ token?: string | string[]; error?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, error } = await searchParams;
  return (
    <>
      <h1>Choose a new password</h1>
      <ResetForm token={!error && typeof token === 'string' ? token : undefined} />
    </>
  );
}
