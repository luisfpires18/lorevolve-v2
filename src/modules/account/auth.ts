import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { captcha } from 'better-auth/plugins/captcha';
import { db } from '../../platform/db';
import { emailConfigured, sendEmail } from '../../platform/email';
import { appUrl, authSecret, turnstileSecret, waitUntil } from '../../platform/runtime';
import * as schema from './schema';

interface Message {
  user: { email: string };
  url: string;
}

export const auth = betterAuth({
  baseURL: appUrl,
  secret: authSecret,
  database: drizzleAdapter(db, { provider: 'sqlite', schema }),
  emailAndPassword: {
    enabled: true,
    // Public signup opens only when email can be delivered.
    disableSignUp: !emailConfigured,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }: Message) =>
      sendEmail({
        to: user.email,
        subject: 'Reset your LorEvolve password',
        text: `Reset your password: ${url}\n\nIf you did not ask for this, ignore this email.`,
      }),
  },
  emailVerification: {
    sendOnSignUp: true,
    // An interrupted registration recovers here: signing in sends a new link.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }: Message) =>
      sendEmail({
        to: user.email,
        subject: 'Verify your LorEvolve email',
        text: `Verify your email: ${url}`,
      }),
  },
  // Stored in D1 so limits hold across isolates.
  rateLimit: { enabled: true, storage: 'database' },
  advanced: {
    // Cloudflare sets CF-Connecting-IP and replaces any client-sent value.
    ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    backgroundTasks: { handler: waitUntil },
  },
  plugins: [captcha({ provider: 'cloudflare-turnstile', secretKey: turnstileSecret ?? '' })],
  telemetry: { enabled: false },
});
