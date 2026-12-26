export interface MentionSource {
  id: string;
  name: string;
  target: string;
  domain: 'character' | 'location' | 'faction';
  trashed: boolean;
}

const sourceLabels = {
  character: 'Character',
  location: 'Location',
  faction: 'Faction',
} satisfies Record<MentionSource['domain'], string>;

export function sourceName(source: MentionSource) {
  const label = sourceLabels[source.domain];
  return label + ' · ' + source.name + (source.trashed ? ' (in Trash)' : '');
}
