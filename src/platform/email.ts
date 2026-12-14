import { env } from 'cloudflare:workers';

// Without a Resend key (`re_...`) and a sender, email is off and public signup stays disabled.
// Deploys require the secret to exist, so an environment without a key holds the value `unset`.
export const emailConfigured = Boolean(env.RESEND_API_KEY?.startsWith('re_') && env.EMAIL_FROM);

interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Sends one transactional email through Resend. Throws when Resend refuses or is unreachable. */
export async function sendEmail({ to, subject, text }: Email): Promise<void> {
  if (!emailConfigured) throw new Error('Email is not configured');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text }),
    signal: AbortSignal.timeout(15_000),
  });
  // Status only: the body and recipient never reach the logs.
  if (!response.ok) throw new Error(`Resend refused the email: ${String(response.status)}`);
}
