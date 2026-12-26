# AGENTS.md

Canonical instructions for every agent (Claude, Codex) and human working in this repository.
`CLAUDE.md` only imports this file. Architecture contracts live in `ARCHITECTURE.md`, design
contracts in `DESIGN.md`, product scope in `PRODUCT.md`. Do not duplicate them here.

## Commands

Windows (PowerShell) is the primary environment; WSL2 works with the same commands.
Requires Node 22+ and pnpm (`npm i -g pnpm`; the version is pinned in `package.json`).

```
pnpm install
pnpm dev          # vinext dev server in workerd, local D1/R2 simulations
pnpm check        # every gate: typecheck, lint, format, deps, knip, migrations, tests
pnpm build        # production build (vinext + Vite)
pnpm start        # serve the build locally in workerd
```

Individual gates: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm deps`, `pnpm knip`,
`pnpm db:check`, `pnpm test` (`node` and `workers` Vitest projects). `pnpm test:e2e` runs the
Playwright browser checks against the local dev server (needs `.dev.vars` and
`pnpm db:migrate:local`); CI runs them with the Linux visual baselines in `baselines/`.
`pnpm check` must pass
before a PR is opened. CI runs the same gates on Linux.

Local secrets: copy `.dev.vars.example` to `.dev.vars` (Cloudflare's public Turnstile test
secret). Never commit real secrets.

## Cloudflare operations

Authenticate the `cf` CLI once with `pnpm exec cf auth login` (CI uses `CLOUDFLARE_API_TOKEN`).
Resources, environments and logging are described in `ARCHITECTURE.md` ("Platform").

| Task              | Command                                                                           |
| ----------------- | --------------------------------------------------------------------------------- |
| New migration     | `pnpm db:generate` after editing a module `schema.ts`                             |
| Apply migrations  | `pnpm db:migrate:local` / `:dev` / `:production`                                  |
| Deploy dev        | merge to `master` or run `Deploy dev` on current master                           |
| Deploy production | owner dispatches `Promote verified master` and approves the production job        |
| Set a secret      | `pnpm exec cf workers secrets update <NAME> --worker <worker> --type secret_text` |
| List deployments  | `pnpm exec cf workers deployments list --worker <worker>`                         |

Dev publishing and the browser and MCP checks share one lock. Promotion requires a successful
dev run for the selected master SHA. Both jobs check the tip again before migrations.

**Rollback:** list deployments, then point 100% of traffic at the previous version:
`pnpm exec cf workers deployments create --worker <worker> --strategy percentage --versions '[{"version_id":"<previous>","percentage":100}]'`.
Code rollback does not revert D1: migrations are forward-only, so ship a new migration to undo
one.

**D1 recovery:** Time Travel restores a database to a bookmark or timestamp (30 days on Workers
Paid, 7 on Free): `pnpm exec cf d1 time-travel get-bookmark <id> --timestamp <ISO>`, then
`pnpm exec cf d1 time-travel restore <id> --bookmark <bookmark> --force`. Restore replaces the
whole database; take a bookmark first so the restore itself can be undone.

## How work is accepted

- Work starts from an approved GitHub issue. One vertical slice per PR, linked to its issue.
- Before writing code: check existing functionality to reuse, pick the smallest outcome that meets
  the acceptance criteria, list non-goals, and find obsolete code the change lets you delete.
- Expand one major module at a time. Admitted modules: `account`, `universe`, `lore`, `character`, `location` and `faction` (see `ARCHITECTURE.md`).
- Add a dependency only for a current requirement. No speculative packages, generic services,
  repositories, DI or command frameworks.
- Fill in `.github/pull_request_template.md` completely, including the UI questions for UI work.
- Never deploy production, change production data or resources, or restore a database without
  owner authorization in the conversation or issue.
- Cloudflare Free is the default plan. Validate a feature against Free before recommending a paid
  upgrade. If a limitation blocks secure, reliable operation, document the measured limitation, the
  free alternatives, their technical disadvantages and the minimum recurring cost. Any paid
  subscription, upgrade or recurring commitment needs explicit owner approval; a recommendation is
  never approval.
- Agents may merge an implementation PR when the owner or established repository policy
  authorizes it, all required checks pass and no blocking review remains. For protected files follow the governance review below.

## Code limits (enforced by ESLint)

| Limit                                        | Value |
| -------------------------------------------- | ----- |
| File lines, production code                  | 300   |
| File lines, tests and `tooling/**`           | 400   |
| Function lines, business and other functions | 50    |
| Function lines, React components             | 150   |
| Function lines, tests and `tooling/**`       | none  |
| Cyclomatic complexity                        | 10    |
| Nesting depth                                | 4     |

Line counts skip blank and comment-only lines. A React component is a PascalCase function that
renders JSX (`gates/function-size` in `tooling/eslint-rules`); every other function, in `.ts` or
`.tsx`, has the 50-line limit. Tests are `*.test.ts` and `*.test.tsx`. Complexity and nesting
apply everywhere.
Aim for files under 200 lines. Generated code and migrations are excluded. No unjustified `any`,
unused exports or unused dependencies (Knip). Never split or compress code just to pass a limit:
extract by responsibility. A suppression must be a narrow, single-rule
`// eslint-disable-next-line <rule> -- <reason>`; blanket and unexplained disables fail lint.

## UI work

Change once, change everywhere. Every recurring UI pattern has one implementation across
modules. Search before creating, compose or extend the shared implementation and migrate
duplicate consumers in touched surfaces. Record reuse and verify propagation across consumers
before closing every UI issue. Keep domain rules and storage independent.

Inspect and reuse existing UI first; compose or extend before creating. Different data alone never
justifies a new component. Avoid universal components with many props. Update the component
inventory in `DESIGN.md` in the same PR. Priority order: owner decisions and accessibility, then
`DESIGN.md`, approved components, Impeccable and Taste, then complementary skills. Follow the
skill plan in `DESIGN.md` before any UI edit.

ESLint enforces the shared UI (`tooling/gates.test.ts` proves each rejection):

- Raw `<button>`, `<input>`, `<select>` and `<textarea>` only inside `src/ui`. A hidden input is
  allowed anywhere.
- Radix imports only inside `src/ui`.
- No inline `style` and no arbitrary Tailwind value for a property that has tokens (colours, radii,
  type sizes, fonts), anywhere in `src`.

## Protected files

Keep these changes in a standalone governance PR without feature work:

`AGENTS.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `eslint.config.mjs`, `.dependency-cruiser.cjs`,
`knip.json`, `tsconfig.json`, `vitest.config.ts`, `vite.config.ts`, `cloudflare.config.ts`,
`drizzle.config.ts`, `pnpm-workspace.yaml`, `.prettierrc.json`, `.prettierignore`, `package.json`
`scripts`/`packageManager`/`engines`/`pnpm`, `tooling/**`, `.github/**`, `.claude/**`. Adding a
suppression (`eslint-disable`, `@ts-expect-error`, `@ts-ignore`, `@ts-nocheck`) anywhere counts too.

The `gate-integrity` check (`tooling/gate-integrity.ts`) enforces this list. It runs from the base
branch on `pull_request_target`, reads the PR's files as data, and requires the
`governance-approved` label. The owner delegates this decision to implementation agents.
Review the protected diff, record the decision and rationale on the PR, then apply the label
if appropriate. Reassess after any change. All required checks and merge rules still apply.

### Enforcement status (verified 2026-12-14)

`luisfpires18/lorevolve-v2` is a public repository on a personal account; the owner is the only
collaborator.

- **Ruleset "master protection"** (id 29477872, active, default branch): no deletion, no force
  push, changes only through PRs (squash merge, review threads resolved), and the required status
  checks `check` (workflow `CI`) and `integrity` (workflow `Gate integrity`) must pass on the
  latest commit. Both checks must come from GitHub Actions, so a commit status posted by hand does
  not count.
  Bypass: repository admins, only when merging a PR.
- **`gate-integrity`** runs from the base branch, so a PR cannot edit it, `tooling/**` or the gate
  configs in a way that lets its own run pass: those edits fail until the PR is labelled.
  Verified 2026-12-14: a PR loosening the complexity rule failed `integrity` (and `check`) and
  could not merge. GitHub blocks `pull_request_target` on public repositories by default, so the
  repository Actions policy "Allow pull_request_target for gate-integrity only" (id 32042)
  allows that event for `.github/workflows/gate-integrity.yml` and nothing else.
- **`dev` and `production` environments** deploy only from `master` and each hold
  `CLOUDFLARE_API_TOKEN`. `production` requires the owner's approval in Actions; agents never
  approve it.
- Actions: the workflow token is read-only and cannot approve PRs. Actions are pinned to commit
  SHAs.

Accepted gaps:

1. **Agents act as the owner.** Claude and Codex use the owner's admin GitHub credentials, so
   they could technically use the admin bypass, add the approval label or edit the ruleset.
   GitHub cannot tell agent actions from owner actions. By owner decision there is no separate bot
   account. Agents never use `--admin`, and never change settings,
   rulesets or protections without separate owner authorization. These are process rules.
2. **Required workflows** (organization rulesets) are unavailable on a personal account.
3. **Bootstrap (done):** the PR that added `gate-integrity` (#11) could not pass `integrity`
   itself, because `pull_request_target` runs only workflows already on the base branch. It was
   merged once with the owner's bypass.
4. **First deploy of a new Worker** needs Workers Admin, which the CI token does not have. Create
   a new Worker once with the owner's own `cf` login; CI deploys it from then on.

## Migration requirements

Every task and PR records the V1 dev reference (or why the work is new), V2 components and
operations reused or extended, removed leftovers, acceptance tests and MCP applicability
(including a reason for N/A). Inspect `luisfpires18/lorevolve` on `dev` for UX and behaviour.
Rebuild with V2 contracts. Do not copy V1 implementation, CSS or structure.
Verify both design skills before UI work. See DESIGN.md for commands. Check desktop first,
then responsive and installed views. Separate local fixtures from deployed evidence.
