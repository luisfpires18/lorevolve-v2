import { z } from 'zod';

export const historicalDate = z.union([z.iso.date(), z.string().regex(/^[+-]?\d{1,10}$/)]);

function year(date: string) {
  return Number(date[4] === '-' ? date.slice(0, 4) : date);
}

// A year is less precise than a date. Don't order two moments within a
// year unless both specify a day, or assume a current year.
export function chronological(start?: string, end?: string) {
  if (!start || !end) return true;
  if (year(start) !== year(end)) return year(start) < year(end);
  if (start[4] !== '-' || end[4] !== '-') return true;
  return start <= end;
}
