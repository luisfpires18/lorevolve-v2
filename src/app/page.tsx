import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentActor } from './actor';
import { SessionCheck } from './session-check.client';

// Placeholder until the public landing page (#5). A signed-in visitor goes to their workspace.
export default async function HomePage() {
  if (await currentActor()) redirect('/workspace');
  return (
    <>
      <SessionCheck actor="" />
      <h1>LorEvolve</h1>
      <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/sign-in" className="link-row">
          Sign in
        </Link>
        <Link href="/sign-up" className="link-row">
          Create an account
        </Link>
      </p>
    </>
  );
}
