import { and, asc, desc, eq, gt, lt, ne, or } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../platform/db';
import { type Actor, type Proposal, scoped } from './review-guards';
import { proposals as p } from './schema';

const historySize = 20;
const cursor = z.tuple([
  z.enum(['newer', 'older']),
  z.coerce.number().int().nonnegative(),
  z.uuid(),
]);

function detail({
  id,
  batchId,
  kind,
  status,
  requester,
  createdAt,
  decidedAt,
  before,
  after,
}: Proposal) {
  return {
    id,
    batchId,
    kind,
    status,
    requester,
    createdAt,
    decidedAt,
    before: JSON.parse(before) as Record<string, unknown>,
    after: JSON.parse(after) as Record<string, unknown>,
  };
}

function anchor(direction: 'older' | 'newer', item?: Proposal) {
  return item ? [direction, item.createdAt, item.id].join('.') : undefined;
}

// Walk one stable (createdAt, id) boundary even when additional decisions arrive.
function historyPage(scope: ReturnType<typeof scoped>, position?: z.infer<typeof cursor>) {
  const newer = position?.[0] === 'newer';
  const compare = newer ? gt : lt;
  const order = newer ? asc : desc;
  const boundary =
    position &&
    or(
      compare(p.createdAt, position[1]),
      and(eq(p.createdAt, position[1]), compare(p.id, position[2])),
    );
  return db
    .select()
    .from(p)
    .where(and(scope, ne(p.status, 'pending'), boundary))
    .orderBy(order(p.createdAt), order(p.id))
    .limit(historySize + 1);
}

function parseCursor(page?: string | string[]) {
  if (typeof page !== 'string') return;
  const parsed = cursor.safeParse(page.split('.'));
  return parsed.data;
}

type ReviewPage = {
  pending: ReturnType<typeof detail>[];
  history: ReturnType<typeof detail>[];
  newer?: string;
  older?: string;
};

export async function listChanges(
  actor: Actor,
  id: string,
  page?: string | string[],
): Promise<ReviewPage> {
  const scope = scoped(actor, id);
  const position = parseCursor(page);
  const [pending, recent] = await db.batch([
    db
      .select()
      .from(p)
      .where(and(scope, eq(p.status, 'pending')))
      .orderBy(desc(p.createdAt), desc(p.id)),
    historyPage(scope, position),
  ]);
  if (position && !recent.length) return listChanges(actor, id);
  const more = recent.length > historySize;
  const backwards = position?.[0] === 'newer';
  if (more) recent.pop();
  if (backwards) recent.reverse();
  return {
    pending: pending.map(detail),
    history: recent.map(detail),
    newer: (backwards ? more : Boolean(position)) ? anchor('newer', recent.at(0)) : undefined,
    older: backwards || more ? anchor('older', recent.at(-1)) : undefined,
  };
}
