import { CollectionPage } from '../_collection/collection-page';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Factions' };
export default async function FactionsPage({ params }: { params: Promise<{ id: string }> }) {
  return <CollectionPage id={(await params).id} domain="faction" />;
}
