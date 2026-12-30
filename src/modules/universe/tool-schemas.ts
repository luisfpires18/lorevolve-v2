import type { Domain } from './collections';
import { z } from 'zod';
import { RequestFields } from './review-policy';
import { ENTRY_MAX_BYTES, PICTURE_MAX_BYTES } from '../../media/limits';
import { characterChangeSchema, characterQuerySchema, statuses } from '../character';
import { factionChangeSchema, factionQuerySchema } from '../faction';
import { locationChangeSchema, locationQuerySchema } from '../location';
import { querySchema, trashQuerySchema, typeQuerySchema, changeSchema } from '../lore';
import { MetadataPatch } from './metadata';
// Collection IDs already in storage retain their exact spelling on retry.
const key = z.string().min(1).max(96);
const proposal = { requestId: key, batchId: key.optional(), version: RequestFields.version };
const fraction = z.number().min(0).max(1);
export const picture = z
  .strictObject({
    ...proposal,
    id: z.uuid(),
    base64: z
      .string()
      .min(1)
      .max(Math.ceil(ENTRY_MAX_BYTES / 3) * 4)
      .optional(),
    crop: z
      .strictObject({ x: fraction, y: fraction, width: fraction, height: fraction })
      .optional(),
    remove: z.boolean().optional(),
  })
  .refine((value) =>
    value.remove ? !value.base64 && !value.crop : !!value.base64 || !!value.crop,
  );
export const schemas = {
  current_universe: z.strictObject({}),
  propose_change: z.strictObject({ ...RequestFields, patch: MetadataPatch }),
  change_status: z.strictObject({ id: z.uuid() }),
  propose_image: z.strictObject({
    ...RequestFields,
    kind: z.enum(['cover', 'icon']),
    base64: z
      .string()
      .min(1)
      .max(Math.ceil(PICTURE_MAX_BYTES / 3) * 4),
    crop: z
      .strictObject({ x: fraction, y: fraction, width: fraction, height: fraction })
      .optional(),
  }),
  lore_types: typeQuerySchema,
  lore_entries: querySchema,
  lore_detail: z.strictObject({ id: z.uuid() }),
  lore_backlinks: z.strictObject({ id: z.uuid() }),
  lore_trash: trashQuerySchema,
  propose_lore: z.strictObject({ ...proposal, change: changeSchema }),
  propose_lore_image: picture,
  character_types: typeQuerySchema,
  characters: characterQuerySchema,
  character_detail: z.strictObject({ id: z.uuid() }),
  character_trash: trashQuerySchema,
  propose_character: z.strictObject({
    ...proposal,
    change: characterChangeSchema,
  }),
  propose_character_image: picture,
  location_types: typeQuerySchema,
  locations: locationQuerySchema,
  location_detail: z.strictObject({ id: z.uuid() }),
  location_trash: trashQuerySchema,
  propose_location: z.strictObject({
    ...proposal,
    change: locationChangeSchema,
  }),
  propose_location_image: picture,
  faction_types: typeQuerySchema,
  factions: factionQuerySchema,
  faction_detail: z.strictObject({ id: z.uuid() }),
  faction_trash: trashQuerySchema,
  propose_faction: z.strictObject({
    ...proposal,
    change: factionChangeSchema,
  }),
  propose_faction_image: picture,
};
const descriptions = {
  faction_types: 'List nested faction types and their custom field definitions.',
  factions:
    'Search factions by name or alias, status, type, fields, parentId (null for roots) or ancestorId (inclusive subtree). Returns summaries and version.',
  faction_detail:
    'Read a faction or type with effective fields, ancestors and direct children. Lore mentions reference lore_detail IDs.',
  faction_trash: 'Search recoverable factions and types.',
  propose_faction:
    'Use the factions version and a unique requestId. For creation use a lowercase UUID and create:true. Use profile.links for explicit member (assignments with optional rank, role, start, end and leader, omit assignments to retain history) or allegiance with target Character ID. Use Location targets for one capital, one headquarters and multiple territory links. Territory accepts former:true even without dates, optional start and an optional end only for former holdings. Use Faction targets for alliance or war (symmetric, store once) and tribute (payer to recipient). Submit the full list to change it. Supply complete entries with aliases, status and parentId (null for roots) in profile. Optional founded and dissolved accept signed years or ISO dates. Restore and erase require review.',
  propose_faction_image:
    'Upload, crop or remove a private faction picture using the same limits as propose_lore_image.',
  location_types:
    'Read nested location types and their own field definitions. Type parents control inheritance only.',
  locations:
    'Search names and aliases. Filter by status, type subtree, fields, direct parentId (null for roots) or ancestorId (inclusive subtree). Returns version.',
  location_detail:
    'Read a place with ancestors in root order, direct children, effective fields and Lore mentions, or a location type.',
  location_trash: 'Search trashed locations and types with recovery snapshots.',
  propose_location:
    'Use locations version, unique requestId and optional batchId. Create with lowercase UUID and create:true. Submit complete type or entry. Set profile.parentId to a location ID or null for a root. Mentions reference active Lore. Restore and erase require review.',
  propose_location_image:
    'Upload up to 6 MiB, re-crop a private landscape with a normalized 16:9 rectangle or remove:true. Reuse requestId on retry.',
  character_types:
    'List character types with custom definitions. Returns the shared collection version.',
  characters:
    'Search by name or alias and filter by status, type subtree and typed fields. Returns summaries and version.',
  character_detail:
    'Read a complete active character profile or type including effective fields. Mentions reference lore_detail IDs.',
  character_trash: 'Search trashed characters and types with recovery snapshots.',
  propose_character:
    'Use characters version and a unique requestId. For new types and characters supply a lowercase UUID and create:true. Use op entry with full profile, aliases, status (' +
    statuses.join(', ') +
    '), optional signed years or ISO dates, manual age, fields and values. Mentions target active Lore. Restore and erase require review.',
  propose_character_image:
    'Upload, crop or remove a private character portrait. Same constraints as propose_lore_image.',
  lore_types:
    'List nested lore types with parent IDs and own fields. Omit parentId for all levels or use null for roots. Returns the Lore version.',
  lore_entries:
    'Search active entry summaries by name, type subtree and exact typed values keyed by field UUID. Returns the Lore version.',
  lore_detail:
    'Read a type or entry with effective fields, structured mentions and local definitions.',
  lore_backlinks:
    'List active Lore, Character, Location and Faction references to a Lore entry, identified by domain and ID.',
  lore_trash: 'Search recoverable types and entries with original definitions.',
  propose_lore:
    'Use version from lore_types or lore_entries. Supply a new lowercase UUID and create:true for new records. Send complete fields and values on edits. Restore may map source field IDs to target IDs. Restore and erase require review. Reuse requestId on retry.',
  propose_lore_image:
    'Use the Lore version and entry ID. Upload base64 up to 6 MiB, re-crop with a normalized square rectangle, or remove:true. Reuse requestId on retry.',
  current_universe: 'Read the authorized universe and its current version.',
  propose_change:
    'Propose metadata changes against the current version. Reuse requestId on retry. Set accent to null to inherit.',
  change_status: 'Read the decision on your proposal by its ID.',
  propose_image:
    'Propose a private image up to 2 MiB as standard base64. Optional normalized crop (16:9 cover or square icon). Reuse requestId on retry.',
};
export const tools = Object.entries(schemas).map(([name, schema]) => ({
  name,
  description: descriptions[name as keyof typeof descriptions],
  inputSchema: z.toJSONSchema(schema, { io: 'input' }),
}));

type CollectionTool = Exclude<
  keyof typeof schemas,
  'current_universe' | 'propose_change' | 'change_status' | 'propose_image'
>;
export type ReadTool = Exclude<CollectionTool, `propose_${string}`>;

export const toolDomains = {
  lore_types: 'lore',
  lore_entries: 'lore',
  lore_detail: 'lore',
  lore_backlinks: 'lore',
  lore_trash: 'lore',
  propose_lore: 'lore',
  propose_lore_image: 'lore',
  character_types: 'character',
  characters: 'character',
  character_detail: 'character',
  character_trash: 'character',
  propose_character: 'character',
  propose_character_image: 'character',
  location_types: 'location',
  locations: 'location',
  location_detail: 'location',
  location_trash: 'location',
  propose_location: 'location',
  propose_location_image: 'location',
  faction_types: 'faction',
  factions: 'faction',
  faction_detail: 'faction',
  faction_trash: 'faction',
  propose_faction: 'faction',
  propose_faction_image: 'faction',
} as const satisfies Record<CollectionTool, Domain>;
