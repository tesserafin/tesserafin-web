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
renderer layer; capability declaration and fallback; the security and accessibility boundary; the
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

The platform renderer layer is where everything platform-specific lives, under `renderers.<platform>`
in the manifest. Adding the Android renderer adds a key there and changes nothing above it.

This is not decoration. It is the constraint that stops the contract from becoming Web-only the
moment the advanced Web authoring layer arrives (§7): that layer is a *renderer* concern, declared
under `renderers.web.source`, and nothing in the universal layer depends on it. If a future change
would require the universal layer to know about CSS, that change is wrong and must be redesigned.

---

## 4. The universal layer

Normative source: `tesserafin-design/schema/theme.schema.json`. This section explains the intent;
the schema is what validates.

### 4.1 Identity and versioning

`id` is `namespace.name` and is **stable identity**: it is the persisted user setting, the MUI
colour-scheme key and the generated stylesheet selector. Renaming a theme changes `name`, never
`id`. `version` is the theme's own SemVer.

`contractVersion` is required and is `2`. A v1 manifest — one with no `contractVersion` — is
rejected with a message that says so, rather than producing a pile of schema errors caused by the
version difference itself.

### 4.2 Compatibility, author, licence

`compatibility` carries a loose SemVer range per platform; at least one is required. `license` is an
SPDX identifier. Both are required, because a theme whose licence is unknown cannot be redistributed
and a theme whose target version is unknown cannot be safely applied.

### 4.3 Modes and profiles

`modes` lists the colour modes the theme provides (`light`, `dark`). `profiles` carries per-profile
token overrides for `pointer`, `touch`, `remote`, `compact`, `medium`, `expanded`, `reducedMotion`,
`reducedTransparency` and `lowPower`.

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

### 4.6 Semantic component variants

`presentation.surface`, `presentation.mediaCard` and `presentation.navigation` select among
**published** variants of the presentation primitives in `src/ui/` — the ones that already carry a
`data-rf-slot` attribute. Each value is a closed enum.

A theme selects a variant. It does not supply a selector, a class name or a DOM structure. The
reason is §6.2: the moment a theme could target `.MuiPaper-root` or an internal wrapper `<div>`, the
generated MUI class names and the internal DOM would become public API, and no refactor of `src/ui/`
would ever be safe again.

`presentation.navigation` governs how navigation **looks** — shell form, label policy, side. It
never governs what navigation **contains**: which destinations exist is authorization and library
state.

The modern Web shell reads `shell` since THEME-IDENTITY-1. `topbar` keeps the destinations in the
application bar; `sidebar` and `rail` move the same destinations into a persistent column beside the
page, on wide screens only — below the `md` breakpoint every shell uses the menu drawer, because a
persistent column on a phone costs the content it organises. The destinations are in exactly one
place at any width. `labels` and `position` apply to the column. Binding `shell` corrected the
platform default from `sidebar` to `topbar`, the bar every user had always seen: a default must
reproduce current behaviour (the rule Home's and Item Details' defaults were corrected under), and
a theme that wants the column — Tesserafin Classic — declares it.

### 4.7 Declarative composition recipes

`presentation.page.home`, `.library` and `.itemDetails` order and select **published** sections. The
section vocabulary is a closed enum, so a recipe can reorder `continueWatching` before `nextUp`, or
drop `recommendations`, but it cannot introduce a section the renderer does not implement.

All three are now **implemented by the Web renderer**. Each moved from "defined" to "implemented"
in the commit where its route began reading the resolved recipe, and never before — Home in #127,
Library in #128, Item Details in #129 Step 2.

#### The Item Details vocabulary

`presentation.page.itemDetails` has six keys: `hero`, `backdrop`, `facts`, `controls`, `people` and `sections`.

`hero` — `backdrop` | `poster` | `minimal` | `immersive` — selects an artwork **layout treatment**.
It is not a data decision, and four things are true of it under every value: it causes no additional
image or API request, it never overrides the reader's own backdrop setting, a `Person` and a `Book`
never gain a backdrop, and the poster is rendered.

`immersive` (THEME-IDENTITY-1) makes the backdrop the page's lead: a full-width band with the
identity, the facts, the actions and the track selectors set over its foot, and the poster as an
inset. It reads the backdrop `backdrop` already reads. Because its geometry is built on the band, it
is laid out as `poster` wherever the band cannot render — no backdrop artwork, a `Person` or a
`Book`, or the reader's details banner turned off.

`facts` — `table` | `inline` — groups the people, studio and genre lists. `table` gives each list a
labelled row; `inline` runs the values together on one line, labels kept for assistive technology.
Neither changes which lists exist, their order, their labels or their links. The default is `table`,
which is what the route rendered before the key existed.

`controls` — `form` | `pill` — dresses the FIXED action bar and track selectors. `form` is a
labelled form (rectangular buttons, a label column beside each selector); `pill` is a player's
controls (a large play pill with a play glyph, outlined secondary pills, round icon toggles, and one
row of selector chips with the label inside each). It is a presentation of the fixed region, not a
decision about it: the same controls, order, labels, states and keyboard behaviour exist under both,
which is what keeps it inside RFC-0007 §6.1. Default `form`.

`people` — `cards` | `portraits` — draws cast and crew as poster cards or as round head-shots with
initials standing in for a missing picture. Same people, order, names, roles and links. Default
`cards`.

`sections` orders and selects **content families**:

| Token | The content family it names |
|---|---|
| `overview` | Descriptive prose about the item — its tagline and its synopsis |
| `mediaInfo` | The item's factual panel: dates, birthplace, broadcast day, tags, outward reference links, and the genre/studio/crew lists |
| `nextUp` | The next thing to play |
| `episodes` | What the item contains — episodes, tracks, playlist entries, collection members, the further parts of a multi-part video |
| `lyrics` | Song lyrics |
| `moreFrom` | Other items from the same artist or the same season |
| `cast` | The people in it, including guest appearances |
| `schedule` | What is going to air — a channel's programme guide, a series timer's recordings, a series' upcoming broadcasts |
| `extras` | Bonus material shipped with the item, and its music videos |
| `chapters` | An index into the item's own timeline |
| `related` | Other items connected to this one, and the collections it belongs to |

The enum widened from five names to eleven in #129 Step 2. `overview`, `cast`, `episodes`,
`related` and `mediaInfo` are **retained verbatim**, so every manifest that was valid before remains
valid; widening a closed enum is backward-compatible, renaming a member is not. Two of the retained
names are wider than they sound — `episodes` covers any contained children, `mediaInfo` covers the
whole fact panel — and that is a cost of compatibility, paid once and documented rather than fixed
by a rename.

The **private** identifiers the Web renderer's own route uses to name its surfaces are deliberately
not this vocabulary. They are characterization hooks that let a frozen contract judge a migrated
route; publishing them would make a Web DOM detail into cross-platform theme vocabulary, and every
other renderer would inherit a shape it has no reason to have.

#### What no recipe can reach

There is no token for the item's identity or its required primary information, for the playback,
resume and replay controls, for the media-source, audio, subtitle and video selectors, for the
played/favourite/rating controls, for permission and administrator gates, for destructive and
context-menu actions, for recording controls and editors, for required warnings, for the loading,
empty, error and authorization states, or for keyboard and focus behaviour. These are **fixed
regions** (§6.1). The mechanism is structural rather than advisory: the vocabulary cannot name
them, so a recipe cannot select, hide, reorder or enable one.

### 4.8 Lineage

`lineage.basedOn` names the theme a derived theme derives from; `lineage.remixable` records the
author's intent; `lineage.attribution` carries the line a derivative is asked to display.

This is **metadata, not enforcement**. Nothing in this contract prevents someone from ignoring
`remixable: false`. Signing, source protection and marketplace policy are what would make it
meaningful, and all three are out of scope (§2). Recording the metadata now means a later
marketplace does not have to migrate every existing theme to acquire it.

---

## 5. The platform renderer layer

### 5.1 Renderer declarations

`renderers.web` declares what the Web renderer supports, plus the `source` layer
(§7). `renderers.android`, `.ios` and `.tv` are reserved and accept only `supports`.

Every renderer key is optional. A manifest that declares no renderer at all is valid — it is a purely
universal theme, and every renderer applies what it can.

### 5.2 Capabilities

The capability vocabulary is **closed**:

| Capability | Meaning | Web renderer |
|---|---|---|
| `tokens.core` | The eight token groups | **implemented** |
| `tokens.profiles` | Per-profile token overrides | **implemented** |
| `assets.roles` | Asset roles (§4.5) | bound (2026-12-21, §7.3) |
| `assets.fonts` | Theme fonts (§7.3) | bound (2026-12-21) |
| `presentation.surface` | Surface variants | **implemented** |
| `presentation.mediaCard` | Media-card variants | **implemented** |
| `presentation.navigation` | Navigation presentation | **implemented** |
| `presentation.page.home` | Home composition recipe | **implemented** |
| `presentation.page.library` | Library composition recipe | **implemented** |
| `presentation.page.itemDetails` | Item-details composition recipe | **implemented** |
| `source.web.css` | Advanced Web source layer (§7) | bound (2026-12-21) |

Closed rather than open on purpose: a theme that could claim an undefined capability would be asking
a renderer to guarantee something nobody has specified. An unknown capability name is a validation
error.

A theme splits its capabilities into `required` and `optional`.

### 5.3 Fallback, and why "defined but not bound" is stated out loud

`src/themes/platform/resolvePresentation.ts` is the one place a theme's declaration and a renderer's
declaration meet:

- a **required** capability the renderer does not implement means the theme **must not activate**,
  and the caller is told which capability is missing. Rendering it half-right and letting it look
  broken is worse than refusing with a reason.
- an **optional** capability the renderer does not implement means the theme's value for it is
  replaced by the **platform default**, and the substitution is reported in `fallbacks`. Falling
  back is a documented downgrade, not an error, and it is observable rather than invisible.
- fallback is **per capability, never per key**. A renderer either speaks `presentation.mediaCard`
  or it does not; partially honouring it would produce a presentation neither the theme author nor
  the platform designed.

**Amended 2026-08-05.** `assets.roles` was originally listed as implemented. It was not: a theme's
`assets` block names a package-relative path, and there is no theme package — an official theme
ships no asset files and a local draft is one JSON document with nothing attached. There was no file
any loader could resolve. Binding it needs the package format (§9, deferred), not a loader, so the
row was corrected rather than a loader written against nothing. `presentation.surface`,
`.mediaCard` and `.navigation` moved the other way at the same time: declared before they were read,
and now genuinely read by `Surface`, `MediaCard` and `FloatingSidebar`. **Amended 2026-12-21:**
the package format now exists (§7.3), and `assets.roles` is bound through it.

The "defined, not yet bound" rows this table once held (none remain) were the honest half of this design. The alternative —
leaving page composition and the source layer out of the contract until they are implemented —
would make the vocabulary look complete when it is not, and would force a breaking contract change
later. Declaring them and letting them fall back says the true thing, and
`resolvePresentation.test.ts` asserts the fallback actually happens.

---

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

> **Amended 2026-12-21.** Until this date the layer was reserved: the schema accepted only
> `kind: "none"`. It is now open to plain CSS behind the compiler boundary below. The original
> reasoning — no source layer before an isolated boundary exists — is unchanged; the boundary now
> exists and is tested, so the layer opens on exactly the terms this section set.

The product direction requires that community themes not be permanently confined to a token-only
subset. Tokens and recipes stay the first, portable layer; the Web source layer is where a theme
goes beyond them on the Web renderer.

### 7.1 What a theme declares

```json
"renderers": { "web": { "source": { "kind": "css", "css": "[data-rf-slot=\"media-card\"] { border-radius: 0; }" } } }
```

Plain CSS only, at most 32 768 characters. SCSS, LESS and Sass are not accepted: each would need its
own isolated compiler, and authors can compile before importing. A theme that uses the layer
declares `source.web.css` — optional when it degrades to its tokens and recipes, required when it
does not. The Theme Studio declares it optional.

### 7.2 The compiler boundary

`src/themes/platform/webSource.ts` is a pure function from untrusted text to insertable CSS. It is
an **allow-list compiler, not a sanitiser**: output is rebuilt from pieces that each passed a check,
and one failed check rejects the whole source with a line-numbered issue. It runs in the importer
(`validateManifest`), in the Studio editor as the author types, and again in each renderer before
insertion (`localThemeOverlay.ts`, `accountStudio.ts`, the Studio preview), so the three cannot
disagree about what applies.

| §6.1 boundary | How the compiler holds it |
|---|---|
| No network, no files | `url()`, `image-set()`, `src()`, `attr()`, `@import`, `@font-face` are outside the vocabulary; backslash escapes are refused, so none can be spelled indirectly. |
| No executable surface | No `expression()`, `behavior`, `-moz-binding`, `all`; the character `<` is refused. |
| No unstable selector | Selectors name published slots (`[data-rf-slot="…"]`, the list in `PUBLISHED_SLOTS`, held equal to the slots the app renders by a test), `data-rf-*` variant attributes, a few ARIA state attributes, element names and allow-listed pseudo-classes. Classes, ids, `:has()` and attribute operators are refused. Every selector must name a slot, or be `:root`. |
| Scoped | Every rule is prefixed with the theme's scope, so it applies only while that theme is active. The `<html>` attributes the scope owns cannot be selected. |
| Security-relevant surfaces | See protected surfaces, below. |
| No invented text | `content` accepts only `""`, `none` or `normal`, and only on `::before`/`::after`. |
| Accessibility | Focus rules may not set `outline*`, and the focus tokens (`--rf-color-focus`, `--rf-focus-*`) cannot be overridden from CSS; `!important` is refused, so the interaction profiles' inline overrides keep winning; every `animation*`/`transition*` declaration is emitted only under `@media (prefers-reduced-motion: no-preference)` and outside `[data-rf-reduced-motion]`. |
| Bounded | 32 768 characters, 1 000 rules, at-rules (`@media`, `@supports`, `@container`, `@keyframes`) nested three deep. Keyframes are renamed `rft-*` so they cannot replace the app's own. |

**Protected surfaces.** Sign-in, passkeys, the Theme Studio and the administration dashboard set
`data-rf-protected` on `<html>` while mounted (`themes/platform/protectedSurface.ts`), and every
compiled scope carries `:not([data-rf-protected])`. While one of those screens is shown, no theme CSS
applies anywhere in the document — not on the screen and not on an ancestor that could hide or cover
it. Tokens and recipes still apply there. The Studio is protected for recovery as much as for
trust: a theme whose CSS breaks the app can always be removed from a Studio its CSS cannot reach.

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
6. **Official themes** are packages too (2026-12-21). Their files and licences live in
   `tesserafin-design/themes/<id>/fonts/`; `generate:tokens` turns the manifest's `fonts` into
   `@font-face` rules (`ui/tokens/<id>.fonts.css`), loaded with the theme and skipped on televisions
   and in `USE_SYSTEM_FONTS` builds. They keep their own family names: the files ship with the app,
   so there is nothing to isolate. Figtree belongs to Classic, the default theme, and is declared
   for every theme. Their CSS is their manifest's `source.css`, compiled by §7.2's compiler under a
   scope that yields to a local or account theme. A Studio copy gets the same files and CSS in its
   own package; a copy of Classic carries no font, since Figtree is always there.
7. **Google Fonts, at authoring time only.** The Studio can download a face of any Google Fonts
   family into the draft's package: Latin, plus one other script the author picks. The catalogue
   ships with the app, because Google's cannot be read from a browser; `npm run
   update:google-fonts` refreshes it and stops on a licence that is not OFL, Apache 2.0 or UFL.
   Chinese, Japanese and Korean characters are left out: Google splits them into about a hundred
   files, and a package holds sixteen. The download happens on an explicit click, beside a notice
   that Google sees the author's IP address, without cookie or referrer. This does not relax §6.1:
   applying, previewing, exporting or importing a theme makes no request.
8. **Start-up.** An applied local theme is restored on every page load by a chunk fetched only when
   there is one.

Signing and distribution (#117, #118) stay separate and never gate local creation, import or export.

---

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
or their links. They fall under the existing `presentation.mediaCard` and `presentation.page.home`
capabilities, and a renderer that lacks a value uses `rectangle` and `row`. Édition 1.2.0, Cinéma
2.1.0 and Glass 1.3.0 use them; Classic does not. `official.vibrant` 1.0.0, an Indian street-food
stall, is the theme that shows most of them at once.

### 8.2 Naming

RFC-0005 §8 named the official themes "Reefin Classic" and "Reefin Glass". Every **active,
user-facing** occurrence is now "Tesserafin Classic" and "Tesserafin Glass": the manifests, the
registry, both theme pickers, and the comments that describe current behaviour.

`scripts/verify-no-new-reefin.mjs` previously carried these two strings on its **exemption** list as
deferred branding. They have moved to its **denylist**, so the correction cannot silently regress.
That is a strengthening of that gate: nothing it matched before is unmatched now.

Genuinely historical references are preserved and marked as such — `reefin#39` in
`src/ui/tokens/profiles.ts` is a real issue link under the project's former name, and RFC-0001
through RFC-0005 are accepted history and are not rewritten. This RFC supersedes RFC-0005 §7/§8 in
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

**Accepted**: three page-composition capabilities and the source layer are published as vocabulary
before the Web renderer implements them. Callers must handle `fallbacks`.

**Rejected**: a parallel v2 theme system beside the existing one. Two systems would mean two
generators, two validators and two definitions of "valid theme", and the second would drift.

**Rejected**: constraining themes to tokens permanently. That is the position this RFC exists to
supersede.

**Deferred**: the third official theme (#142 §B2), package signing, marketplace, and the advanced
source layer's compiler boundary. Each has its own follow-up under the Theme Platform epic.
