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
      <section className="mt-8 rounded-control border border-border bg-surface p-6">
        <h2>No universes yet</h2>
        <p className="mt-2 text-muted">
          A universe holds one world: its lore, stories and timeline. Yours will be listed here.
          Creating one is not available yet.
        </p>
      </section>
      <p className="mt-6">
        <Link href="/account" className="link-row">
          Manage your account
        </Link>
      </p>
    </>
  );
}
