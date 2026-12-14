import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';

// D1 has no interactive transactions: use db.batch() or conditional writes with row checks.
export const db = drizzle(env.DB);
