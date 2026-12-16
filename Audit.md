# Visual audit · #82

[Review guide and provenance](README.md) · [Interactive gallery](index.html)

Prioritize record recognition, phone controls, reading and saving. The remaining findings protect adjacent tasks. Keep the existing components and operations. No product implementation or baselines changed.

## First priority

### Catalogue · Recognition before decoration

V1 gives each record a sentence, but two searches and scope controls push the first row to y436. In the new 12-entry fixture, eight V2 cards fall back to initials. The two unillustrated Runes both read “R”.

Keep the four-column width from #81. Replace oversized initials with a type cue and a distinct excerpt. Give Vesper room to wrap. Keep a single scoped search, filters, selection and layout switch together.

[legacy · catalogue](legacy/catalogue.png) / [current · catalogue](current/catalogue.png) / [approved · catalogue](approved/catalogue.png) / [current · catalogue-art](current/catalogue-art.png) / [current · filter](current/filter.png)

### Phone · Get the first result above the fold

At 390 × 844, the first V2 result starts at y405. Almost half a screen goes to two headers, wrapped tabs, separate actions and sort. Three cards fit versus eight compact rows. V1 starts at y358 but its floating button obscures text.

Combine the brand and universe row on phones. Put secondary options under one named menu. Keep search, filters and creation in reach, 44 px hit areas and a clear way back.

[legacy · catalogue_dark_390](legacy/catalogue_dark_390.png) / [current · catalogue-mobile](current/catalogue-mobile.png) / [current · list-mobile](current/list-mobile.png) / [current · drawer-mobile](current/drawer-mobile.png) / [current · catalogue-art-mobile](current/catalogue-art-mobile.png)

### Article · Give the prose and picture their own proportions

V1 places an uncropped illustration beside a measured text column. V2 follows the split, but the square leaves 134 px of empty bands around this picture. The first screen gives permanent deletion nearly as much emphasis as editing.

Retain the #52 reading order and facts below art. Follow the original aspect ratio. Give the title more weight, group incoming links and separate destructive actions in a named menu with confirmation. Let facts stand alone without art.

[legacy · profile](legacy/profile.png) / [current · profile](current/profile.png) / [approved · profile](approved/profile.png) / [current · profile-no-art](current/profile-no-art.png) / [current · profile-long](current/profile-long.png)

### Editor · Save without leaving the paragraph

V1 keeps the portrait beside article editing but separates prose and structured edits. V2 repeats the text immediately in a preview. Save starts at y1389 in a 1774 px desktop page. The phone form reaches 2220 px.

Keep one draft. Place explicit Save and Cancel with the title. Make preview optional, group inherited values by source and tuck field definitions behind an edit action. Keep immediate picture saves distinct. Preserve the stale-draft copy path.

[legacy · article](legacy/article.png) / [current · edit](current/edit.png) / [legacy · edit](legacy/edit.png) / [legacy · create](legacy/create.png) / [current · create](current/create.png) / [current · edit-mobile](current/edit-mobile.png) / [history · conflict](history/conflict.png)

## Supporting flows

### Navigation · Make the active world unmistakable

V1’s cover and grouped destinations distinguish worlds. Its two navigation rails compete for space. The current header separates account and brand from a plain universe name. The cover works, but the two overview actions lead to setup and AI.

Integrate the switcher with the universe identity. Let the cover establish place, with a visible route straight to Lore. Retain the drawer, collapse control, account access and explicit return path. Omit unshipped destinations.

[legacy · shell](legacy/shell.png) / [current · overview](current/overview.png) / [history · approved-cover](history/approved-cover.png) / [current · overview-mobile](current/overview-mobile.png)

### List & preview · Shorten the eye movement between title and type

In the compact list, the name and type occupy opposite ends of the workspace. In the drawer, the article and backlinks come before art and facts. A quick check becomes a long scroll on a phone.

Align type and excerpt in consistent columns. Put two distinguishing facts beside a compact image in preview. Keep Open entry and Edit visible. Enter, initial focus on Close, Escape and focus return worked in the local render. Retain touch opening and the saved list preference.

[current · list](current/list.png) / [current · preview](current/preview.png) / [current · preview-mobile](current/preview-mobile.png) / [history · filters](history/filters.png)

### Types · Show where a field came from

The V1 tree has branch guides and counts. In V2, Add subtype sits far from the row label. Inherited fields group Origin and Oath together without naming the source of each.

Keep disclosure and show the selected path Weapon → Sword → Greatsword. Bring actions to the selected branch. Label inherited, local and entry-only values in words. Preview affected records before a type change.

[legacy · types](legacy/types.png) / [current · types](current/types.png) / [current · inheritance](current/inheritance.png) / [legacy · fields](legacy/fields.png) / [legacy · directory](legacy/directory.png)

### Recovery · Make recovery the obvious first action

In V1, Restore is the prominent action. V2 outlines Delete permanently beside a smaller Restore link. The recovery form does preserve saved facts and type choices.

Prioritize Restore, group old and target fields, and explain unmapped values beside their controls. Keep the second confirmation for erase, cancellation, retry and human-only decisions.

[legacy · trash](legacy/trash.png) / [current · trash](current/trash.png) / [current · restore](current/restore.png) / [legacy · recovery](legacy/recovery.png)

### AI review · Lead with the proposed change

V1 leads with a proposal name. V2 puts an identifier above the record and places the automatic approval policy directly above pending decisions. The two scopes are easy to confuse.

Lead with record, action, requester and status. Separate policy from the decision queue. Preserve paired before and after values, individual decisions during selection and human review for restore and erase.

[legacy · ai](legacy/ai.png) / [current · changes](current/changes.png) / [history · ai-Approve](history/ai-Approve.png)

### Connections · Put scope beside consent

V1 explains what the client can see in a drawer. V2 separates the active grants clearly, but the selected universe, privileges and revocation terms sit in a paragraph beneath the inputs.

Group universe, client and allowed actions at consent. Preserve explicit creation, one-time reveal and direct revocation. Keep credentials out of evidence. V1’s sign-in model does not transfer.

[legacy · connect](legacy/connect.png) / [current · connections](current/connections.png)

### Universe chooser · Help returning writers identify a world

V1 uses distinctive covers or initials. The V2 chooser puts creation before all existing worlds and short identifiers at the far edge. The empty state repeats the mark after a blank form.

Lead with creation on first visit. Once populated, favor recognizable world icons and descriptions, with creation beside the heading. Keep short IDs near duplicate names and preserve stable URLs.

[legacy · universe](legacy/universe.png) / [current · chooser](current/chooser.png) / [current · onboarding](current/onboarding.png)

### Access · Make the first visit useful

V1 uses a quiet welcome panel. V2 repeats the book at two scales and leaves the larger panel mostly empty. On phones the single-column form is easier to follow.

Keep one brand signature, a restrained world illustration on wide screens and a narrow labelled form. Preserve recovery links, visible validation, verification and the registration policy. Avoid an extra onboarding step.

[legacy · login](legacy/login.png) / [current · signin](current/signin.png) / [current · signin-mobile](current/signin-mobile.png) / [history · forgot-390-light](history/forgot-390-light.png) / [current · landing](current/landing.png)

### Appearance · Explain the effective accent

Account and universe settings use the same swatches. The universe preview shows both modes, but a user editing account color has to remember which worlds override it. The bright accent also competes with the text when repeated across controls.

Retain the original mark and Literata. Use warm neutrals for the long read. Show the effective color and its source together, keep System, and reserve accent for selection, links, focus and primary actions. Preserve independent warning colors and visible text cues.

[current · account](current/account.png) / [current · settings](current/settings.png) / [current · catalogue-teal](current/catalogue-teal.png) / [legacy · account](legacy/account.png) / [current · catalogue-light](current/catalogue-light.png) / [legacy · catalogue_light](legacy/catalogue_light.png) / [current · profile-light](current/profile-light.png) / [legacy · profile_light](legacy/profile_light.png)

### Installed & tablet · Leave a route home without browser chrome

The latest local Chrome installation shows why Back to lore matters. The #81 tablet drawer saves a column. Phone articles stack the portrait and facts after the text, making orientation harder in long records.

Keep an in-app return path, modal focus containment and Escape. Bring a short identity block forward on phones. Preserve the online-only model. Phone images are viewport checks, not physical installations.

[current · installed](current/installed.png) / [history · installed](history/installed.png) / [history · catalogue-light-768](history/catalogue-light-768.png) / [legacy · profile_dark_390](legacy/profile_dark_390.png) / [current · profile-mobile](current/profile-mobile.png)

### Width · Protect the gain from #81

The earlier nine-record set isolates a useful difference. Even without paintings, the old component fixture gives a type symbol and a sentence. The new workspace gains width from 816 to 1136 px at 1440, but its results carry less information.

Keep four columns at 1440 and six at 1920 in the standard grid. Limit the reading measure independently. Restore useful metadata before adding more filtering chrome.

[history · v1-cards](history/v1-cards.png) / [history · catalogue-dark-1440](history/catalogue-dark-1440.png) / [history · catalogue-light-1920](history/catalogue-light-1920.png)

## Reuse and constraints

**Shell & account**

WorkspaceNavigation, Menu, ThemeSwitch, AccentPicker, AccountSection and AccessForm. Retain session checks, skip link, focus ring, drawer focus return, theme precedence and private images.

**Browse**

LoreWorkspace, Tabs, Search, Results, Summary, LoreImage and the native preview dialog. Preserve hash routes, query and scroll restoration, saved layout, selection, pagination and explicit refresh.

**Read & write**

EntryDetails, RichText, RichTextEditor, Facts, Definitions, ValueInput, TypePicker and PictureEditor. Reuse structured spans, stable mention IDs and effective fields. Keep manual saves, version checks, drafts and separate media operations.

**Review & recovery**

Removal, Difference, LoreSummary, Notice, Checkbox and SubmitButton. Keep ownership checks and operations shared with MCP. Human decisions stay in the signed-in workspace. No credentials in captures.
