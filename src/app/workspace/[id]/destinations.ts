import type { Domain } from '@/modules/universe';
import { trashPath } from '@/ui/icon';

export const collectionPaths = {
  lore: '/lore',
  character: '/characters',
  location: '/locations',
  faction: '/factions',
} as const satisfies Record<Domain, string>;
export const factionIcon = 'M5 21V4m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1';
export const placeIcon =
  'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0';

// The rail and the overview share the same destinations, titles and symbols.
export const destinations = [
  ['', 'Overview', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z'],
  [
    collectionPaths.lore,
    'Lore',
    'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    'Browse the places and ideas in this world.',
  ],
  [
    collectionPaths.character,
    'Characters',
    'M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-3a4 4 0 0 1 0 7m1 3a5 5 0 0 1 3 5v2',
    'Explore profiles, portraits and references to Lore.',
  ],
  [
    collectionPaths.location,
    'Locations',
    placeIcon,
    'Explore places and the locations within them.',
  ],
  [
    collectionPaths.faction,
    'Factions',
    factionIcon,
    'Browse kingdoms, councils and other organizations.',
  ],
  [
    '/lore#types',
    'Types',
    'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
    'Define the fields shared by a group of entries.',
  ],
  ['/lore#trash', 'Trash', trashPath, 'Restore entries and types or delete them forever.'],
  [
    '/changes',
    'AI Changes',
    'M4 5h16M4 12h8M4 19h6m4-2 2 2 5-6',
    'Review edits proposed by your AI tools.',
  ],
  [
    '/connections',
    'MCP connections',
    'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
    'Choose which tools can access this universe.',
  ],
  [
    '/settings',
    'Universe settings',
    'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0m7 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
    'Edit the name, description, artwork and accent.',
  ],
] as const;
