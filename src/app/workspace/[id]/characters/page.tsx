import { CollectionPage } from '../_collection/collection-page';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Characters' };
export default async function CharactersPage({ params }: { params: Promise<{ id: string }> }) {
  return <CollectionPage id={(await params).id} domain="character" />;
}
