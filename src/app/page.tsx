import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { authSettings } from '../modules/account/server';
import { currentActor } from './actor';
import { Landing } from './landing';
import { SessionCheck } from './session-check.client';

const DESCRIPTION =
  'LorEvolve is a workspace for building fictional worlds. It is at an early stage: accounts and a private workspace work today.';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  description: DESCRIPTION,
  openGraph: { title: 'LorEvolve', description: DESCRIPTION, type: 'website' },
};

// The public landing page. A signed-in visitor goes to their workspace.
export default async function HomePage() {
  if (await currentActor()) redirect('/workspace');
  const { signUpOpen, turnstileSiteKey } = authSettings();
  return (
    <>
      <SessionCheck actor="" />
      <Landing signUpOpen={signUpOpen} signInOpen={Boolean(turnstileSiteKey)} />
    </>
  );
}
