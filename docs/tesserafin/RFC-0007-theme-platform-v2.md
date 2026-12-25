# RFC-0007 — Theme Platform v2

- **Status**: Accepted (2026-08-05)
- **Date**: 2026-08-05
- **Author**: Tesserafin Project
- **Repository**: `tesserafin-web`
- **Supersedes**: RFC-0005 §7 (theme contract), §7.3 (community package format v1) and §8's theme
  naming. Everything else in RFC-0005 — the design-system rationale (§3, §6), the audit (§4), the
  four-concept separation (§5), loading/budget/persistence (§9) — remains in force and is not
  restated here.
- **Language note**: RFC-0001 through RFC-0006 are written in French, and RFC-0004 recorded that
  convention explicitly. This document is in English because the theme contract is a **published
  contract for third-party authors**, not an internal design record, and every GitHub issue, PR and
  schema description it governs is already English. The shift is deliberate and applies to this
  document and its successors, not retroactively.

---

## 1. Why this RFC exists

RFC-0005 §7 defined a theme as, essentially, **a manifest plus a token set**. Layout, composition
and component behaviour were deliberately placed outside the theme, as "layout presets" and design-
system concerns. §7.3 then specified the community package format as "strictly declarative",
meaning tokens only.

The product direction recorded after the 1.0.0 release says something different. Issue #142 §B1
states that themes may control the **complete presentation layer** — colour, typography, spacing,
shapes, surfaces, motion, component variants and composition, navigation presentation, and the
presentation of library, details, search, home and player. §B4 adds that authoring should eventually
reach "maximum reasonable creator freedom, potentially including CSS/SCSS/LESS or another expressive
source layer for Web, without reducing themes to a crippled CSS subset".

**These two statements contradict each other, and the contradiction is not cosmetic.** Under
RFC-0005 a theme that wanted to reorder the home page or change how a media card is composed had
nowhere to say so; the only honest answer was "that is not a theme, that is a layout preset". Under
the current direction that answer is wrong.

This RFC resolves the contradiction in favour of the product direction, and it does so by
**evolving** the existing schema rather than starting a second theme system beside it. Nothing in
`tesserafin-design/` is abandoned: the token vocabulary is unchanged, the generator is unchanged in
shape, and both official themes migrate without losing a token.

What this RFC does **not** do is accept the direction uncritically. §6 sets the boundaries a theme
may never cross, and §7 sets the compiler boundary the advanced source layer ships behind (amended 2026-12-21; it was reserved until then).

---

## 2. Scope

**In scope**: the theme manifest contract; the split between the universal layer and the platform
renderer layer; what a client does with a theme it does not fully know; the security and accessibility boundary; the
official-theme migration; the naming correction.

**Out of scope**, explicitly: marketplace upload, payments, account identity, package signing,
source protection, remix enforcement, and the choice or naming of a third official theme. §4.8
records *lineage metadata* only, which is the part a later marketplace needs to already exist; it
is not, and must not be presented as, an enforcement mechanism.

---

## 3. Two layers, and why the split is the whole design

```
┌─ UNIVERSAL LAYER ────────────────────────────────────────────┐
│  identity · compatibility · licence · modes · profiles       │
│  tokens (colour, type, space, shape, elevation, blur,        │
│          density, motion) · asset roles                      │
│  semantic component variants · composition recipes           │
│  lineage                                                     │
└──────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌───────────────┐   ┌───────────────────┐   ┌───────────────┐
│ Web renderer  │   │ Android/TV        │   │ Apple         │
│ (implemented) │   │ renderer (future) │   │ (future)      │
└───────────────┘   └───────────────────┘   └───────────────┘
```

The universal layer names **what a presentation means**: a surface, a media card, a navigation
shell, an accent colour, a motion duration. It never names a React component, a Compose modifier, a
SwiftUI view or a CSS selector.

The platform layer is where everything platform-specific lives: `web` in the manifest. Another
platform would add a key beside it and change nothing in the universal layer.

This is not decoration. It is the constraint that stops the contract from becoming Web-only the
moment the advanced Web authoring layer arrives (§7): that layer is a *renderer* concern, declared
under `web`, and nothing in the universal layer depends on it. If a future change
would require the universal layer to know about CSS, that change is wrong and must be redesigned.

---

## 4. The universal layer

Normative source: `tesserafin-design/schema/theme.schema.json`. This section explains the intent;
the schema is what validates.

### 4.1 Identity and versioning

`id` is `namespace.name` and is **stable identity**: it is the persisted user setting and the
selector the theme's tokens are scoped by. Renaming a theme changes `name`, never `id`. `version` is
the theme's own SemVer.

`contractVersion` is required and is `2`. A v1 manifest — one with no `contractVersion` — is
rejected with a message that says so, rather than producing a pile of schema errors caused by the
version difference itself.

### 4.2 Compatibility, author, licence

`compatibility` carries a loose SemVer range per platform; at least one is required. `license` is an
SPDX identifier. Both are required, because a theme whose licence is unknown cannot be redistributed
and a theme whose target version is unknown cannot be safely applied.

### 4.3 Modes and profiles

`modes` lists the colour modes the theme provides (`light`, `dark`). `profiles` carries the tokens
that change with the screen, or with what a person asked of their system. On the web they are CSS
alone, compiled with the rest of the theme (`src/themes/platform/themeCss.ts`): nothing listens for
them, and they are right from the first paint. From the weakest to the strongest:

| Profile | On the web |
| --- | --- |
| `pointer`, `touch` | `(hover: hover) and (pointer: fine)`, `(pointer: coarse)` |
| `compact`, `medium`, `expanded` | under 600px, under 840px, from 840px: Android's window size classes |
| `remote` | the television layout (`.layout-tv`) |
| `lowPower` | `(update: slow)` |
| `reducedTransparency` | `(prefers-reduced-transparency: reduce)` |
| `reducedMotion` | `[data-rf-reduced-motion]`: the system asks for it, or the person did in the settings (`themes/motionChoice.ts`) |

A theme does not have to provide for the last two, and cannot get in their way. With reduced motion
every duration is zero, with reduced transparency nothing is blurred: `src/ui/tokens/derived.css` says
so above any theme. The translucent surfaces of a theme are then opaque, with the page's colour mixed
in, unless its own `reducedTransparency` gives others.

**v2 change**: v1 typed a profile override as `additionalProperties: true`. That let an imported
theme carry arbitrary keys inside a profile, which is exactly the hole the "themes cannot execute
anything" claim depends on not existing. v2 types it as a genuine deep-partial of the token schema —
same groups, same leaf constraints, nothing required — and
`tesserafin-design/__tests__/schema-partial-parity.test.ts` fails if the two schemas drift.

### 4.4 Tokens

Unchanged from RFC-0005 §7.1. The token vocabulary did not move: no group, key or leaf constraint
was added, removed or retyped. That is what makes migration parity assertable rather than argued.

### 4.5 Asset roles

`assets` maps a **role** (`logo`, `wordmark`, `monogram`, `favicon`, `backdrop`, `loginBackdrop`,
`placeholderPoster`, `placeholderBackdrop`) to a package-relative path. The path pattern admits no
scheme and no `//`, so `https://…`, `data:…` and `javascript:…` are unrepresentable — a theme can
only name a file it ships. A renderer with no asset for a role uses its built-in one.

### 4.6 What a theme can choose

`presentation` holds a theme's choices about the interface: how surfaces, cards, titles, the header
and the navigation look, and how each page is laid out. Everything a theme can choose is in one
table, `src/themes/platform/vocabulary.ts`, with the words the Theme Studio shows for it. The
TypeScript types, the JSON Schema a theme is checked against and the Studio's form are read from that
table, so they cannot disagree. This document does not repeat it.

The application's own choice for each of them is `DEFAULT_PRESENTATION`, in
`resolvePresentation.ts`. A theme states only what it changes.

Every choice is an attribute of `<html>`: `data-rf-<group>-<key>`, for example
`data-rf-surface-variant='glass'`. A style can therefore follow a choice wherever it is, without the
component knowing about it.

A theme names a choice. It does not supply a DOM structure, a class name or a component: the day a
theme could target `.MuiPaper-root` or an inner `<div>`, neither could change again. Its CSS (§7)
addresses the same published slots.

### 4.7 Page composition

`presentation.page` orders, selects and lays out what a page holds. Three rules bound it, and the
page's tests hold each of them:

- **It never changes what is requested.** A page asks the server for the same data under every
  theme. A section a theme leaves out is loaded and not shown; otherwise a theme would decide what
  the client asks for.
- **It never changes what a section holds**: neither its items, nor their order, nor their links.
  Showing the featured title does not take it out of its shelf.
- **It cannot name what must always be there.** The name of an item, its playback, its tracks, its
  favourite and watched controls, its recording controls, its warnings, and the loading, empty and
  error states are not in the vocabulary, so no theme can hide or move them.

The sections of an item's page are families: `episodes` is whatever the item contains, tracks and
collection members included, and `mediaInfo` is the whole panel of facts. A theme never sees the
names the page uses for its own parts.

### 4.8 Lineage

`lineage.basedOn` names the theme a derived theme derives from; `lineage.remixable` records the
author's intent; `lineage.attribution` carries the line a derivative is asked to display.

This is **metadata, not enforcement**. Nothing in this contract prevents someone from ignoring
`remixable: false`. Signing, source protection and marketplace policy are what would make it
meaningful, and all three are out of scope (§2). Recording the metadata now means a later
marketplace does not have to migrate every existing theme to acquire it.

---

## 5. What a client does with a theme

A theme does not say what it needs of a client, and a client does not say what it supports. Each one
reads the universal layer, applies what it knows, and draws its own default for the rest. An older
client therefore shows a newer theme with fewer of its refinements, never broken and never refused.

The first version of this RFC had the opposite: a closed list of capabilities, a `required` and an
`optional` half in every manifest, a `supports` list per renderer, and a resolver that compared
them. No theme ever required anything, the Web client supported everything, and Android never read
the lists. They cost a line in five places for every new choice, so they are gone.

`web` holds what only the Web client reads: the theme's CSS (§7). Another client that needs a layer
of its own adds a key beside it.

## 6. What a theme may never do

### 6.1 Boundaries

A theme may not, under any renderer:

- execute JavaScript, or carry anything that becomes executable;
- issue a network request, or reference a network resource;
- read or influence authentication tokens, sessions or media APIs;
- weaken focus visibility, contrast, reduced-motion or screen-reader behaviour;
- replace or alter playback or session logic;
- override authorization, or change what a security-relevant surface says.

Presentation is the whole of a theme's authority. Permissions, data access, playback correctness,
business logic and required accessibility behaviour are outside it, permanently.

### 6.2 How this is enforced, not merely asserted

**The manifest schema is a closed declarative vocabulary.** Every object sets
`additionalProperties: false`; every leaf is an enum, a bounded pattern or a token value. A theme
cannot carry a script, a URL, a credential or an unknown key — not because anything strips them, but
because there is no key they could arrive under and no value shape that could hold them. Validation
rejects the whole document; it never sanitises part of one and continues.

`assertNoExecutableSurface` in `src/themes/platform/validateManifest.ts` is **defence in depth on top
of that, not the primary control**: it re-checks the raw package text for `<script>`, `javascript:`,
`data:text/html`, inline event handlers, network URLs, `eval(`, `new Function` and `import(`. It is
not a general code detector — that would be a losing game and is not the control doing the work.

**No unstable selector is ever exposed.** Themes address published semantic slots
(`data-rf-slot="surface"`, `data-rf-slot="media-card"`) and published variant enums. Generated MUI
class names and internal DOM structure are not part of the contract and never become part of it.
Had the only workable implementation required exposing them, this RFC would have stopped instead;
it did not, because `src/ui/` already publishes a primitive set with stable slots.

### 6.3 Import validation

One validator, one schema. `validateManifest.ts` reads `theme.schema.json` directly and runs it
through the same dependency-free validator the Node generator uses, so an in-app import and
`npm run generate:tokens` cannot disagree about what a valid theme is.

Every failure mode of an untrusted file is a returned issue, never a throw: malformed JSON, a
non-object document, a v1 manifest, a schema violation, an executable surface, an incompatible
version. The importer keeps the user's existing draft untouched.

### 6.4 Accessibility invariants

Themes control colour. Colour is where accessibility is most easily destroyed. So the palettes
themselves are gated: `tesserafin-design/__tests__/palette-contrast.test.ts` measures every shipped
palette against WCAG 2.2 SC 1.4.3 (4.5:1 for text) and SC 1.4.11 (3:1 for the focus indicator and
meaningful UI colour), compositing alpha rather than measuring a translucent token as if it were
opaque.

**This gate found a real defect on its first run.** `--rf-color-focus` is the focus ring —
`outline: 2px solid var(--rf-color-focus)` across the whole modern UI. Tesserafin Classic declared
it as `rgba(255,255,255,0.12)` in dark mode and `#bbb` in light: **1.38:1 and 1.71:1**, against a
3:1 requirement. Tesserafin Glass's light mode was 2.01:1. A keyboard-only user could not reliably
see where focus was. All three are corrected in this RFC's implementing PR; dark Classic now uses
the canonical Tesserafin water accent `#18b8b2` (7.74:1), light Classic a darker step of the same
hue `#0d7a76` (4.62:1), and light Glass the opaque form of its own existing primary `#0a6689`
(5.71:1).

**Which pairs the gate measures is a fact about the stylesheets, not about the tokens.** Every focus
ring in this codebase is `outline: 2px solid var(--rf-color-focus); outline-offset: 2px` — all ten
sites. A positive offset draws the ring outside the border box with a background-coloured gap, so
its adjacent colours are `background` and `surface`, never the element's own `primary` fill. `focus`
and `primary` may therefore legitimately hold the same value. A zero or negative `outline-offset`
introduced later would put the ring on the fill and silently invalidate that requirement list.

Four contrast failures remain, all in Classic's inherited `#00a4dc` primary and `#ed6c02` warning.
They are recorded in `KNOWN_INSUFFICIENT` and the recording is a **ratchet, not a snapshot**: the
list is asserted to be exactly the set of current failures, so a pair that starts passing fails the
test until its waiver is deleted, and a pair that starts failing without a waiver fails outright.
The list can only shrink. The Classic palette refresh is what shrinks it to empty.

---

## 7. The advanced Web source layer

The product direction requires that community themes not be permanently confined to a token-only
subset. Tokens and recipes stay the first, portable layer; the Web source layer is where a theme
goes beyond them on the Web renderer.

### 7.1 What a theme declares

```json
"web": { "css": "[data-rf-slot=\"media-card\"] { … }" }
```

Plain CSS, at most 32 768 characters. Authors who write SCSS or Less compile it first.

A control is what its slot says, whatever draws it, and one stylesheet draws it from what the theme
chose (`src/ui/components/<Name>/<Name>.scss`). A theme goes as far as it needs:

1. **choose**: `presentation.button.shape: "ticket"`;
2. **set** a property the stylesheet reads, on the page or on one place:
   `[data-rf-slot="home-hero"] [data-rf-slot="button"] { --rf-button-main-tone: #ffc52e }`;
3. **draw**: any rule on `[data-rf-slot="button"]`, which comes after the app's own.

What a button says about itself is published with it: `data-rf-button` (`main`, `second`, `quiet`),
`data-rf-tone` (`danger`, `warning`, `inherit`) and `data-rf-size` (`small`, `large`).

A title is `title`, and `data-rf-title` says of what: a `page`, a `section`, a `group`, a `dialog`,
or the `hero`. All are written in one typeface, a token of the theme (`typography.display`), and
`presentation.title` says the rest. Buttons and menus take that typeface with `family: "display"`.

The ways from one place to another are one family too. A `nav` holds the destinations, each a
`nav-item` with its `nav-icon` and its `nav-name`, and `data-rf-nav` says where it is: in the
`header`, in a column at the `side`, in a `dock` at the bottom of a phone, or in a `menu`, which
always writes every name. `tabs` holds
the parts of a page, each a `tab`. The one shown carries `data-rf-current`, and the mark that says
so, one per `nav` or `tabs`, slides from one to the next: `presentation.navigation` and
`presentation.tabs`, `--rf-nav-*` and `--rf-tabs-*`. Which places are listed, and in what order, is
never the theme's business (§6.1).

What comes in front of the page is one family, whoever opens it: `dialog`, `menu` with its
`menu-item`s, and the `veil` between them and the page, from `presentation.overlay`.
A theme says where a form stands; a question stays in the middle, and what one filters stays in sight.
What is said in passing is `toast` and `tooltip`, from `presentation.message`.

How far something is, is `progress`: `--rf-progress-at` says it, from 0 to 1, for a bar or, with
`data-rf-progress="ring"`, around a number. `presentation.progress` draws it everywhere, and
`presentation.mediaCard.progress` says where it stands on an artwork. When nobody knows how long it
takes, it is `loading`, from `presentation.loading`. With less motion, it fades instead of moving.

How the window changes is `presentation.motion`: `page` from one page to the next, `theme` when this
theme takes the place of another. With `artwork: "carry"`, the picture of the card one opens becomes
that of the item's page, and goes back to its card. The header, the navigation and the player keep still while a page
changes, and the page that arrives is live from its first frame. A theme may draw its own movement
with `--rf-page-in`, `--rf-page-out` and their durations. `part` is for what is under the tabs of a page
(`tab-panel`, `--rf-part-in`): it knows on which side its tab is (`--rf-part-way`). Nobody who asked for less motion sees any.

What lies over a film is `presentation.player`: where the controls stand and on what, where play and
pause are, where the line of the film and its title are. Its parts are `player-top`, `player-title`,
`player-controls`, `player-transport`, `player-extras`, `player-chapter`, `player-preview`,
`player-skip`, `player-level` and `player-next`. The film itself is not the theme's to touch.

An `icon` is a letter of a font that has a weight and a fill, cut down to those the application
names (`npm run generate:icons`). `presentation.icon` chooses its shape, its weight and how it is
filled; with `active`, the icon of what is on fills up. `--rf-icon-weight` and `--rf-icon-fill` set
them in between. What an icon says is so (a favourite) is filled in every theme.

A number or a word about what it stands on is a `badge`, from `presentation.badge`; with
`data-rf-tone` it says how serious it is. Whatever its colour, one cannot see through it: it may stand
on a picture. Somebody's picture is an `avatar`, and `avatar-button`, which opens one's own menu, has
its outline (`presentation.avatar`).

### 7.2 The compiler boundary

`src/themes/platform/webSource.ts` is a pure function from untrusted text to insertable CSS. It is
an **allow-list compiler, not a sanitiser**: output is rebuilt from pieces that each passed a check,
and one failed check rejects the whole source with a line-numbered issue. It runs in the importer
(`validateManifest`), in the Studio editor as the author types, and again before a page shows the
theme (`ownThemes.ts`, the Studio preview), so the three cannot disagree about what applies.

| §6.1 boundary | How the compiler holds it |
|---|---|
| No network, no files | `url()`, `image-set()`, `src()`, `attr()`, `@import`, `@font-face` are outside the vocabulary; backslash escapes are refused, so none can be spelled indirectly. |
| No executable surface | No `expression()`, `behavior`, `-moz-binding`, `all`; the character `<` is refused. |
| No unstable selector | Selectors name published slots (`[data-rf-slot="…"]`, the list in `PUBLISHED_SLOTS`, held equal to the slots the app renders by a test), `data-rf-*` variant attributes, a few ARIA state attributes, element names and allow-listed pseudo-classes. Classes, ids, `:has()` and attribute operators are refused. Every selector must name a slot, or be `:root`. |
| Scoped | Every rule is prefixed with the theme's scope, so it applies only while that theme is active. The `<html>` attributes the scope owns cannot be selected. |
| Security-relevant surfaces | See protected surfaces, below. |
| No invented text | `content` accepts only `""`, `none` or `normal`, and only on `::before`/`::after`. |
| Accessibility | Focus rules may not set `outline*`, and the focus tokens (`--rf-color-focus`, `--rf-focus-*`) cannot be overridden from CSS; `!important` is refused, so what a person asked of their system stays above the theme (§4.3); every `animation*`/`transition*` declaration is emitted only under `@media (prefers-reduced-motion: no-preference)` and outside `[data-rf-reduced-motion]`. |
| Bounded | 32 768 characters, 1 000 rules, at-rules (`@media`, `@supports`, `@container`, `@keyframes`) nested three deep. Keyframes are renamed `rft-*` so they cannot replace the app's own. |

**Protected surfaces.** Sign-in, passkeys, the Theme Studio and the administration dashboard set
`data-rf-protected` on `<html>` while mounted (`themes/platform/protectedSurface.ts`), and every
compiled scope carries `:not([data-rf-protected])`. While one of those screens is shown, no theme CSS
applies anywhere in the document — not on the screen and not on an ancestor that could hide or cover
it. Tokens and recipes still apply there. The Studio is protected for recovery as much as for
trust: a theme whose CSS breaks the app can always be removed from a Studio its CSS cannot reach.
Its preview is the application itself, in a frame (`studioFrame.ts`): that page alone draws the draft,
with its CSS and fonts, under the same scope and on the same protected pages as an applied theme.

### 7.3 Theme packages, asset roles and fonts

**Shipped 2026-12-21** for local themes (`themes/platform/themePackage.ts`, `packageRuntime.ts`).
The CSS layer still accepts no image and no font; both arrive with the **theme package**.

1. **Package format.** A theme is its manifest plus the files it names under package-relative
   paths (the §4.5 pattern makes `https:`, `data:` and traversal unrepresentable). Files are
   identified by their bytes, never by name or declared type: PNG, JPEG, WebP, AVIF and WOFF2 only;
   SVG is refused until a sanitising boundary exists for it. A package holds only files its manifest
   names. Limits: 1 MB an image, 512 KB a font, 24 files, 16 fonts, 4 MB in all. A local draft keeps
   its files in IndexedDB (re-sniffed on every load) and exports as **one JSON file** with the files
   inside as base64; an import is refused unless its files and manifest match exactly.
2. **Asset roles.** Each bound role is exposed as a custom property holding a `blob:` URL the
   renderer created from validated bytes: `--rf-asset-logo`, `-wordmark`, `-monogram`, `-backdrop`,
   `-placeholder-poster`, `-placeholder-backdrop`. A theme writes
   `background-image: var(--rf-asset-backdrop)`; `url()` stays refused. The app reads `backdrop`
   behind every page and the two placeholders in `MediaCard`. `favicon` (browser chrome) and
   `loginBackdrop` (a protected surface) are refused by the Web renderer.
3. **Fonts.** The manifest's universal `fonts` array declares family, weight, style, an
   optional `unicodeRange` (one face split into subset files) and a WOFF2 file. The renderer registers each with the `FontFace` API straight from its bytes (no URL, no
   request) under a name of the theme's own (`rft-<theme>-<family>`), and rewrites the declared
   family to it wherever the theme's typography tokens or CSS name it. Nothing is loaded for an
   inactive theme, and the app's own bundle never grows with a theme's fonts.
4. **Protected surfaces.** The asset properties and the rewritten font tokens are declared under
   `:not([data-rf-protected])`. On sign-in, passkeys, the Studio and the dashboard they are unset:
   no theme image appears and a declared family resolves to nothing, so the stack falls through to
   its next family. A theme font can never draw the words of a protected screen.
5. **Account themes** carry no package: display preferences hold 64 KB. The account copy keeps
   tokens, recipes, texts and CSS, and drops `assets` and `fonts`, so other devices degrade exactly
   as a renderer without packages does.
6. **Official themes** are packages too: a folder of `tesserafin-design/themes/` with a manifest,
   the tokens, and when they need them a `theme.css`, fonts and their licence. `npm run
   generate:tokens` turns each one into a single stylesheet of the app (`src/themes/official/`),
   with its CSS compiled by §7.2's compiler.
   Their fonts keep their own family names, because they ship with the app: any theme may use them,
   and a browser only downloads those of the text it draws. A Studio copy gets the same files and CSS
   in its own package; a copy of Classic carries no font, since Figtree is always there.
7. **Google Fonts, at authoring time only.** The Studio can download a face of any Google Fonts
   family into the draft's package: Latin, plus one other script the author picks. The catalogue
   ships with the app, because Google's cannot be read from a browser; `npm run
   update:google-fonts` refreshes it and stops on a licence that is not OFL, Apache 2.0 or UFL.
   Chinese, Japanese and Korean characters are left out: Google splits them into about a hundred
   files, and a package holds sixteen. The download happens on an explicit click, beside a notice
   that Google sees the author's IP address, without cookie or referrer. This does not relax §6.1:
   applying, previewing, exporting or importing a theme makes no request.

### 7.4 One way onto the page

Every theme is shown the same way, whoever made it. `themes/chosenTheme.ts` goes from what a person
chose (on this device, then for the account, then the default) to a `ShownTheme`: an id, a mode, the
presentation, the words and, for a theme of their own, its CSS. `themes/shownTheme.ts` holds the one
the page shows, and the dashboard's if it has its own; `drawTheme` writes it on `<html>` as
`data-rf-theme`, `data-rf-mode`, one attribute per choice, and one `<style>`.

An official theme brings no CSS: the stylesheet of the app holds them all. Someone's own theme is
compiled in the browser by the code that builds the official ones (`themeCss.ts`, `webSource.ts`), so
nothing an official theme can do is out of its reach. That code is a chunk fetched only by those who
have such a theme, or open the Studio.

The page never shows another theme first. The last theme of the app is kept on the device (its name,
its mode and its background; with its CSS if it is someone's own), and a short script in `index.html`
puts it on `<html>` before the browser paints. The app starts from the same record, so the sign-in
page and the first render have the theme too. The images and fonts of a package join it once the app
has read them.

A splash covers the app until its first page has its texts, fonts and pictures, or for 800 ms at most.
It is a surface of the theme like any other: its CSS draws it through the slots `splash` and
`splash-logo`, and how it goes away under `[data-rf-leaving]`. The app removes it when those
animations have ended, and after two seconds in any case.

Signing and distribution (#117, #118) stay separate and never gate local creation, import or export.

---

### 7.5 Choosing a theme

A choice is a theme and a mode: `light`, `dark`, or `auto` for the one the device is in. It is kept
as `<id>` or `<id>:<mode>`; without a mode, a theme is in the first of its `modes`. The account keeps it
on the server, in the display preferences `theme` of the client `tesserafin`:

| Key | What it holds |
| --- | --- |
| `themeId`, `mode` | the official theme, and how it is lit |
| `studio` | the theme published from the Studio, while it is the one of the account |
| `aside` | the same, while the account has an official theme: choosing it again brings it back |

A device may have a choice of its own, which comes first. `/appearance` shows the person's own home
page in every theme, each in a document of its own (`ThemeFrame.tsx`): the rules of one theme do not
reach another, and nothing has to be drawn twice. A choice is applied at once.

## 8. Migration

### 8.1 Official themes

Both official themes migrate to v2. Their `tokens.json` files keep every token they had, and the
only value changes are the three `focus` colours corrected in §6.4. Their `id`s are unchanged, so no
user's saved theme preference is orphaned.

`official.classic` 0.1.0 → 0.2.0; `official.glass` 1.0.0 → 1.1.0.

**2026-12-21.** `official.cinema` 1.0.0 → 2.0.0: a darkened auditorium (burgundy, brass, Big Shoulders
Display) replaces the black-and-red palette. `official.edition` 1.0.0 → 1.1.0: Newsreader headlines
and a light mode, offered as its own entry (`official.edition.light`); dark stays the default.

**2026-12-21, card shapes and shelf layouts.** `mediaCard.shape` (`rectangle`, `circle`, `arch`,
`ogee`, `ticket`, `scallop`, `slant`) cuts the artwork's outline. `page.home.shelves` gives each Home
shelf a `layout` (`row`, `grid`, `mosaic`, `stagger`, `list`) and, if wanted, its own `shape`. Only
`row` scrolls sideways. Both change how the same cards look, never which cards there are, their order
or their links. A client that lacks a value
uses `rectangle` and `row`. Édition 1.2.0, Cinéma
2.1.0 and Glass 1.3.0 use them; Classic does not. `official.vibrant` 1.0.0, an Indian street-food
stall, is the theme that shows most of them at once.

### 8.2 Naming

RFC-0005 §8 named the official themes "Reefin Classic" and "Reefin Glass". Every **active,
user-facing** occurrence is now "Tesserafin Classic" and "Tesserafin Glass": the manifests, the
registry, both theme pickers, and the comments that describe current behaviour.

`scripts/verify-no-new-reefin.mjs` previously carried these two strings on its **exemption** list as
deferred branding. They have moved to its **denylist**, so the correction cannot silently regress.
That is a strengthening of that gate: nothing it matched before is unmatched now.

Genuinely historical references are preserved: RFC-0001 through RFC-0005 are accepted history and are
not rewritten. This RFC supersedes RFC-0005 §7/§8 in
the open, by existing, rather than by editing it.

### 8.4 Why 0007 and not 0006

The published corpus in this repository is RFC-0001 through RFC-0005. `0006` is nevertheless **not
free**: `tesserafin#104` records, in detail and with a dated correction, that RFC-0006 is the
native-client strategy — a real decision (a separate Kotlin Multiplatform repository, web wrappers
rejected) that exists only as an untracked draft and has never been published. Taking `0006` for the
theme platform would collide with a decision the roadmap already cites by number, and renumbering
afterwards is exactly the invisible rewriting of accepted history this project has committed not to
do. `0006` stays reserved for the native-client RFC whenever it is published.

### 8.3 Community themes

There are none yet, so there is no migration burden. A v1 manifest is rejected with a message naming
the version difference, not silently upgraded: silently upgrading would mean guessing at intent for
every field v2 added.

---

## 9. Consequences

**Accepted**: the manifest grew, and the schema is now the security boundary rather than merely a
validation convenience — so loosening it anywhere is a security change and must be reviewed as one.
`additionalProperties: false` is load-bearing, not stylistic.

**Rejected**: a parallel v2 theme system beside the existing one. Two systems would mean two
generators, two validators and two definitions of "valid theme", and the second would drift.

**Rejected**: constraining themes to tokens permanently. That is the position this RFC exists to
supersede.

**Deferred**: the third official theme (#142 §B2), package signing, marketplace, and the advanced
source layer's compiler boundary. Each has its own follow-up under the Theme Platform epic.
