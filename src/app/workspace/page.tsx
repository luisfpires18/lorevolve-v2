import type { Metadata } from 'next';
import { CollectionHeader } from '../../ui/collection';
import { Chooser } from './chooser.client';
import { listUniverses } from '../../modules/universe/server';
import { Button } from '../../ui/button';
import { Notice } from '../../ui/notice';
import { requireActor } from '../actor';
import { SessionCheck } from '../session-check.client';
import { createAction } from './actions';
import { CreateUniverse } from './create.client';
import { EmptyWorkspace } from './empty';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'My Universes' };

export default async function WorkspacePage() {
  const actor = await requireActor('/workspace');
  const universes = await listUniverses(actor).catch(() => null);
  const create = <CreateUniverse create={createAction.bind(null, actor.id)} />;
  return (
    <>
      <SessionCheck actor={actor.id} />
      <div className="universe-chooser grid min-w-0 gap-4 sm:gap-5">
        {!universes?.length && <CollectionHeader title="My Universes" />}
        {!universes ? (
          <div className="mt-6 max-w-xl">
            <Notice tone="error">
              Could not load your universes. Check your connection and reload the page.
            </Notice>
            <form action="/workspace" method="get" className="mt-4">
              <Button type="submit">Reload universes</Button>
            </form>
          </div>
        ) : universes.length ? (
          <Chooser
            worlds={universes.map(({ id, name, description, iconKey, coverKey }) => ({
              id,
              name,
              description,
              iconKey,
              coverKey,
            }))}
          >
            {create}
          </Chooser>
        ) : (
          <EmptyWorkspace>{create}</EmptyWorkspace>
        )}
      </div>
    </>
  );
}
