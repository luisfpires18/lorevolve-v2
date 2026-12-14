# Design

Semantic tokens, primitives and the component inventory arrive with #3. Until then this file holds
the verified skill plan that every UI change follows.

## Tokens

None yet (#3: semantic Tailwind tokens, light/dark/system themes).

## Component inventory

None yet. Each UI PR updates this table: component, responsibility, variants, location.

## Skill plan (verified 2026-12-14)

Impeccable and Taste are mandatory for all frontend work, app screens included. Both are installed
and read for Claude: **Impeccable 4.8.2** (`impeccable@impeccable`) and **Taste 2.5.1**
(`taste-skill@taste-skill`, skill `design-taste-frontend`), enabled in `.claude/settings.json`.

Precedence when they disagree: owner decisions and accessibility, then this file, approved
components, Impeccable and Taste, then complementary skills.

| Step           | How                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context        | Run Impeccable's `impeccable context` once per session. It reads `PRODUCT.md` and `DESIGN.md`.                                                                                              |
| Design         | Impeccable mode per surface: **Operate** for auth, workspace and settings; **Persuade** for the landing page (#5). `shape` before new surfaces. Read `craft-floor.md` before every UI edit. |
| Taste          | Apply the principles below to every screen. Apply its full website rules only to the landing page (#5).                                                                                     |
| Implementation | Reuse inventory components first; shadcn/ui primitives and Radix only inside approved primitives (#3).                                                                                      |
| Interaction    | Keyboard paths, focus order and visible focus for every control.                                                                                                                            |
| Accessibility  | Impeccable `audit`; Playwright with axe-core (#3).                                                                                                                                          |
| Responsive     | Impeccable `adapt`; check 390, 768 and 1440 widths, and nothing off-screen at 320.                                                                                                          |
| Visual audit   | Impeccable `critique` then `polish`, in both themes.                                                                                                                                        |
| Browser checks | Claude's built-in browser during work; Playwright with Linux visual baselines in CI (#3).                                                                                                   |

### Taste on application screens

Apply:

- **One system:** one button pair, one card style, one radius scale, one link look, one heading
  scale; at most two boxes deep.
- **Equal edges:** every block on the container lines or grid columns; no sideways scroll.
- **Copy:** headings name things; buttons say a verb and an object; one fact, one wording; no stock
  phrases or filler; plain voice.
- **Forms:** visible labels; each error under its own field; confirmation only after a real save.
- **Motion:** every control answers hover and press; quiet transitions only; nothing moves because
  the page scrolled; under reduced motion everything rests and nothing stays hidden.
- **Keyboard and head:** every control named, headings one level at a time, no positive tabindex,
  a skip link first, a focus ring that shows at once and never under the header; `lang` and title.
- **Small screens:** controls at least 44px tall outside running text; one column at 390; nothing
  overlapping or off-screen at 320.
- **Never:** fade-in on scroll, parallax on text, scroll-jacking, blinking; violet or lavender in
  our own design; invented figures, reviews or customers.

Landing page only (#5): hero and one-section-per-screen layout, dealt moments and hero entrance,
photography and captions, shader scenes, contact and address rules.

Gaps:

- **Codex** has neither Impeccable nor Taste: a prerequisite for #3 (see `AGENTS.md`).
- No dedicated shadcn/ui or axe-core skill is installed. Library docs and axe-core in Playwright
  cover them; research again only if #3 hits a real gap.
