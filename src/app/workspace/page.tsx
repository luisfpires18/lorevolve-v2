import { EmptyWorkspace } from './empty';
import type { Metadata } from 'next';
import Link from 'next/link';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Workspace' };

// The private home. Nothing can be created yet, and the page says so instead of showing
// actions that do not work.
export default async function WorkspacePage() {
  const actor = await requireActor('/workspace');
  return (
    <>
      <SessionCheck actor={actor.id} />
      <h1>Workspace</h1>
      <div className="mt-6">
        <EmptyWorkspace />
      </div>
      <p className="mt-6">
        <Link href="/account" className="link-row">
          Manage your account
        </Link>
      </p>
    </>
  );
}
