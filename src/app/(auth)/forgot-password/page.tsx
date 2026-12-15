import type { Metadata } from 'next';
import Link from 'next/link';
import { authSettings } from '../../../modules/account/server';
import { Notice } from '../../../ui/notice';
import { LinkRequest } from '../request-link.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPasswordPage() {
  const { turnstileSiteKey, signUpOpen } = authSettings();
  return (
    <>
      <h1>Reset your password</h1>
      {turnstileSiteKey && signUpOpen ? (
        <LinkRequest purpose="reset" siteKey={turnstileSiteKey} />
      ) : (
        <Notice>Password reset is unavailable. Try again later.</Notice>
      )}
      <p className="text-sm">
        <Link href="/sign-in" className="link-row">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
