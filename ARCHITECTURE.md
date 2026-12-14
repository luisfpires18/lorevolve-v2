# Architecture

One feature-first modular monolith on Next.js App Router, deployed to Cloudflare Workers (#2).
Create folders only when a slice needs them.

## Layout

| Path                           | Holds                                                                    |
| ------------------------------ | ------------------------------------------------------------------------ |
| `src/app`                      | Routes, layouts, Server Actions, Route Handlers. Thin: call operations.  |
| `src/modules/<name>`           | Business modules. Admitted: `account`.                                   |
| `src/modules/<name>/index.ts`  | Client-safe public contract.                                             |
| `src/modules/<name>/server.ts` | Server-only public contract (operations).                                |
| `src/ui`                       | Shared UI. Never imports business modules.                               |
| `src/platform`                 | Cloudflare bindings, database, email. The only place for `cloudflare:*`. |

## Rules

- Pure rules are independent of frameworks, React and persistence. I/O stays at thin boundaries.
- Server Components read through operations; Server Actions mutate through them; Route Handlers
  serve auth, uploads and external APIs only.
- Actors come from verified sessions. Protected operations enforce authorization and validate input
  with Zod. Redirects never authorize. No direct queries in routes, actions or pages.
- Cross-module imports use public contracts. Schemas live at `src/modules/<name>/schema.ts` (or `schema/`) and are owner-private; migrations read them through drizzle-kit, not imports.
  Writes go through the owning module's operations.
- Client components are named `*.client.tsx` and are the only files allowed `'use client'`. They
  never import server code, schemas or `'use server'` files, even inside their own module.
- Server Actions: file-level `'use server'` lives only in `src/app/**/actions.ts` (every export is
  a public endpoint). An action validates input, derives the actor and calls a module's `server.ts`
  operation. A Server Component imports the action and passes it to a Client Component as a prop
  (`tooling/fixtures/good` shows the pattern). Inline `'use server'` inside a Server Component
  function is also allowed.
- `index.ts` must stay client-safe: it may not reach schema or server code, even indirectly.
  `server.ts` re-exports operations; operations may use their own module's schema.
- Data: one Drizzle migration pipeline; ship only the schema a slice needs. D1 atomic batches or
  conditional writes with affected-row checks; no interactive transactions. Prefer UUIDv7 for new
  domain entities; keep supported auth IDs.

## Enforced dependency rules (`.dependency-cruiser.cjs`)

| Rule                                                           | Forbids                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `no-circular`                                                  | Import cycles                                                                                   |
| `unapproved-module`                                            | Code in, or imports of, modules not in `APPROVED_MODULES`                                       |
| `nothing-imports-routes`                                       | `modules`, `ui`, `platform` importing `src/app`                                                 |
| `ui-not-to-modules`                                            | Shared UI importing business modules                                                            |
| `platform-is-lowest`                                           | `platform` importing `app`, `modules` or `ui`                                                   |
| `routes-not-to-platform`                                       | Routes reaching the database or bindings directly                                               |
| `module-internals-private`                                     | Importing a module other than through `index.ts`/`server.ts`                                    |
| `schema-owner-private`, `schema-not-outside-modules`           | Reading a module's `schema.ts` / `schema/` from outside that module                             |
| `schema-not-in-public-contract`                                | Re-exporting schema through `index.ts` or `server.ts`                                           |
| `public-index-client-safe`                                     | `index.ts` reaching schema or server code, even transitively                                    |
| `cross-module-public-contract`                                 | One module importing another's internals                                                        |
| `client-not-to-server`                                         | `*.client.tsx` reaching server-only code or any schema, even transitively and in its own module |
| `not-to-dev-dep`, `no-non-package-json`, `not-to-unresolvable` | Undeclared or dev-only runtime imports                                                          |

`tooling/gates.test.ts` proves every rule above except the three resolution rules rejects a violating
fixture in `tooling/fixtures/bad`, and that `tooling/fixtures/good` (Server Action passed as a prop,
operations using their own schema) has no violations. It also proves the lint limits and directive
rules.
