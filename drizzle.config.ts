import { defineConfig } from 'drizzle-kit';

// The one migration pipeline. Each module owns src/modules/<name>/schema.ts; migrations are
// generated into drizzle/ and applied with `cf d1 migrations apply` (see AGENTS.md).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/modules/*/schema.ts',
  out: './drizzle',
  strict: true,
  verbose: true,
});
