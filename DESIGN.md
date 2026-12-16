# Design

Semantic tokens, the shared component inventory and the verified skill plan that every UI change
follows.

## Tokens: colors and typography

Defined once in `src/app/globals.css` (Tailwind 4). Tailwind's default colours, radii, fonts and
type sizes are removed there, so only the names below exist as utilities (`bg-surface`,
`text-muted`, `rounded-control`). Add a token here and there before using a new value.

| Token                                | Use                                                     |
| ------------------------------------ | ------------------------------------------------------- |
| `background`                         | Page ground                                             |
| `surface`                            | Second neutral: selected segment, hover fill, panels    |
| `foreground`                         | Text                                                    |
| `muted`                              | Secondary text, hints, placeholders (4.5:1 on grounds)  |
| `border`                             | Dividers                                                |
| `control-border`                     | Edges of inputs and controls (3:1 on grounds)           |
| `primary`, `primary-hover`           | Crimson: primary action, links, selection, caret        |
| `primary-foreground`                 | Text on `primary`                                       |
| `danger`                             | Rust orange: error text and invalid field edge          |
| `ring`                               | Crimson focus ring: 2px, 2px offset, on every control   |
| `rounded-control`, `rounded-inner`   | 8px controls; 4px inside a control                      |
| `text-sm`, `base`, `lg`, `xl`, `2xl` | Fixed rem scale, ratio about 1.2                        |
| `text-3xl`                           | Display size, with `text-display` on wide landing pages |
| `animate-enter`                      | The landing hero's entrance, once, `motion-safe` only   |
| `font-sans`                          | System sans for text and controls                       |

Headings (`h1`, `h2`), links, the focus ring, text selection and the caret are styled once in the
base layer; screens do not restyle them.

**Accent.** Both themes are crimson (owner decision, 2026-12-15): a white crimson theme and a dark
crimson theme. Measured contrast, worst ground of `background` and `surface`:

| Pair                              | Light | Dark  | Floor |
| --------------------------------- | ----- | ----- | ----- |
| `primary` as link text            | 7.5:1 | 4.7:1 | 4.5:1 |
| `primary-foreground` on `primary` | 8.5:1 | 5.2:1 | 4.5:1 |
| `danger` as text and as an edge   | 4.7:1 | 8.3:1 | 4.5:1 |
| `ring`                            | 5.2:1 | 4.7:1 | 3:1   |

The crimson tokens share hue 20 (CSS `crimson` is 20.1). In the dark theme `primary` is a lighter
crimson with dark text on it, because one token serves both link text and button fill: a deep
crimson fill would fail as link text on the dark grounds. `danger` is not a second red: it is a
rust orange 25 degrees warmer than `primary` and lighter in both themes, so the pair differs in hue
and in lightness, also under simulated protanopia and deuteranopia. Colour is never the only cue:
links are underlined, buttons are filled, and an error is plain text under its field or inside a
`Notice`. A future `warning` token must stay clear of `danger`.

**Theme.** One mechanism: every colour is `light-dark(...)` and follows `color-scheme`. "System"
is the default and needs no script. An explicit choice sets `data-theme="light"` or `"dark"` on
`<html>` and is stored in `localStorage` under `theme`; an inline script in `<head>`
(`src/ui/theme.ts`) applies it before first paint. For a signed-in user the
choice is saved with the account: the server renders it as `data-account-theme`, and the script
lets it win over the local value and copies it to `localStorage`, so it follows the account to
every device.

`light-dark()` sets the browser floor: Chrome 123, Safari 17.5, Firefox 120. Older browsers get no
colours, so nothing below that floor is supported. Storage may be blocked: the switch then still
applies the choice for the current page.

Motion: `transition-control` (150 ms, border only, motion-safe) is the one transition. The focus ring never
animates, and the 1px press on buttons is removed under reduced motion.

## Shared identity

V1 dev 6680801, public header and login at 1440 in both modes, compared with M1.
Keep the original book artwork and Literata (self-hosted with its OFL) for brand and headings,
a compact single navigation row, fine dividers and sans controls. The #31 catalogue and profile
references inform hierarchy and ivory type. Retain the V2 disclosure, skip link and narrow forms.
The shared column expands on desktop. Use charcoal and warm paper, with Crimson in place of
brass for selection. No portal navigation or version suffix.

The root owns all colours. `accentTokens` validates six-digit HEX and produces paired
`light-dark` overrides for links, actions, hover, foreground and focus. Invalid values and
Crimson keep the CSS defaults. `highlight` is a subtle primary tint. Selected tabs, current
navigation, swatches and radio controls use these tokens. Success, warning, danger, text and
surfaces stay independent. Violet is opt-in only.

### Account appearance

The D1 account stores the mode, six-digit accent and universe preference independently.
A server-rendered style in the head applies the accent before paint. Save and Reset replace
that same rule after an authorized write. Never cache accent in browser storage. Reset restores
Crimson. The opt-in starts enabled. `effectiveAccent` uses an available valid universe colour
only when enabled. No universe data is loaded here. Both ThemeSwitch instances share a
browser save queue so the last choice wins. Text and fills change together to retain contrast.

## Components

Shared controls live in `src/ui`. Route compositions stay with the screens that use them. Each UI PR updates this table.

| Component         | Responsibility                                                                                                                        | Variants                         | Location                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | --------------------------------- |
| `Button`          | Shared button, including pressed colour swatches                                                                                      | `primary`, `secondary`, `swatch` | `src/ui/button.tsx`               |
| `ButtonLink`      | A link that looks like the button: the main way forward on a page                                                                     | `primary`, `secondary`           | `src/ui/button.tsx`               |
| `SubmitButton`    | Submit for a `<form action>`; disabled with a pending label                                                                           | `primary`, `secondary`           | `src/ui/submit-button.client.tsx` |
| `Checkbox`        | Labelled boolean setting with a 44px target                                                                                           | controlled                       | `src/ui/checkbox.tsx`             |
| `AccentPicker`    | Nine preset buttons and a labelled custom HEX field for an editable accent, composed from Button and Field                            | controlled                       | `src/ui/accent-picker.client.tsx` |
| `Field`           | Labelled input, including a file action; hint and error under the field and announced                                                 | hint, error                      | `src/ui/field.tsx`                |
| `ThemeSwitch`     | System, light or dark; native radio group; `save` stores the choice with the account                                                  | none                             | `src/ui/theme-switch.client.tsx`  |
| `Notice`          | A message about the whole form or page; errors are alerts, the rest status                                                            | `info`, `error`                  | `src/ui/notice.tsx`               |
| `Turnstile`       | Cloudflare Turnstile check inside a form; remount with `key` for a fresh token                                                        | none                             | `src/ui/turnstile.client.tsx`     |
| `LinkRequest`     | Verification and recovery link requests. Recovery requires Turnstile.                                                                 | route-local                      | `(auth)/request-link.client.tsx`  |
| `AuthForm`        | Access and recovery form composition with pending, retry and error focus                                                              | route-local                      | `src/app/(auth)/auth-form.tsx`    |
| `Menu`            | A button that shows and hides a panel of links and controls (a disclosure); the panel hangs from the nearest positioned ancestor      | none                             | `src/ui/menu.client.tsx`          |
| `ImageCropDialog` | Choose fractional image bounds with pointer, touch or keyboard and preview the result. Shared fields and buttons handle the controls. | aspect ratio                     | `src/ui/image-crop.client.tsx`    |

The root layout (`src/app/layout.tsx`) owns the skip link, the header and the page column. No Radix or shadcn/ui primitive is installed yet: none of these needs one. `Menu` is a plain
disclosure (a button and a panel), which needs no focus management beyond Escape. Add a primitive
when a screen needs a dialog, a listbox or a menu with roving focus. The image cropper uses native modal dialog keyboard and focus handling. `Menu` does nothing before
hydration; the panel's links are also reachable from the workspace page.

Shared components take no `className` or `style`: their look comes from variants only, and a
passed class cannot override it. Field ids and the theme group name are generated, so two instances
never collide.

The header is the whole shell: brand on the left, and on the right the account menu (workspace,
account, theme, sign out) for a signed-in user. There is no side navigation until there is more
than one place to go. Private pages call `requireActor` themselves; the layout never guards. The layout is not rendered
again on client navigation, so each private page, the sign-in page and the home page render `SessionCheck` with the user
the server saw, which
reloads when the header was rendered for someone else, when the tab returns to view and the
server reports another session, and when the page comes back from the back/forward cache.

The landing page (`/`, Persuade mode) is one section that fills the first screen: what works
today, the entry points (registration only while it is open) and the EmptyWorkspace content shared with the private home as
a new account sees it. It uses the shared layout and tokens. A signed-in visitor is sent to the
workspace. The page column (`main`) is a flex column that fills the screen under the header, so a
page can take the whole height; a centred child needs `w-full`.

Account settings (`/account`) use `AccountSection` in `src/app/account/page.tsx` to align the
profile, password and appearance controls next to their headings at desktop widths. At narrow
widths each heading and description sit above the controls. The verified email belongs to
Profile. The file variant of `Field` shows the action name using secondary button styling and
keeps the native file chooser focusable. The picture is private: it is served only to its owner by
`/api/account/avatar`, and a round initial stands in when there is none or it cannot be loaded.
A selected file opens the shared image cropper immediately. Its SVG viewport and preview use
the same pixels as the server. Reset centres the frame. Only Save picture commits the choice.
Re-cropping starts from the saved fractions on the private original. Both original and derivative
are private, versioned together and delivered with no-store.

Auth screens (`src/app/(auth)`, Operate) use the V1 AuthLayout and LoginPage hierarchy. A
branded panel sits beside one narrow form from tablet width up. On phones the header carries
the mark and the form stays top aligned as the keyboard opens. `AccessForm` replaces separate
registration and sign-in forms. Local `AuthForm`, `EmailField` and `NewPasswordFields`
compose the shared controls for a single submission, Turnstile retry and validation pattern.
Recovery follows the V1 ForgotPasswordPage and ResetPasswordPage states. One confirmation
replaces the submitted request. Missing, expired and reused links all lead to a new request.
Errors focus the associated field or `Notice`. Only non-secret values survive a failed action.
A link on its own line uses the `link-row` utility for a 44px target. Links inside a sentence
do not.

Deferred until a screen needs them (from the #3 critique): a danger
button, full-width buttons, a textarea, a
show-password control, a visible required marker. A signed-in user finds the theme switch in the
account menu and under Appearance in account settings; a signed-out visitor finds it in the header.

Browser checks: `pnpm exec playwright test` runs every `*.e2e.test.ts` against the local dev server
(axe-core in both themes at 320, 390, 768 and 1440, keyboard order, focus ring, 44px controls,
theme persistence without a flash, blocked storage, the saved and error states of a form).

## Skill plan (verified 2026-12-14)

Impeccable and Taste are mandatory for all frontend work, app screens included. Both are installed
and read for Claude: **Impeccable 4.13.8** (`impeccable@impeccable`) and **Taste 2.5.1**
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
- **Never:** fade-in on scroll, parallax on text, scroll-jacking, blinking; violet or lavender unless explicitly selected as a user accent; invented figures, reviews or customers.

Landing page only (#5): hero and one-section-per-screen layout, dealt moments and hero entrance,
photography and captions, shader scenes, contact and address rules.

Environment checks:

- Codex verification on Windows, 2026-12-15. Copied the installed Claude skill directories
  from the matching plugin versions into `~/.agents/skills`. Claude settings are unchanged.
  `Select-String 'version:|tasteskill 2.5.1' ~/.agents/skills/*/SKILL.md` confirmed Impeccable
  4.13.8 and design-taste-frontend 2.5.1. Read both SKILL.md files.
  `& ~/.agents/skills/impeccable/scripts/impeccable.cmd context` resolved PRODUCT.md and
  DESIGN.md from the repository. Repeat these checks in each new environment.
- No dedicated shadcn/ui or axe-core skill is installed. Library docs and axe-core in Playwright
  cover them; research again only if #3 hits a real gap.

## Online installation

The root layout links the standalone manifest and the owner's original V1 book icons. The app ID
stays `/app` across updates. Launching `/` uses the normal session check and opens the workspace
only for a signed-in user. Installation uses the browser's own controls. There is no service
worker or offline cache. Sign-out in one window tells the other signed-in windows to leave the
private screen. The notification carries no account data.

## Universe workspace

- `TextArea` in `src/ui/field.tsx` uses the Field label and error pattern for multiline descriptions.
- `CreateUniverse` uses a labelled Field and SubmitButton. The authenticated list and landing illustration share EmptyWorkspace.
- The selected universe fills the viewport below the header. Its header and main area drop the shared page width cap. Account pages, authentication and the universe chooser retain the original column.
- `WorkspaceNavigation` places the universe name, collapse control and destinations in a 15rem left sidebar. Below 64rem a native modal drawer contains focus. Collapsing the sidebar preserves the selection. Navigation, filters and layout controls share a decorative `Icon` with visible labels or named buttons. The quiet Button variant keeps secondary toolbar actions distinct from outlined inputs.
- Connections displays a grant token once after explicit consent. Copy controls pair labelled read-only fields with buttons. Never include a visible token in review captures.
- AI Changes composes Checkbox, Button and Notice with per-field differences. Individual decisions remain available during selection.
- Settings uses AccentPicker and ImageCrop. Light and dark previews have independent colour schemes. The selected layout provides the effective accent during server rendering and removes it on exit.
- Universe images accept PNG, JPEG or WebP up to 2 MiB and 8192 pixels per side. Covers use 16:9 and icons use 1:1. MCP accepts base64 and an optional normalized x, y, width, height rectangle.

### Lore pictures and review

- PictureEditor shares file selection, crop restoration and removal between universe settings
  and Lore. LorePictureEditor binds the entry revision and returns the saved record. LoreImage
  renders one thumbnail or its initial fallback across results, preview and details.
- AI Changes uses Difference for both domains. LoreSummary names the record, affected records
  and operation. Permanent deletion adds a separate confirmation for both single and batch approval.

### Lore workspace

- LoreWorkspace keeps one authorized snapshot and catalogue search while navigating between addressable hash pages. Refresh reloads external changes. A version conflict preserves the draft and locks saving until reload.
- The catalogue groups its title, Tabs and actions above search. Cards fill the remaining width with a 15rem minimum, or one column on narrow phones. Keep the 44px controls and use surface contrast and spacing to group content. Lore articles and forms stay left-aligned and limited to 64rem.
- Results in src/ui shares responsive card and compact list layout across the catalogue and Trash. The result variant of Button accepts a thumbnail, title and type path. Native modal preview returns focus to that button on dismissal. The full article reuses the same details with space for an original and its facts.
- Select in src/ui provides a native, labelled choice with Field sizing. Definitions and ValueInput reuse Select, Checkbox, Field and TextArea for type and individual fields. Filters use the same typed inputs.
- RichTextEditor adds selection formatting and @ search to TextArea. RichText renders structured spans in the preview and article as text, emphasis and accessible links. Unavailable entries keep their IDs and show a neutral label.
- Removal uses one inline confirmation for live and trashed records, including selected rows. Recovery shows saved facts and checks field mappings through the same operation as submission.
