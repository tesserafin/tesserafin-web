# RFC-0010 — Assisted Jellyfin import (P0)

- **Status**: Proposed.
- **Date**: 2026-12-18
- **Author**: Tesserafin Project
- **Repository**: `tesserafin-web` (contract and wizard). The importer itself lives in `tesserafin`.
- **Issue**: [`tesserafin#144`](https://github.com/tesserafin/tesserafin/issues/144) (adoption
  tracker), phase 1 / P0 "assisted Jellyfin migration".
- **Supersedes**: the operator CLI path in `tesserafin/tools/adoption` and
  `tesserafin/docs/adoption/*.md` (#326, #331, #403). Its safety rules carry over; its code does
  not.
- **Number**: the published corpus is RFC-0001 – RFC-0009; this takes `0010`.

---

## 1. What this document is

Today a Jellyfin household moves to Tesserafin with three Python tools and five manual steps. The
operator creates every account by hand, writes a JSON path mapping, reviews a digest and keeps a
private journal. Only Jellyfin **10.10.7** → Tesserafin **0.3.0** is accepted. The target must stay
quiet, because the tools write through the public API, which has no compare-and-swap.

This RFC moves the import **into the server**, behind an **administrator wizard in Web**. The
maintainer chose this scope on 2026-12-18:

1. **Surface**: a server-side importer plus an admin wizard. The CLI is not widened.
2. **Source versions**: Jellyfin **10.11.x** and **12.x**. 10.10.x is not supported: Jellyfin 12.0
   upgrades 10.10.7 directly, so a 10.10 household upgrades Jellyfin first.
3. **Accounts**: missing accounts are created with their Jellyfin name. The administrator sets
   each initial password during review. Passwords and permissions never move.

## 2. What moves, what does not

| Data | Moves | Notes |
| --- | --- | --- |
| Watched, play count, favourite, resume position | **Yes** | Same four fields as #331 |
| Last played date | **Yes (proposed, decision 1)** | It orders *Continue Watching*. The CLI could not write it through the API. The server can. |
| Accounts | **Created when missing** | Name only. Initial password set by the admin. Default new-user policy. |
| Passwords, permissions, parental ratings, library access | No | Security boundary: the admin decides on the Tesserafin side |
| Media files, library definitions, metadata, images | No | Both servers must already see the same files, and Tesserafin must have finished its scan |
| Likes, ratings, playlists, collections | No | Later; recorded in #142 |

## 3. Flow

```
Connect → Capture → Map → Review → Apply → Check → (Rollback)
```

### 3.1 Connect

The administrator enters the Jellyfin URL and a Jellyfin **API key** (Dashboard → API keys). The
key:

- is sent from the browser to Tesserafin once, then held **in server memory only** for the
  lifetime of the import session (bounded, default 1 h). It is never persisted, never returned
  by the API, never logged and never part of a plan;
- is sent to Jellyfin in the `Authorization: MediaBrowser Token="…"` header. Jellyfin 12.0 disables
  legacy auth (`X-Emby-Token`, `api_key` query) by default.

The outbound client is a dedicated named `HttpClient`: `http`/`https` only, no redirects,
30 s per request, response bodies capped, and no proxying of anything to the browser. The endpoint
is admin-only (`RequiresElevation`). Pointing it at an arbitrary host is therefore an admin-only
capability, the same trust level as configuring a tuner or a metadata provider URL.

The version gate checks `ProductName == "Jellyfin Server"` and `Version` is `10.11.*` or `12.*`.
Anything else is refused with a message naming the supported versions.

### 3.2 Capture

This is the same bounded, GET-only capture as #326, run by the server: `/System/Info/Public`, `/Users`,
`/Library/VirtualFolders`, then per user `/Items?recursive=true&fields=Path,ProviderIds&enableUserData=true`,
paginated. Identity is re-checked at the end; a library that changes during capture is refused
with "retry while Jellyfin is idle".

Limits replace the CLI's 128-operation cap: at most 64 users, at most 250 000 items per user,
at most 2 000 pages. The capture is stored as an import-session row, not as a file.

### 3.3 Map

**Paths.** The server **suggests** prefix pairs. For each Jellyfin library location it looks for the
local library location whose files share the longest relative suffix, using sampled leaf paths.
The admin accepts, edits or removes each pair. Nothing is applied unless a pair was confirmed.

**Accounts.** For each Jellyfin user, the wizard offers *map to an existing Tesserafin account*
(pre-selected when the names match case-insensitively; a suggestion only, as in #326, where
matching names never count until confirmed), *create a new account* or *skip*. Two Jellyfin
users can never map to one Tesserafin account.

### 3.4 Review

The server builds the plan from the capture, the mapping and the **current** target state. The
wizard shows:

- per account: items to import, by field;
- the statuses that are **reported and never written**, carried over from #331 unchanged:
  `ambiguous-source-path`, `target-state-conflict`, `nonempty-target-not-supported`,
  `item-unmatched`, `provider-review`, `resume-runtime-conflict`;
- accounts to create, each with a required initial-password field.

The plan is immutable once built and has a SHA-256 digest. **Apply** sends that digest back. If the
plan was rebuilt in between, the server refuses it. This is the #331 review-digest rule, kept.

### 3.5 Apply

Apply runs **in process**. This removes the CLI's main weakness:

- writes go through `IUserDataManager` with `UserDataSaveReason.Import`, in batches, each batch in
  one database transaction;
- in the same transaction, each row is **compared with the plan's "before" value**. If a user played
  something since review, that row becomes `target-state-conflict` and is not written. **The target no
  longer has to be quiet.**
- accounts are created first, through `IUserManager.CreateUserAsync`, with the admin's password.
  Account creation happens in the same import session but is not rolled back (§3.7);
- a journal (import session, account, item, before, after) is stored in the database. Re-running
  apply on the same session changes nothing. A server restart mid-import resumes from the
  journal.

Progress is exposed as a polled status (`queued / running / done / failed`, counts). There is no
WebSocket dependency.

### 3.6 Check

The final wizard step lists, per imported account, three items with a resume position and a link to
each. This is the human version of the #403 player-resume proof.

### 3.7 Rollback

Rollback is available for an import session until any of its rows is changed by playback. It is
**conditional**, as in #331: a field is restored to its journalled "before" value only if it still
holds the imported value. Rows changed since then are reported and kept. Rollback does not delete
created accounts. The wizard lists them so the admin can delete them by hand, because deleting an
account that has since been used is not something an import should do silently.

## 4. Server placement

- New project `src/Tesserafin.Adoption` (capture client, version adapters, path suggestion, plan
  builder, applier, journal), registered by the server host. It has no dependency on `Api`.
- Version differences between 10.11.x and 12.x sit behind one `IJellyfinSourceAdapter`. Observed
  so far: auth header only (12.0 removed legacy auth). Any further difference found by the
  rehearsal goes there.
- Persistence: two EF entities, `AdoptionSession` (capture, mapping, plan, digest, state) and
  `AdoptionJournalEntry`, plus one migration. Sessions are deleted after 30 days.
- API: `AdoptionController` under `/Adoption/Jellyfin/Sessions`, admin-only, in the OpenAPI
  contract. This means a contract-compatibility bump and an SDK regeneration, then a web re-pin.
  It is an **addition**, so there is no deprecation step.

## 5. Web placement

The wizard is a dashboard page **Administration → Import from Jellyfin**, in the main shell, on the
generated SDK and TanStack Query. It has no legacy controller. Each step is one route segment, so
reload and back keep the session (the session id is in the URL; the token is not).

## 6. Evidence

Every slice is proven by an artifact-based run, as #144 requires:

- **Rehearsal**: the #403 harness is ported to drive the **server API** instead of the CLI. It runs
  against the official `jellyfin/jellyfin` images **10.11.11** and **12.4**, pinned by digest, with
  the same fixtures: two accounts, an ambiguous duplicate, a conflicting position, a pre-filled
  favourite, and burnt-in timecodes.
- **New assertions**: a missing account is created and can sign in with the admin's password;
  a position written by playback *during* apply becomes a conflict and is kept; a restart mid-apply
  resumes without duplicating anything; rollback after one playback keeps that row.
- **Player**: the wizard path is driven end to end in Playwright. Imported positions start within
  ±5 s, as in #403.
- **CI**: one workflow, on draft-gated PRs that touch `Tesserafin.Adoption` or the wizard, with a
  two-version matrix. It adds no required check on master.

## 7. Delivery slices

| # | Slice | Repos | Proves |
| --- | --- | --- | --- |
| S1 | This RFC | web | Decisions in §9 |
| S2 | Connect + capture + path/account suggestion + plan, **read-only** API | server | Plans on 10.11.11 and 12.4 equal the CLI's plan on the same fixtures |
| S3 | Wizard Connect → Map → Review, read-only | web (+ server SDK pin) | Review shows the S2 plan |
| S4 | Apply, journal, restart, conditional rollback, account creation | server + web | §6 assertions |
| S5 | Player-resume rehearsal on the wizard; delete `tools/adoption`, `docs/adoption/*`, `adoption-state-apply.yml`; rewrite the operator guide | server + web | #403 parity on both versions |

S5 deletes the CLI. There are no users of the CLI to keep, per the no-legacy rule.

## 8. Explicitly later

Permissions, parental ratings and per-library access. Playlists and collections, which Jellyfin
12.0 made relational. Likes and ratings. Other sources: Plex, Emby, Kodi. Importing from a Jellyfin
database file instead of the API. A non-admin "import my own history" flow.

## 9. Decisions requested from the maintainer

1. Move **LastPlayedDate** as a fifth field (§2).
2. Created accounts: the admin sets the initial password (as chosen), with **no** forced change at
   first sign-in in this slice. Tesserafin has no forced-change flow today. Adding one is a separate
   change.
3. Created accounts get the **default new-user policy**, which includes access to all libraries, and
   the wizard says so before apply. The alternative is no library access until the admin grants it.
4. Delete the CLI tools and their workflow in S5 (§7).
5. Rehearse on **10.11.11 and 12.4** only, as the latest of each line. Other patch versions are
   accepted by the gate on the strength of these two.

Record the disposition in #144.
