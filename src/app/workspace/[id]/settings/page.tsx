import { notFound } from 'next/navigation';
import { requireActor } from '@/app/actor';
import { SessionCheck } from '@/app/session-check.client';
import { readUniverse } from '@/modules/universe/server';
import { saveSettings } from './actions';
import { UniverseImages } from './images.client';
import { UniverseSettings } from './settings.client';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Universe settings' };

export default async function SettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor(`/workspace/${id}/settings`);
  const universe = await readUniverse(actor, id);
  if (!universe) notFound();
  const { version, coverKey, iconKey, name, description, accent } = universe;
  return (
    <>
      <SessionCheck actor={actor.id} />
      <h1>Universe settings</h1>
      <UniverseSettings
        key={id}
        initial={{ name, description, accent }}
        accountAccent={actor.accent}
        enabled={actor.useUniverseAccent}
        save={saveSettings.bind(null, id, version)}
      >
        <UniverseImages id={id} version={version} coverKey={coverKey} iconKey={iconKey} />
      </UniverseSettings>
    </>
  );
}
