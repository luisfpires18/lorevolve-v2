import { sql } from 'drizzle-orm';
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

// Only carry the affected source and target. A description may mention a term repeatedly.
export function mentionColumns(payload: AnySQLiteColumn) {
  return {
    target: sql<string>`json_extract(span.value, '$.mention')`,
    typeId: sql<string>`json_extract(${payload}, '$.typeId')`,
    name: sql<string>`json_extract(${payload}, '$.name')`,
    hasImage: sql<boolean>`json_extract(${payload}, '$.image') is not null`.mapWith(Boolean),
    trashed: sql<boolean>`json_extract(${payload}, '$.trashed')`.mapWith(Boolean),
  };
}
export function mentionSpans(payload: AnySQLiteColumn) {
  return sql`json_each(${payload}, '$.description') as span`;
}
