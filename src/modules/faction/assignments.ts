import { z } from 'zod';
import { historicalDate, chronological } from '../lore';
const title = z.string().trim().max(160).optional();
const assignment = z
  .strictObject({
    rank: title,
    role: title,
    start: historicalDate.optional(),
    end: historicalDate.optional(),
    leader: z.boolean().optional(),
  })
  .refine((a) => chronological(a.start, a.end), 'End cannot precede start.');
export type Assignment = z.infer<typeof assignment>;
function key(a: Assignment) {
  return JSON.stringify([a.rank || '', a.role || '', a.start, a.end, !!a.leader]);
}
export const assignments = z
  .array(assignment)
  .min(1)
  .max(100)
  .refine((rows) => new Set(rows.map(key)).size === rows.length, 'Remove duplicate assignments.');
export function describe(a: Assignment) {
  const dates = a.start || a.end ? (a.start ?? '?') + ' – ' + (a.end ?? '?') : '';
  return [a.leader ? 'Leader' : '', a.rank, a.role, dates].filter(Boolean).join(' · ');
}
