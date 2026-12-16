import { accentRule, effectiveAccent } from '../../../ui/accent';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { readUniverse } from '../../../modules/universe/server';
import { requireActor } from '../../actor';
import './shell.css';
import { WorkspaceNavigation } from './navigation.client';

export default async function SelectedLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: ReactNode;
}) {
  const { id } = await params;
  const actor = await requireActor('/workspace/' + encodeURIComponent(id));
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  return (
    <>
      <style id="universe-accent" data-accent={universe.accent ?? undefined}>
        {accentRule(effectiveAccent(actor, universe.accent ?? undefined), true)}
      </style>
      <WorkspaceNavigation
        universe={{
          id: universe.id,
          name: universe.name,
          iconKey: universe.iconKey,
          coverKey: universe.coverKey,
        }}
      >
        {children}
      </WorkspaceNavigation>
    </>
  );
}
