# Design

Semantic tokens, primitives and the component inventory arrive with #3. Until then this file holds
the verified skill plan that every UI change follows.

## Tokens

None yet (#3: semantic Tailwind tokens, light/dark/system themes).

## Component inventory

None yet. Each UI PR updates this table: component, responsibility, variants, location.

## Skill plan (verified 2026-12-14)

Installed and read for Claude: **Impeccable 4.8.2** (`impeccable@impeccable`) and **Taste 2.5.1**
(`taste-skill@taste-skill`, skill `design-taste-frontend`), enabled in `.claude/settings.json`.

| Step           | How                                                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context        | Run Impeccable's `impeccable context` once per session. It reads `PRODUCT.md` and `DESIGN.md`.                                                                                                             |
| Design         | Choose the Impeccable mode per surface: **Operate** for auth, workspace and settings; **Persuade** for the landing page (#5). Use `shape` before new surfaces. Read `craft-floor.md` before every UI edit. |
| Marketing page | Taste applies to the public landing page (#5) only. Its house rules target company websites, not app screens.                                                                                              |
| Implementation | Reuse inventory components first; shadcn/ui primitives and Radix only inside approved primitives (#3).                                                                                                     |
| Interaction    | Keyboard paths, focus order and visible focus for every control.                                                                                                                                           |
| Accessibility  | Impeccable `audit`; Playwright with axe-core (#3).                                                                                                                                                         |
| Responsive     | Impeccable `adapt`; check mobile (390) and desktop (1440) widths.                                                                                                                                          |
| Visual audit   | Impeccable `critique` then `polish`, in both themes.                                                                                                                                                       |
| Browser checks | Claude's built-in browser during work; Playwright with Linux visual baselines in CI (#3).                                                                                                                  |

Gaps:

- **Codex** has neither Impeccable nor Taste: a prerequisite for #3 (see `AGENTS.md`).
- No dedicated shadcn/ui or axe-core skill is installed. Library docs and axe-core in Playwright
  cover them; research again only if #3 hits a real gap.
