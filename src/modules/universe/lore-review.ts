import { readings } from './links';
import { diplomaticTargets, linksOf, linkDomain } from '../faction';
import { sourceName } from './mention-label';
import { incomingMentions } from './mentions';
import { children, isNested } from '../lore';
import { and, eq, exists, sql } from 'drizzle-orm';
import { db } from '../../platform/db';
import { type Change, type Entry, type MentionTarget, type Lore, backlinks } from '../lore';
import { cleanupLoreImages, stageLoreImage, verifyLoreImage } from '../lore/server';
import { type Domain, landscape } from './collections';
import { loreImageReferences, prepareLore, previewLore, snapshot } from './lore';
import {
  type Connection,
  type Proposal,
  lookup,
  summary,
  live,
  verdict,
  recordDomain,
  scoped,
} from './review-guards';
import { mcpConnections as c, proposals as p } from './schema';
import { imageFingerprint, imageResult } from './image-request';

type Input = { domain?: Domain; requestId: string; batchId?: string; version: number };
type Picture = Input & { id: string; base64?: string; crop?: unknown; remove?: boolean };
const actor = (conn: Connection) => ({ id: conn.ownerId });
const current = (conn: Connection, domain?: Domain) =>
  snapshot(actor(conn), conn.universeId, domain);
const byRequest = (conn: Connection, input: Input) =>
  lookup(conn, eq(p.requestId, input.requestId));

function category(change: Change, domain: Domain = 'lore') {
  if (change.op === 'entry' || change.op === 'type')
    return domain + (change.create ? '.create' : '.update');
  return domain + '.' + change.op;
}

function mentionLabels(targets: MentionTarget[], change: Change, prior?: Entry) {
  const names = new Map<string, string>();
  const spans = change.op === 'entry' ? change.description : [];
  for (const span of [...(prior?.description ?? []), ...spans])
    if ('mention' in span) names.set('mention:' + span.mention, 'Unavailable entry');
  for (const entry of targets) {
    const key = 'mention:' + entry.id;
    if (!entry.trashed && names.has(key)) names.set(key, entry.name);
  }
  return names;
}

function fieldLabels(state: Lore, change: Change, prior?: Entry) {
  const mapping = change.op === 'restore' ? change.mapping : undefined;
  const fields = new Set([
    ...Object.keys(prior?.values ?? {}),
    ...Object.keys(change.op === 'entry' ? change.values : {}),
    ...Object.values(mapping ?? {}),
  ]);
  return [...state.types, prior?.snapshot, prior, 'fields' in change ? change : undefined]
    .flatMap((item) => item?.fields ?? [])
    .filter((field) => fields.has(field.id));
}

function parentLabels(names: Map<string, string>, state: Lore, change: Change, prior?: Entry) {
  const parents = new Set<unknown>();
  if (prior && isNested(prior)) parents.add(prior.profile.parentId);
  if (
    'profile' in change &&
    change.profile &&
    typeof change.profile === 'object' &&
    'parentId' in change.profile
  )
    parents.add(change.profile.parentId);
  for (const entry of state.entries)
    if (parents.has(entry.id) && !entry.trashed) names.set(entry.id, entry.name);
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;
function labelsFor({ state, targets, domain }: Snapshot, change: Change) {
  const prior = state.entries.find((r) => r.id === change.id);
  const names = mentionLabels(targets, change, prior);
  if (['location', 'faction'].includes(domain)) parentLabels(names, state, change, prior);
  const oldType = state.types.find((r) => r.id === change.id);
  const ids = new Set([prior?.typeId, oldType?.parentId]);
  if ('typeId' in change) ids.add(change.typeId);
  if ('parentId' in change) ids.add(change.parentId);
  for (const type of state.types) if (ids.has(type.id)) names.set(type.id, type.name);
  if (prior?.snapshot) names.set(prior.typeId, prior.snapshot.name);
  fieldLabels(state, change, prior).forEach((field) => names.set(field.id, field.name));
  return Object.fromEntries(names);
}

function previous({ state, domain }: Snapshot, id: string, external: string[]) {
  const item = [...state.entries, ...state.types].find((r) => r.id === id);
  if (!item) return {};
  const ids = new Set([id]);
  for (const parent of ids) {
    for (const type of state.types) if (type.parentId === parent && !type.trashed) ids.add(type.id);
  }
  const affected = [
    ...state.types.filter((t) => ids.has(t.id) && t.id !== id),
    ...state.entries.filter((e) => ids.has(e.typeId) && !e.trashed),
    ...(domain === 'lore' ? backlinks(state, id) : []),
    ...(domain === 'location' || domain === 'faction' ? children(state, id) : []),
  ];
  return { ...item, affected: [...affected.map((r) => r.name), ...external] };
}

function mutations(
  conn: Connection,
  decisionId: string,
  version: number,
  state: Lore,
  id: string,
  domain: Domain,
) {
  const accepted = exists(
    db
      .select({ id: p.id })
      .from(p)
      .where(
        and(
          eq(p.connectionId, conn.id),
          eq(p.decisionId, decisionId),
          sql`${p.status} in ('approved','automatic')`,
        ),
      ),
  );
  return prepareLore(actor(conn), conn.universeId, version, state, [id], domain, accepted);
}

async function reviewBefore(
  conn: Connection,
  base: Snapshot,
  change: Change,
  kind: string,
  fingerprint?: string,
) {
  const external =
    kind === 'lore.trash' || kind === 'lore.erase'
      ? (await incomingMentions(actor(conn), conn.universeId, change.id)).map(sourceName)
      : [];
  const linked = readings(base.state, base.domain, change.id, base.endpoints);
  return JSON.stringify({
    linked: linked.map((row) => ({ id: row.id, domain: row.domain })),
    ...previous(base, change.id, [
      ...external,
      ...linked.map((row) => row.label + ' · ' + (row.name ?? 'Unavailable')),
    ]),
    labels: reviewLabels(base, change),
    fingerprint,
  });
}

async function submit(conn: Connection, input: Input, change: Change, fingerprint?: string) {
  const grant = await db.select({ name: c.name }).from(c).where(live(conn)).get();
  if (!grant) throw new Error('Access revoked.');
  const base = await current(conn, input.domain);
  const { version, requestId } = input;
  const kind = category(change, input.domain);
  const decisionId = crypto.randomUUID();
  const id = crypto.randomUUID();
  const now = Date.now();
  const status =
    version === base.version ? verdict(conn, version, true, kind) : sql<string>`'stale'`;
  const insert = db
    .insert(p)
    .values({
      id,
      decisionId,
      kind,
      version,
      requestId,
      actorId: conn.ownerId,
      universeId: conn.universeId,
      requester: grant.name,
      connectionId: conn.id,
      batchId: input.batchId ?? id,
      createdAt: now,
      before: await reviewBefore(conn, base, change, kind, fingerprint),
      after: JSON.stringify(change),
      status,
      decidedAt: sql`case when (${status})='pending' then null else ${now} end`,
    })
    .onConflictDoNothing({ target: [p.connectionId, p.requestId] });
  if (version !== base.version) await insert;
  else {
    const state = previewLore(base, change);
    await db.batch([
      insert,
      ...mutations(conn, decisionId, version, state, change.id, base.domain),
    ]);
  }
  const saved = await byRequest(conn, input);
  if (!saved) throw new Error('Change unavailable.');
  return saved;
}

export async function proposeLore(conn: Connection, input: Input & { change: Change }) {
  const row = (await byRequest(conn, input)) ?? (await submit(conn, input, input.change));
  if (
    row.kind === category(input.change, input.domain) &&
    row.after === JSON.stringify({ id: input.change.id }) &&
    row.version === input.version
  )
    return summary(row);
  if (
    row.kind !== category(input.change, input.domain) ||
    row.after !== JSON.stringify(input.change) ||
    row.version !== input.version
  )
    throw new Error('Request already used.');
  return summary(row);
}

export async function proposePicture(conn: Connection, input: Picture) {
  // Lore was the default collection in the original MCP request shape.
  const fingerprint = await imageFingerprint(
    input.domain === 'lore' ? { ...input, domain: undefined } : input,
  );
  const domain = input.domain ?? 'lore';
  const kind = domain + '.image';
  const prior = await byRequest(conn, input);
  if (prior) return imageResult(prior, fingerprint, kind, input);
  const { state, version } = await current(conn, input.domain);
  const item = state.entries.find((e) => e.id === input.id && !e.trashed);
  if (!item || version !== input.version) throw new Error('Entry unavailable.');
  const id = conn.universeId;
  const image = input.remove
    ? null
    : await stageLoreImage(id, item.image, {
        ...input,
        landscape: landscape[domain],
      });
  try {
    const row = await submit(conn, input, { op: 'image', id: item.id, image }, fingerprint);
    return imageResult(row, fingerprint, kind, input);
  } finally {
    const keys = [item.image, image].filter((k): k is string => !!k);
    await cleanupLoreImages(id, () => loreImageReferences(actor(conn), id), keys);
  }
}

export async function decideLore(row: Proposal, decisionId: string) {
  const { version, kind, universeId, actorId: ownerId } = row;
  const conn = { id: row.connectionId, universeId, ownerId };
  const change = JSON.parse(row.after) as Change;
  const domain = recordDomain(kind);
  if (!domain) throw new Error('Expected a collection review.');
  const base = await current(conn, domain);
  const update = db
    .update(p)
    .set({ decisionId, decidedAt: Date.now(), status: verdict(conn, version, false, kind) })
    .where(and(scoped(actor(conn), universeId), eq(p.id, row.id), eq(p.status, 'pending')));
  if (base.version !== version) {
    await update;
    return;
  }
  if (change.op === 'image' && change.image && !(await verifyLoreImage(universeId, change.image)))
    throw new Error('Missing image.');
  const state = previewLore(base, change);
  const [, , , pending] = await db.batch([
    update,
    ...mutations(conn, decisionId, version, state, change.id, base.domain),
  ]);
  if (change.op === 'erase') await cleanProposal({ ...row, status: 'approved' }, pending);
}

export async function cleanProposal(row: Proposal, pending: { key: string }[] = []) {
  if (!/[.](image|erase)$/.test(row.kind) || row.status === 'pending') return;
  const keys = [row.before, row.after]
    .map((raw) => (JSON.parse(raw) as { image?: string }).image)
    .filter((k): k is string => !!k);
  keys.push(...pending.map((item) => item.key));
  const id = row.universeId;
  if (keys.length)
    await cleanupLoreImages(id, () => loreImageReferences({ id: row.actorId }, id), keys);
}

function reviewLabels(base: Snapshot, change: Change) {
  const labels = labelsFor(base, change);
  const prior = base.state.entries.find((e) => e.id === change.id);
  const factions = base.domain === 'faction' ? diplomaticTargets(base.state.entries) : [];
  for (const link of [...linksOf(prior), ...linksOf(change)]) {
    const domain = linkDomain[link.kind];
    const targets = domain === 'faction' ? factions : base.endpoints;
    const target = targets.find((e) => e.domain === domain && e.id === link.target);
    labels[domain + ':' + link.target] = target?.name ?? 'Unavailable';
  }
  return labels;
}
