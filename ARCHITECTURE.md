# Architecture

One feature-first modular monolith on Next.js App Router, deployed to Cloudflare Workers (#2).
Create folders only when a slice needs them.

## Layout

| Path                           | Holds                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------- |
| `src/app`                      | Routes, layouts, Server Actions, Route Handlers. Thin: call operations.                        |
| `src/modules/<name>`           | Business modules. Admitted: `account`, `universe`, `lore`, `character`, `location`, `faction`. |
| `src/modules/<name>/index.ts`  | Client-safe public contract.                                                                   |
| `src/modules/<name>/server.ts` | Server-only public contract (operations).                                                      |
| `src/ui`                       | Shared UI. Never imports business modules.                                                     |
| `src/platform`                 | Cloudflare bindings, database, email. The only place for `cloudflare:*`.                       |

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

| Rule                                                           | Forbids                                                                                                         |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `account-independent`                                          | Account importing another admitted module                                                                       |
| `mcp-not-to-database`                                          | MCP modules importing database access, schema, Drizzle or Worker bindings directly                              |
| `routes-not-to-database`                                       | Routes importing the database, schema, Drizzle or Worker bindings directly                                      |
| `no-circular`                                                  | Import cycles                                                                                                   |
| `unapproved-module`                                            | Code in, or imports of, modules not in `APPROVED_MODULES`                                                       |
| `nothing-imports-routes`                                       | `modules`, `ui`, `platform` importing `src/app`                                                                 |
| `ui-not-to-modules`                                            | Shared UI importing business modules                                                                            |
| `platform-is-lowest`                                           | `platform` importing `app`, `modules` or `ui`                                                                   |
| `routes-not-to-platform`                                       | Routes reaching the database or bindings directly                                                               |
| `module-internals-private`                                     | Importing a module other than through `index.ts`/`server.ts`                                                    |
| `schema-owner-private`, `schema-not-outside-modules`           | Reading a module's `schema.ts` / `schema/` from outside that module                                             |
| `schema-not-in-public-contract`                                | Re-exporting schema through `index.ts` or `server.ts`                                                           |
| `public-index-client-safe`                                     | `index.ts` reaching schema or server code, even transitively                                                    |
| `cross-module-public-contract`                                 | One module importing another's internals                                                                        |
| `client-not-to-server`                                         | `*.client.tsx` reaching server-only code, `cloudflare:*` or any schema, even transitively and in its own module |
| `not-to-dev-dep`, `no-non-package-json`, `not-to-unresolvable` | Undeclared or dev-only runtime imports                                                                          |

`tooling/gates.test.ts` proves every rule above except the three resolution rules rejects a violating
fixture in `tooling/fixtures/bad`, and that `tooling/fixtures/good` (Server Action passed as a prop,
operations using their own schema) has no violations. It also proves the lint limits and directive
rules.

## Universe ownership (#39)

Account owns identity and preferences and has no dependency on universe. Universe owns its
records, grants, private images and proposed changes. Resolve the actor through the authenticated
session for UI requests or a live grant bound to one account and one immutable universe ID for
MCP. Names are display hints. Neither a URL nor an owner ID in input proves access.

Both transports call the same public universe operations. Scope every read and write by owner
and universe ID, including private media. Recheck authorization and expected version when
applying changes. Only the signed-in workspace lists or creates universes, manages grants,
changes approval policy or decides proposals. MCP cannot approve its own changes.

## Lore ownership (#49)

Lore owns type hierarchies, definitions, entries, references, recovery and private entry
images. Keep effective field resolution, validation and filtering pure in its client-safe
contract. Stable field IDs carry values across display changes. Character, Location and
Faction records remain independent. Future consumers use public operations and own their
schemas. No shared entity table or generic repository.

Universe operations authorize the actor and selected universe before invoking Lore operations.
Use the same validated mutation and expected revision for workspace writes and MCP proposals.
Universe owns grants, policy and the decision ledger. Apply accepted changes atomically with
the decision guard, never apply rejected or pending proposals. Permanent deletion and restore
require human review. Keep persistence in operations, including grant lookup outside MCP
transport and tool adapters.

## Character ownership (#110)

Character owns its records, types, profile rules and tombstones. Reuse the public Lore field,
hierarchy, structured text and recovery rules. Character mentions target authorized Lore entries
in the same universe. Universe coordinates both through the same revision, grant, review and
private media operations. Scope proposals and redaction to the owning collection. Keep data in
separate tables and compose the same workspace presentation for both collections.

## Location ownership (#137)

Location owns its records, types, tombstones and geographical containment. Stable record IDs
identify places independently of names. A parent place never contributes field definitions.
Keep type inheritance in the shared Lore rules and reject containment cycles, including paths
through Trash. Mentions target authorized Lore in the same universe. Universe coordinates the
same revision, grant, review and private image operations across collections. Reuse
the collection workspace and its media controls. Political organizations remain separate.

## Faction ownership (#180)

Faction owns its types, records, tombstones and organizational links. A faction is a
collective that acts together, including a sovereign state. A kingdom can have one political
Faction and a same-named Location for its land. Losing territory or dissolving the state
preserves the place. Type names are configurable and never determine behavior.

- A faction may report to one parent faction. Reject cycles even through Trash. Moving a
  scouting organization changes its reporting line alone. Only type ancestry supplies fields.
  Diplomacy is independent. Store each tie once and derive its inverse. Reversing a symmetric
  tie gives the same fact. Preserve direction for ties such as tribute.
- Allegiance and membership are independent even for the same Character and Faction.
  Joining a subordinate group confers no allegiance. One membership per pair holds assignments
  with optional rank, role and dates. Leaving and returning adds a period. Distinct assignments
  can overlap within or across factions. Reject exact duplicates and definitely reversed bounds
  using Character date precision. Undated service implies no current date. Explicit leadership
  belongs to an assignment and can be shared.
- Capital and headquarters each link to one optional Location. Territories link to distinct
  Locations. A place can serve several roles. Moving headquarters leaves the capital and
  territory unchanged. Neither geography nor matching names establish a link.

Universe coordinates workspace saves and MCP proposals through the same public operations,
grant checks, revision, review and guarded writes. Resolve each endpoint by owner, universe,
collection and stable ID at creation and approval. Derive inverse views from Faction-owned
facts. Show incoming impact in removal and proposal review. Trash preserves unavailable links.
Revalidate on restore. Permanent erasure retires affected links and redacts deleted data while
preserving surviving records. Never reconnect by name (#156).

## Platform

Next.js App Router built with **vinext 1.4.9** (Vite 8) and deployed to Cloudflare Workers with the
`cf` CLI. `cloudflare.config.ts` is the only Worker configuration; it selects resources by mode.
Bindings are read with `import { env } from 'cloudflare:workers'` in `src/platform` only.

| Environment | Worker          | D1 (EU)                | R2 (EU, private)               | URL                                             |
| ----------- | --------------- | ---------------------- | ------------------------------ | ----------------------------------------------- |
| dev         | `lorevolve-dev` | `lorevolve-dev`        | `lorevolve-dev-private`        | https://lorevolve-dev.luisfrpires18.workers.dev |
| production  | `lorevolve`     | `lorevolve-production` | `lorevolve-production-private` | none until it has a domain                      |

- Every database and bucket was created with `jurisdiction: eu` and read back as `eu`. Buckets have
  no public `r2.dev` access or custom domain; unauthenticated S3 reads and writes are rejected.
- Dev and production share no Worker, database, bucket or secret. Local dev and tests use
  local simulations of the dev shape and never reach remote resources.
- `IMAGES` transforms private R2 bytes in the Worker. No public image URL or Images storage.
  [Images Free](https://developers.cloudflare.com/images/pricing/) has a monthly limit of 5,000
  transformations. Treat quota exhaustion as a processing failure and retain the current image.
- Workers Logs: enabled, query strings redacted, invocation logs off because they record request
  headers and cookies. Never log secrets, tokens, cookies or request bodies.
- Preview and version URLs are off.
- `GET /api/health` is the only diagnostic endpoint: read-only, no bindings, `no-store`.
- Turnstile: dev uses Cloudflare's published test keys; production has none until it has a
  hostname. Better Auth's captcha plugin validates the token server-side on sign-up, sign-in and
  password-reset requests.

## Authentication and email (#9)

**Better Auth 1.7.30** with its Drizzle adapter on D1, configured once in
`src/modules/account/auth.ts` and served at `/api/auth/*`. Email and password only.

- Identity schema (`user`, `session`, `account`, `verification`, `rate_limit`) lives in the
  `account` module and ships through the one migration pipeline.
- Passwords use Better Auth's default scrypt through `node:crypto` (`nodejs_compat`). Never replace
  or weaken it.
- Sign-in requires a verified email. Password reset revokes every session; password change
  revokes the others when the client asks (`revokeOtherSessions`).
- Rate limits are stored in D1 (`rate_limit`), never in isolate memory. The client IP is
  `CF-Connecting-IP` only. Deferred work runs under `waitUntil`.
- Deployed environments set `APP_URL`; it is the only trusted origin and makes cookies `Secure`.
  Local dev and tests follow the request URL.
- Email goes through **Resend** from `src/platform/email.ts` (server-only), sent as
  `LorEvolve <noreply@lorevolve.com>` on V1's verified `lorevolve.com` domain. No DNS records were
  added and Cloudflare Email Routing is not used for sending. Resend's free plan; each environment
  has its own sending-only key.
- Public signup is open only when `RESEND_API_KEY` holds a Resend key (`re_...`). Deploys require
  the secret to exist, so an environment without a key holds the value `unset`.
- Secrets per Worker: `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`. Production
  has no auth bindings until it has a hostname.
