import { CollectionPage } from '../_collection/collection-page';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Locations' };
export default async function LocationsPage({ params }: { params: Promise<{ id: string }> }) {
  return <CollectionPage id={(await params).id} domain="location" />;
}
