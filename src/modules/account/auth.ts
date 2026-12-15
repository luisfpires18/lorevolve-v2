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
    // The sign-up screen answers the same for a taken address, so the owner is told by email.
    onExistingUserSignUp: ({ user }: { user: { email: string } }) =>
      sendEmail({
        to: user.email,
        subject: 'You already have a LorEvolve account',
        text: `Someone tried to create a LorEvolve account with this email address, and you already have one.\n\nSign in: ${appUrl ?? ''}/sign-in\nForgot your password? ${appUrl ?? ''}/forgot-password\n\nIf this was not you, ignore this email.`,
      }),
    sendResetPassword: ({ user, url }: Message) =>
      sendEmail({
        to: user.email,
        subject: 'Reset your LorEvolve password',
        text: `Reset your password: ${url}\n\nIf you did not ask for this, ignore this email.`,
      }),
  },
  // Set by this module's own operations, never through the auth API.
  user: {
    additionalFields: {
      theme: { type: 'string', input: false, defaultValue: 'system' },
      accent: { type: 'string', input: false, defaultValue: '#dc143c' },
      useUniverseAccent: { type: 'boolean', input: false, defaultValue: true },
      avatarKey: { type: 'string', input: false, required: false },
    },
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
  // The name changes through renameAccount, which applies this module's rules.
  disabledPaths: ['/update-user'],
  rateLimit: { enabled: true, storage: 'database' },
  advanced: {
    // Cloudflare sets CF-Connecting-IP and replaces any client-sent value.
    ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    backgroundTasks: { handler: waitUntil },
  },
  plugins: [captcha({ provider: 'cloudflare-turnstile', secretKey: turnstileSecret ?? '' })],
  telemetry: { enabled: false },
});
