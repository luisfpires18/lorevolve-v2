import type { Metadata } from 'next';
import Link from 'next/link';
import { authSettings } from '../../../modules/account/server';
import { Notice } from '../../../ui/notice';
import { ForgotForm } from './forgot-form.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  const { turnstileSiteKey } = authSettings();
  return (
    <>
      <h1>Reset your password</h1>
      <p className="text-muted">Enter your account email and we will send you a reset link.</p>
      {turnstileSiteKey ? (
        <ForgotForm siteKey={turnstileSiteKey} />
      ) : (
        <Notice>Password reset is not available on this site yet.</Notice>
      )}
      <p className="text-sm">
        <Link href="/sign-in" className="link-row">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
