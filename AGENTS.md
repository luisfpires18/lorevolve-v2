# AGENTS.md

Canonical instructions for every agent (Claude, Codex) and human working in this repository.
`CLAUDE.md` only imports this file. Architecture contracts live in `ARCHITECTURE.md`, design
contracts in `DESIGN.md`, product scope in `PRODUCT.md`. Do not duplicate them here.

## Commands

Windows (PowerShell) is the primary environment; WSL2 works with the same commands.
Requires Node 22+ and pnpm (`npm i -g pnpm`; the version is pinned in `package.json`).

```
pnpm install
pnpm dev          # local dev server
pnpm check        # every gate: typecheck, lint, format, deps, knip, tests
pnpm build        # production build
```

Individual gates: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm deps`, `pnpm knip`,
`pnpm test`. `pnpm check` must pass before a PR is opened.

## How work is accepted

- Work starts from an approved GitHub issue. One vertical slice per PR, linked to its issue.
- Before writing code: check existing functionality to reuse, pick the smallest outcome that meets
  the acceptance criteria, list non-goals, and find obsolete code the change lets you delete.
- Expand one major module at a time. Admitted modules: `account` only (see `ARCHITECTURE.md`).
- Add a dependency only for a current requirement. No speculative packages, generic services,
  repositories, DI or command frameworks.
- Fill in `.github/pull_request_template.md` completely, including the UI questions for UI work.
- Agents may merge an implementation PR when the owner or established repository policy
  authorizes it, all required checks pass and no blocking review remains. A PR that changes
  protected files (below) needs separate owner authorization to merge.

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

Inspect and reuse existing UI first; compose or extend before creating. Different data alone never
justifies a new component. Avoid universal components with many props. Update the component
inventory in `DESIGN.md` in the same PR. Priority order: owner decisions and accessibility, then
`DESIGN.md`, approved components, Impeccable and Taste, then complementary skills. Follow the
skill plan in `DESIGN.md` before any UI edit.

## Protected files

These define the gates. A PR that changes them needs explicit owner approval in the PR and must not
also contain feature work:

`AGENTS.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `eslint.config.mjs`, `.dependency-cruiser.cjs`,
`knip.json`, `tsconfig.json`, `vitest.config.ts`, `.prettierrc.json`, `.prettierignore`,
`package.json` scripts, `tooling/**`, `.github/**`, `.claude/**`.

### Enforcement status (verified 2026-12-14)

Checked on `luisfpires18/lorevolve-v2` (public, personal account, owner is the only
collaborator):

- Rulesets and branch protection are available, but none exist yet.
- Actions: default workflow token is read-only and cannot approve PRs. Any action may run; SHA
  pinning is not required.
- `CODEOWNERS` is added, but it is not enforcement on its own.

Gaps that remain open until fixed:

1. **Agents act as the owner (accepted limitation).** Claude and Codex use the owner's GitHub
   credentials, which have admin rights, so they can technically edit rulesets, bypass protection
   and merge exactly as the owner can. GitHub cannot tell agent actions from owner actions. By owner
   decision there is no separate bot account. Agents must not change repository settings,
   rulesets or protections without separate owner authorization. Merging follows "How work is
   accepted". These are process rules, not technical ones.
2. **No ruleset yet.** Planned for `master`: require a PR, require the `check` status, block force
   push and deletion, empty bypass list.
3. **No trusted CI yet (#2).** A `pull_request` workflow runs the PR's own configs, so a PR could
   weaken its own checks. #2 adds a check that takes gate configs from the base branch and fails
   when protected files change without owner approval, and proves a feature PR cannot weaken it.
4. **Required workflows** (org rulesets) are unavailable on a personal account.

## Prerequisites before #3

- **Codex design skills.** Codex has neither Impeccable nor Taste installed (only `playwright-cli`
  and `find-skills` in `~/.agents/skills`). Install and verify both for Codex before #3 starts,
  or Codex does no UI work.
