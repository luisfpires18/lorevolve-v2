# Design

Semantic tokens, the shared component inventory and the verified skill plan that every UI change
follows.

## Approved visual identity

[Owner decision #83](https://github.com/luisfpires18/lorevolve-v2/issues/83#issuecomment-7771067260) selects A + C.
Use the original book, LorEvolve without a suffix and a labeled rail. Preserve the active universe, its private art and accent.
[Overview](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/frames/A-overview-1440-dark-world.webp) · [Grid](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/ac1440grid.png) · [List and preview](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/ac1440list.png) · [Article](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/frames/A-profile-1440-dark-world.webp) · [Editor](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/frames/A-editor-1440-dark-world.webp) · [Phone](https://github.com/luisfpires18/lorevolve-v2/blob/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9/ac390grid.png).

The desktop workspace uses the full viewport. Keep a roughly 15rem rail and 2rem desktop, 1.5rem tablet and 1rem phone gutters.
Align headings and tools with the first result. Use 4px spacing steps, 6–12px within a control group, 12–16px between results and 24–32px between tasks.
Fit four columns at 1440 and six at 1920 regardless of preview state. Bound article prose to about 65–75 characters. Limit a writing column independently of its field rail.
Use 44px targets outside running text. Keep keyboard focus visible, restore focus on dismissal and let long labels wrap.

Avoid centered collections, duplicate mastheads, nested panels, repeated separators, pill toolbars, decorative fantasy trim, imaginary destinations, logo thumbnails and stretching artwork into square wells. Keep the primary action distinct. Reserve strong outlines for focus and inputs, surface changes for results and elevation for overlays. Never flatten a real permission boundary for aesthetics.

Use only `Button variant="delete"` for permanent deletion and its confirmation, removing pictures or fields, and approving changes that delete a record or remove its picture. Button supplies the decorative Trash icon used in navigation. Use red `#d62730` with white text (5.01 contrast) and a black icon (4.19). On hover use `#c5232d` (5.75 and 3.65). Keep the action label visible. Move to Trash is reversible and keeps its secondary treatment. Reserve the danger variant for unrelated actions such as revoking access.

## Tokens and contrast

The shared palette in `src/app/globals.css` exposes semantic Tailwind utilities. No screen-local colors, font sizes or radii.
The light and dark columns give sRGB values. Ratios use the lowest contrast across background, rail and surface, measured using `contrast` from `src/ui/accent.ts`.

| Role             | Light   | Dark    | Light / dark contrast |
| ---------------- | ------- | ------- | --------------------- |
| background       | #f4efe5 | #1e1e1d | page                  |
| rail             | #ebe4d7 | #161615 | navigation            |
| surface          | #fffaf2 | #2a2a27 | results, menus        |
| foreground       | #302a23 | #f5ecdf | 11.22 / 12.30         |
| muted            | #665b4f | #bcb6ab | 5.23 / 7.14           |
| border           | #d8cfc0 | #484740 | decorative only       |
| control-border   | #807362 | #848278 | 3.65 / 3.73           |
| primary and ring | #92283c | #ff9193 | 6.41 / 6.66           |
| danger           | #943614 | #ffa578 | 5.94 / 7.47           |
| warning          | #774c04 | #f4c572 | 5.89 / 8.96           |
| success          | #23603d | #80d5a5 | 5.91 / 8.21           |

Crimson is the account default. Keep action fills separate from link ink. The default `action` is #a72c44 with white text (6.80). `primary-foreground` pairs with `primary` for selections. `highlight` is a subtle tinted ground. Custom link and ring shades target 5.6 against the limiting neutral, with a 2px focus ring and 2px offset. Account and universe preferences use the same validated HEX conversion. Keep underlines or text cues for states and errors alongside color.

Self-host Literata for branding, headings and reading. Source Sans 3 carries controls and body copy. IBM Plex Sans is reserved for compact rows. Use the fixed rem scale from text-sm to text-3xl, with text-display reserved for the landing headline. Use 7px control and 4px inner radii. Use shadow-overlay on floating surfaces.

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

Motion: `transition-control` (150 ms, border only, motion-safe) is the default transition. The focus ring never
animates, and the 1px press on buttons is removed under reduced motion.

## Shared identity

V1 dev 6680801, public header and login at 1440 in both modes, compared with M1.
Keep the book artwork inside the signed-in workspace and Literata (self-hosted with its OFL) for brand and headings,
a compact single navigation row, fine dividers and sans controls. The #31 catalogue and profile
references inform hierarchy and ivory type. Retain the V2 disclosure, skip link and narrow forms.
The shared column expands on desktop. Use charcoal and warm paper, with Crimson in place of
brass for selection. No portal navigation or version suffix.

The root owns all colours. `accentTokens` validates six-digit HEX and produces paired
`light-dark` overrides for links, actions, hover, foreground and focus. Invalid values and
Crimson keep the CSS defaults. `highlight` is a subtle primary tint. Expanded controls, current
navigation, swatches and radio controls use these tokens. Success, warning, danger, text and
surfaces stay independent. Violet is opt-in only.

### Account appearance

The D1 account stores the mode, six-digit accent and universe preference independently.
A server-rendered style in the head applies the accent before paint. Save and Reset replace
that same rule after an authorized write. Never cache accent in browser storage. Reset restores
Crimson. The opt-in starts enabled. `effectiveAccent` uses an available valid universe colour
only when enabled. No universe data is loaded here. Both ThemeSwitch instances share a
browser save queue so the last choice wins. Text and fills change together to retain contrast.

## Change once, change everywhere

Share the implementation of recurring patterns from shell and catalogue through editors, media,
feedback and recovery. Use typed configuration, composition, slots and semantic tokens. Extend
existing components and migrate duplicates in affected surfaces. Create a component only for
new behavior. Verify shared changes on each consumer before closing UI issues.

## Components

Field, Select and TextArea share fieldClasses for boundaries, focus, errors and disabled states. SubmitButton keeps focus while busy. Signed-in theme choices use icons and a filled selection. The compact public switch keeps its underline. The shared Icon uses a 24-unit viewBox with 1.7 stroke, round caps and no independent accessible name. Name the containing action. Reserve shadow-overlay for Menu and dialogs.

Shared controls live in `src/ui`. Route compositions stay with the screens that use them. Each UI PR updates this table.

| Component          | Responsibility                                                                                                                        | Variants                                                 | Location                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------- |
| `Button`           | Shared actions, selection, result rows and explicit destruction                                                                       | See `ButtonVariant` for all variants, including `delete` | `src/ui/button.tsx`                          |
| `ButtonLink`       | Navigation actions that match their corresponding Button variant                                                                      | `primary`, `secondary`                                   | `src/ui/button.tsx`                          |
| `SubmitButton`     | Submit for a `<form action>`; disabled with a pending label                                                                           | `primary`, `secondary`                                   | `src/ui/submit-button.client.tsx`            |
| `SelectRow`        | Toggle an identified row in results, Trash or AI Changes with a 44px target.                                                          | Controlled                                               | `src/ui/checkbox.tsx`                        |
| `PictureHint`      | Show the file formats, size limit and immediate save behavior of PictureEditor.                                                       | Universe artwork, entry pictures and portraits           | `src/ui/picture-editor.client.tsx`           |
| `Checkbox`         | Labelled boolean setting with a 44px target                                                                                           | controlled                                               | `src/ui/checkbox.tsx`                        |
| `AccentPicker`     | Nine preset buttons and a labelled custom HEX field for an editable accent, composed from Button and Field                            | controlled                                               | `src/ui/accent-picker.client.tsx`            |
| `Field`            | Labelled input, including text and icon file actions; hint and error under the field and announced                                    | hint, error                                              | `src/ui/field.tsx`                           |
| `ThemeSwitch`      | Signed-in native radio group for system, light or dark. Saves to the account                                                          | none                                                     | `src/ui/theme-switch.client.tsx`             |
| `Notice`           | A message about the whole form or page; errors are alerts, the rest status                                                            | `info`, `error`                                          | `src/ui/notice.tsx`                          |
| `Turnstile`        | Cloudflare Turnstile check inside a form; remount with `key` for a fresh token                                                        | none                                                     | `src/ui/turnstile.client.tsx`                |
| `LinkRequest`      | Verification and recovery link requests. Recovery requires Turnstile.                                                                 | route-local                                              | `(auth)/request-link.client.tsx`             |
| `AuthForm`         | Image-free AuthLayout with shared access and recovery controls, pending, retry and error focus                                        | route-local                                              | `src/app/(auth)/auth-form.tsx`               |
| `Menu`             | A button that shows and hides a panel of links and controls (a disclosure); the panel hangs from the nearest positioned ancestor      | none                                                     | `src/ui/menu.client.tsx`                     |
| `Dialog`           | Native modal with a heading, close control, focus containment and Escape                                                              | Settings, new universe and quick preview                 | `src/ui/dialog.client.tsx`                   |
| `SettingsLayout`   | Settings form with a labelled picture fieldset, stacked on narrow screens                                                             | Universe settings                                        | `src/ui/settings-layout.tsx`                 |
| `AccountOption`    | Profile disclosure with an icon and hash navigation                                                                                   | Password or Appearance                                   | `src/app/account/account-options.client.tsx` |
| `AccountPicture`   | The same private picture or initials in both sizes                                                                                    | Compact menu and full profile                            | `src/app/account/account-picture.client.tsx` |
| `CollectionHeader` | Workspace heading, including the account page                                                                                         | Optional count, tools and actions                        | `src/ui/collection.tsx`                      |
| `CollectionTools`  | Shared row for SearchField, NameOrder, ViewSwitch and surface filters                                                                 | Composed controls                                        | `src/ui/collection.tsx`                      |
| `NewLink`          | Primary creation action for hash navigation                                                                                           | Uses buttonClasses and Icon                              | `src/ui/collection.tsx`                      |
| `Results`          | The responsive grid or compact list                                                                                                   | Default or wide grid                                     | `src/ui/results.tsx`                         |
| `Icon`             | Shared line icon for labelled controls                                                                                                | Decorative                                               | `src/ui/icon.tsx`                            |
| `ImageCropDialog`  | Choose fractional image bounds with pointer, touch or keyboard and preview the result. Shared fields and buttons handle the controls. | aspect ratio                                             | `src/ui/image-crop.client.tsx`               |

The root layout (`src/app/layout.tsx`) owns the skip link, the header and the page column. AccountMenu composes Menu, ButtonLink, SignOutButton and Dialog. Show the private avatar or initials, the name and a compact chevron. Keep identity above the account profile and settings rows. Separate sign-out with a rule. The Settings dialog shares ThemeSwitch, AccentSettings and AccountProvider with the profile page. Escape returns focus to the disclosure. Use the same scrim over either theme. Keep profile and account actions out of collection headings.

Shared components take no `className` or `style`: their look comes from variants only, and a
passed class cannot override it. Field ids and the theme group name are generated, so two instances
never collide.

Outside a selected universe the header holds the brand and account menu. Private pages call `requireActor` themselves; the layout never guards. The layout is not rendered
again on client navigation, so each private page, the sign-in page and the home page render `SessionCheck` with the user
the server saw, which
reloads when the header was rendered for someone else, when the tab returns to view and the
server reports another session, and when the page comes back from the back/forward cache.

The public header and main span the viewport. Keep the text wordmark and skip link. Signed-out pages use the cached theme or system setting without a theme control. Landing (`/`, Persuade mode) centers a responsive headline and the available account actions. Keep the workspace preview and illustrations off public pages. Offer registration only while it is open and route signed-in visitors directly to the workspace.

Account (`/account`) shares CollectionHeader and the outer workspace gutters. Use a single centered identity on a shallow landscape from the approved gallery. Keep the saved name and email visible until editing. The icon on the portrait opens the private picture picker. Edit name reveals the existing field and returns focus on Cancel or Escape. Password and Appearance expand in place below the profile. Keep the forms mounted and use #password and #appearance for deep links, reload and browser history. The owner removed the tab strip and divider rules. Do not add profile attributes or statistics to fill space.
The file variant of `Field` shows the action name using secondary button styling and
keeps the native file chooser focusable. The picture is private: it is served only to its owner by
`/api/account/avatar`, and a circle with the same initials as the menu stands in when there is none or it cannot be loaded.
A selected file opens the shared image cropper immediately. Its SVG viewport and preview use
the same pixels as the server. Reset centres the frame. Only Save picture commits the choice.
Re-cropping starts from the saved fractions on the private original. Both original and derivative
are private, versioned together and delivered with no-store.

AuthLayout (`src/app/(auth)`, Operate) uses the V1 LoginPage flow. Center one image-free form in the full page. Its width scales from 24rem to 34rem on desktop and fits narrower screens. Keep controls at least 44px tall and allow scrolling on short screens. Turnstile uses the form width. `AccessForm` replaces separate
registration and sign-in forms. Local `AuthForm`, `EmailField` and `NewPasswordFields`
compose the shared controls for a single submission, Turnstile retry and validation pattern.
Recovery follows the V1 ForgotPasswordPage and ResetPasswordPage states. One confirmation
replaces the submitted request. Missing, expired and reused links all lead to a new request.
Errors focus the associated field or `Notice`. Only non-secret values survive a failed action.
A link on its own line uses the `link-row` utility for a 44px target. Links inside a sentence
do not.

Deferred until a screen needs them (from the #3 critique): full-width buttons, a
show-password control, a visible required marker. A signed-in user finds the theme switch in the
Settings dialog and under Appearance in account settings.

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

## Shared collections

| Component                                       | Responsibility                                                                                                                                                                                    | Variants                                 | Location                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| `CollectionWorkspace`                           | Keep one authorized snapshot, focus, history, labels and save behavior for each collection.                                                                                                       | Lore, Characters, Locations and Factions | `workspace/[id]/_collection/workspace.client.tsx`                |
| `Catalogue` and `Summary`                       | One results layout with search, typed filters, selection, pages, thumbnails and previews.                                                                                                         | Cards or list                            | `workspace/[id]/_collection/catalogue.tsx` and `summary.tsx`     |
| `Pagination`, `usePagination`                   | Measure grid and list capacity, persist page choices and align navigation.                                                                                                                        | Auto or fixed                            | `workspace/[id]/_collection/pagination.tsx`                      |
| `DetailSection` and `FactList`                  | Group related controls under named headings and pair each label with its value and icon.                                                                                                          | Reading and editing                      | `workspace/[id]/_collection/details.tsx`                         |
| `EntryDetails` and `Facts`                      | Share the reading layout, typed values and chronology.                                                                                                                                            | Preview and profile                      | `workspace/[id]/_collection/profile.tsx` and `fields.tsx`        |
| `EditEntry`, `Artwork` and `EntryPictureEditor` | Compose identity, writing, field definitions, private artwork zoom and image controls.                                                                                                            | Picture, portrait or landscape           | `workspace/[id]/_collection/entry.tsx` and `images.client.tsx`   |
| `StatusPicker`, `Identity` and `profileFacts`   | Share aliases and canon status. Characters and Factions share date controls. Only Characters have manual age.                                                                                     | Characters, Locations and Factions       | `workspace/[id]/_collection/identity.tsx`                        |
| `Tabs`                                          | Navigate between records, Types and Trash within one collection.                                                                                                                                  | Collection pages and editors             | `workspace/[id]/_collection/tabs.tsx`                            |
| `HierarchyPicker`                               | Present labelled choices for a type, a parent or a branch.                                                                                                                                        | Types and geography                      | `workspace/[id]/_collection/fields.tsx`                          |
| `Service`                                       | Edit repeated assignments with optional rank, role, dates and explicit leadership.                                                                                                                | Roster                                   | `workspace/[id]/_collection/assignments.tsx`                     |
| `LinkEditor`, `LinkList`, `LinkImpact`          | Search scoped Character, Location and Faction labels, edit membership, allegiance, current and former territories, other place roles and diplomacy, and show inverse readings and removal impact. | Factions, Characters and Locations       | `workspace/[id]/_collection/links.tsx`                           |
| `ParentPicker`, `BranchFilter` and `ParentPath` | Search and assign an eligible parent, filter by root or subtree and follow active ancestors.                                                                                                      | Locations and Factions                   | `workspace/[id]/_collection/branches.tsx`                        |
| `RelatedEntries` and `EntryThumbnail`           | Follow incoming mentions and child locations with the same private images used in editing and recovery.                                                                                           | Profiles and quick previews              | `workspace/[id]/_collection/profile.tsx` and `images.client.tsx` |

Each collection owns its All, Types and Trash links. Show counts on wide screens and keep the collection title above all three views. Keep each catalogue’s view and pagination preferences separate. Characters, Locations and Factions can mention active Lore entries in their universe. Resolve those links in the catalogue, preview, profile and editor through the same targets. Place aliases below the name. Group type, status, age and known dates in a responsive row. Stack each compact label directly above its value, keeping the icon alongside the pair. Let long and multiline properties span the row. Preserve signed years. Keep an empty date empty. Use the same error announcement on Field and TextArea.

Factions use the shared flag destination in the overview, rail and drawer. Keep status, aliases and chronology in the shared profile. Show Founded and Dissolved for Factions and Birth, Death and manual age for Characters.

Factions share root and branch filters, path and child links with Locations. Reporting lines remain independent of classification and allegiance. Locations use the same collection workspace from catalogue to recovery. Filter by an entire geographical subtree or just roots. Keep geography separate from inherited fields. Show active ancestors above classification and direct children in RelatedEntries. A missing parent keeps its saved link until explicitly replaced or cleared. Exclude the current location and all its descendants from parent choices.

The collection’s landscape setting gives PictureEditor a 16:9 crop. Keep that shape in Summary and EntryThumbnail. Give the private original more width in the profile and quick preview, preserving its aspect ratio and the shared mobile stacking order.

## Universe workspace

- `TextArea` in `src/ui/field.tsx` uses the Field label and error pattern for multiline descriptions.
- `CreateUniverse` preserves the typed name on failure. The private `EmptyWorkspace` includes the creation form.
- `Chooser` opens CreateUniverse in Dialog after the first universe. Its labelled search covers names and descriptions. Grid and List preserve the search and use an independent layout preference.
- Use CollectionHeader above CollectionTools on My Universes, Lore, Characters, Locations, Factions and Types. Keep the same fluid width, title scale and action alignment. CatalogueTitle also serves Trash. Bound reading and editing forms inside the shared workspace. Standalone actions use a Button or its link variant. Reserve underlined links for inline references.
- `UniverseList` pairs names with saved artwork. If no world has a cover, use compact identities with icons or initials. Otherwise show covers with a monogram fallback. A short ID distinguishes worlds with the same name.
- The selected universe occupies the viewport. The root header retains its account menu and session marker, with space reserved in the desktop rail footer or the mobile bar. My Universes and Account share the full-width outer column. Bound the editable fields inside it.
- `WorkspaceNavigation` uses a 14.75rem rail and a native drawer below 64rem. The universe identity switches worlds. The rail highlights the collection across all its views. Keep Types and Trash in the local navigation even when the rail collapses. `SkipLink` bypasses the rail without changing a Lore fragment. Pending scroll and heading restoration must respect focus on the skip link, its destination or a control in the newly opened page.
- `UniversePicture` uses the private icon, then cover, then initial. The page backdrop uses only the saved cover. Navigation, filters and layout controls share a decorative `Icon` with visible labels or named buttons. The quiet Button variant keeps secondary toolbar actions distinct from outlined inputs.
- Connections places the universe name, client permissions and approval policy above consent. Active grants show the client and date. Copy controls pair labelled read-only fields with buttons. Display the grant token once and exclude it from review captures.
- AI Changes pairs the pending queue with the approval policy. Keep individual decisions available during selection. History summaries identify the operation, requester, outcome and UTC time. Native disclosure opens the comparison by keyboard or touch.
- Settings groups the universe name and appearance beside a media column on wide screens, with media last on phones. It uses AccentPicker and ImageCrop. Light and dark previews have independent colour schemes. The selected layout provides the effective accent during server rendering and removes it on exit.
- Universe images accept PNG, JPEG or WebP up to 2 MiB and 8192 pixels per side. Covers use 16:9 and icons use 1:1. MCP accepts base64 and an optional normalized x, y, width, height rectangle.

### Universe overview

- `UniverseTitle` places the name and short description over the saved private cover with a scrim. Without a usable cover, keep the heading on the page surface. Descriptions over 220 characters move below the actions and remain readable in full.
- `WorldBuilding` uses the same destinations, titles and symbols as the rail. Eight equal links sit under a ruled heading, with one column on phones and up to three on desktop. Keep the private cover banner and use ButtonLink for all creation actions.
- `LoreIndex` uses the authorized server read to link to the first five entries by name. Snippets resolve mentions and pair saved `EntryImage` thumbnails or a `TypeIcon` with the title. Empty indexes point to the next creation step.
- Browse by type lists up to ten types by entry count. Totals include descendants, matching the filtered catalogue at `#catalogue/<typeId>`. Additional types are reachable through All types.

### Lore pictures and review

- PictureEditor shares file selection, crop restoration and removal between universe settings
  and Lore. EntryPictureEditor reads the revision and save callback from the collection context. EntryImage
  uses the private crop in results and the original in preview and details. With no art, use TypeIcon in the catalogue and retain a readable name everywhere.
- Collection previews, editors and reviewed images carry an explicit collection. A matching entry ID elsewhere cannot resolve a picture. Review labels keep Lore mentions separate from local parent and field names.
- AI Changes uses Difference to name each record, affected records and operation. Changed fields show labelled before and after values, stacked on phones. Restores and erasures explicitly require human approval. Permanent deletion adds a separate confirmation for both single and batch approval.
- History keeps all pending decisions available while paging through 20 reviewed changes at a time. Older changes and Newer changes use secondary ButtonLink controls beside the History heading and wrap on narrow screens.

### Lore workspace

- CollectionWorkspace keeps one authorized snapshot and catalogue search while navigating between addressable hash pages. Refresh reloads external changes. A version conflict preserves the draft and locks saving until reload or explicit discard, which refreshes the destination.
- EditActions uses the same unsaved draft warning for entries and types. Cancel, Back and reload protect edits even after a conflict. Successful saves open the destination without a discard prompt.
- The catalogue groups its title, count, refresh and actions above search. Grid cards fill the remaining width with a 16rem minimum, or one column on narrow phones. Keep the 44px controls and use surface contrast and spacing to group content. Keep the reading measure independent of the catalogue width.
- Results in src/ui shares responsive card and compact list layout across the catalogue and Trash. The result variant of Button opens a quick preview. Preserve the client-side view preference and query across navigation.
- Select in src/ui provides a native, labelled choice with Field sizing. Definitions and ValueInput reuse Select, Checkbox, Field and TextArea for type and individual fields. Filters use the same typed inputs.
- RichTextEditor adds selection formatting and @ search to TextArea. RichText renders structured spans in the preview and article as text, emphasis and accessible links. Unavailable entries keep their IDs and show a neutral label.
- Mentioned in links incoming Character, Location and Faction references to their source collections. Removal and AI review identify the source collection and show when it is in Trash.
- SelectionActions shares the 100-record limit with workspace saves. With a larger selection, catalogue and Trash replace bulk actions with an alert until the user deselects enough rows. Individual records remain accessible.
- Previous and Next focus the first checkbox in selection mode and the first preview otherwise. Focus moves as the page renders so it cannot interrupt a later keyboard action.
- Removal uses one inline confirmation for live and trashed records, including selected rows. It focuses Cancel first and returns focus to the trigger on cancellation or Escape. Recovery groups saved facts beside the destination and checks field mappings through the same operation as submission.

### Browsing Lore · #88

- The approved A+C catalogue pairs a fluid grid with the compact list. Summary uses a private crop, a serif title, the type and a short description. TypeIcon gives entries without artwork a smaller visual anchor. Excerpts resolve mentions against active entries only.
- In the compact layout, align name, type and excerpt in columns. Drop the excerpt when the row narrows. Keep a single list of results and a persistent Grid/List switch so layout changes preserve selection, filters and preview.
- Search pairs a labelled search field with a per-collection Auto, 24, 48 or 96 preference. Auto measures complete rendered rows with the pager reserved. Keep the active result in view across size changes. Keep name ordering in Filters. Keep the primary type filter visible on wide screens. On phones, group it with field filters, keep active filter counts and provide Reset filters. Preserve zero and false values.
- Preview composes Dialog, EntryDetails and Facts. Center the modal at every width, keep its navigation accessible and leave the underlying grid intact. Previous, Next and unmodified arrow keys follow the entire filtered order. Pair the original with identity, excerpt and populated values, stacking at small sizes. Use one motion-safe 150ms transition for changes. Escape and Close return focus to the current record.

### Reading Lore · #89

- Center EntryDetails and EditEntry with their back navigation inside 68rem. The shared entry-layout grid stacks on phones and divides writing and support roughly 2:1 at 43rem of content width. Short articles keep facts close to the description, longer articles put supporting information beside the prose. Omit empty fields and groups, retaining zero and false. EntryText shares RichText with QuickDetails. Preserve emphasis, linked mentions and the neutral unavailable label. Cap prose at 65ch.
- Keep the private original’s proportions. Open it in Dialog from the artwork control. Place it beside the identity on desktop and between title and prose on narrow screens. Omit the frame when the record has no picture.
- Facts accepts an optional map from fieldSources. Show the declaring type for nested definitions. Separate entry-only values and use RelatedEntries for incoming links, with the current title, type and thumbnail.
- Keep Edit entry visible. Entry actions reveals Removal inline, retaining the existing confirmation and impact review. Escape returns focus to the disclosure.

### Authoring and inheritance

- EditEntry groups name, type, status and aliases above the shared writing surface. Place artwork and chronology beside it. Give inherited and individual fields separate full-width sections below, pairing inputs where space permits. Keep the title and writing surface in Literata. Grow the description within the viewport and keep Save and Cancel reachable while scrolling. Picture changes save immediately and preserve the local draft. EditEntry lists local fields pending removal until Save commits their definitions and values together. Cancel preserves the saved record.
- RichTextEditor retains the existing span format. Select text for bold and italic, use @ to find an entry and switch to Preview to read the result. Plain text, formatting and references use the same editor in all collections. Restore the caret when the edited value renders so moving straight to another field keeps focus there.
- Types uses the shared search, ordering and layout controls. Grid groups each root with its descendants. List preserves the same tree. Searching opens the path to matching types without changing the saved expansion preference. `usePreference` stores each view choice separately and tolerates disabled browser storage.
- TypeBranch preserves the expansion preference per universe and aligns field counts at the trailing edge of the type links. Keep inherited counts separate. TypeImpact counts active descendants and entries. Facts and ValueFields identify the declaring type. Use the same change preview as the save operation to flag incompatible edits.
- EditType shares EditEntry’s centered 68rem frame, sticky EditActions, name typography and DetailSection cards. Put Type details and any Inherited fields beside the wider Fields section at 60rem of available width. Give Fields at least 41rem in this layout so its controls fit in one row. Align the headings and first row of controls. Use the optional DetailSection action for Add field. Stack on narrow screens.
- DefinitionEditor groups a single field's schema. Existing entry-only definitions start closed beside their values. New definitions open for keyboard input and invalid controls reopen their disclosure. Never silently convert or drop a populated inherited value.

### Responsive and interaction checks

- Editing a submitted name retires its previous result. RenameForm and CreateUniverse keep the submitted value readable during a write and prevent repeated submits. SubmitButton keeps focus and announces the pending label.
- Enable the rail and drawer buttons once their handlers are attached. A breakpoint change closes the mobile drawer only on entering desktop. Escape restores the opener. Keep the 44px targets through the 320px layout.
- Keep the article readable on both sides of the layout change. Exercise the same linked record at phone and desktop sizes in both themes in the shared browser and MCP journey.

### Collection reviews and originals

Difference shares operation titles, profile changes and private previews with the Lore review.
Keep the extra human confirmation for permanent deletion across all three collections. Accept entry
pictures, portraits and landscapes up to 6 MiB through the shared upload and MCP paths. Keep universe
and account limits independent.
