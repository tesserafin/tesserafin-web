# RFC-0011 — Extension platform v2

- **Status**: Draft 2026-12-21, amended 2026-12-29: an extension is one TypeScript file, run by Jint in
  a process of its own. The maintainer's decisions are recorded in §11.
- **Date**: 2026-12-21
- **Author**: Tesserafin Project
- **Repository**: `tesserafin-web` (this contract and the generated settings UI). The extension
  host lives in `tesserafin`.
- **Issues**: [`tesserafin#142`](https://github.com/tesserafin/tesserafin/issues/142) §C1–C3
  (Plugin SDK v2, core-versus-plugin doctrine, marketplace) and
  [`tesserafin#146`](https://github.com/tesserafin/tesserafin/issues/146) §1.2–1.3 (official
  modules, plugins and connectors).
- **Supersedes**: the in-process plugin system inherited from Jellyfin (§2). It is removed, not
  migrated.
- **Number**: the published corpus is RFC-0001 – RFC-0010; this takes `0011`.

---

## 1. What this document is

#142 C1 asks for a Tesserafin-native plugin architecture with stable extension contracts,
capability and permission declarations, version compatibility, isolation, lifecycle, signed
packages, clear UI integration points and failure containment. None of this exists today.

This RFC defines the target: a third-party extension is **one TypeScript file**, run **out of
process** by an engine that Tesserafin supplies. It speaks to a **narrow, versioned host API**,
declares everything it needs in a **closed vocabulary**, ships no code into Web, and is distributed
**signed and revocable**. The plugin system inherited from Jellyfin is deleted first.

It is a contract and a sequence. It does not authorise payments.

## 2. What existed, and why it was not a starting point

Slice 0 (§10) has removed it since. Facts on `tesserafin` master `7c87c49ff4`:

- `Tesserafin.Server.Core/Plugins/PluginManager.cs` and `PluginLoadContext.cs` load plugin DLLs
  **into the server process**, with full trust. `IPluginServiceRegistrator`
  (`Tesserafin.Controller/Plugins/`) hands a plugin the whole `IServiceCollection`.
- The "extension points" are about twenty internal interfaces discovered with `GetExports<T>` /
  `GetExportTypes<T>` in `ApplicationHost` (`IMetadataProvider`, `IImageProvider`, `IItemResolver`,
  `IMediaSourceProvider`, `IScheduledTask`, `ILibraryPostScanTask`, `ISearchProvider`,
  `ILyricProvider`, …). They are implementation types that change with every refactor, not a
  contract.
- `Tesserafin.Server.Core/Updates/InstallationManager.cs` checks an MD5 published by the same
  repository it downloads from. That is transport integrity, not authenticity: nothing is signed.
- `IHasWebPages` (`Tesserafin.Model/Plugins/`), served by `DashboardController`, lets a plugin put
  HTML and JavaScript into Web, on the same origin as the session token.
- The default repository is `repo.jellyfin.org`
  (`Tesserafin.Server/Migrations/Routines/20250420170000_UpdateDefaultPluginRepository.cs`). Jellyfin
  plugins are built against Jellyfin assemblies and cannot bind to Tesserafin's, so this repository
  offers nothing that works.
- The providers in actual use — TMDb, MusicBrainz, AudioDb, OMDb, TVmaze, ListenBrainz, Studio
  Images — are **compiled into** `Tesserafin.Providers/Plugins/`. Most use `BasePlugin` and
  `IHasWebPages` only to get a configuration page.

There is no third-party Tesserafin plugin to preserve, and the project keeps no legacy
compatibility. v2 replaces v1; it does not evolve it.

## 3. Scope

**In scope**: trust tiers; the extension contract and its versioning; the runtime and its
isolation; the declaration; the UI boundary; packaging, signing, repositories and revocation;
diagnostics; the removal of v1; the delivery sequence.

**Out of scope**, explicitly: payments and entitlements (RFC-0008 owns the sale of the applications;
extensions are free, §11), themes (RFC-0007 keeps a separate pipeline, as #142 C3 requires).

## 4. Trust tiers

#146 already rejects a binary core-versus-plugin split. This RFC binds each tier to a runtime:

| Tier | Runs | Contract | Examples |
| --- | --- | --- | --- |
| Core | in the server process | internal, free to break | security, library semantics, playback, sessions |
| Official module | in the server process, built and versioned with the server | internal, no public ABI | TMDb, MusicBrainz and the other bundled providers; a future DLNA pack |
| Extension | **its own process**, supplied and supervised by the server | **public, versioned** | Sonarr and Radarr connector, subtitles, posters, notifications |
| Connected application | outside Tesserafin, in any language | the public HTTP API, with its own API key | Sonarr and Radarr telling of an import, Home Assistant |

An official module is ordinary C# in the server solution, registered directly. Nothing loads a DLL
at run time. Only the third tier uses the extension platform.

A program that needs its own process, its own language or the disk is a connected application, not an
extension. The two can serve the same product: Sonarr already tells Tesserafin of its imports through
the API, and an extension can show its calendar.

## 5. The contract

### 5.1 Capabilities, not the service container

An extension declares the **capabilities** it implements. Each capability is a small, typed
interface.

First vocabulary (closed; adding a capability is an RFC amendment):

| Capability | Direction | Purpose |
| --- | --- | --- |
| `events.subscriber` | host → extension | receive library, playback and user events the extension is allowed to see |
| `library.pathInvalidation` | extension → host | "this path changed, rescan it" (the *arr case, #142 C4) |
| `metadata.provider` | host → extension | search and fetch metadata as DTOs; the host merges and owns the result |
| `image.provider` | host → extension | candidate images for an item |
| `externalId` | host → extension | external id kinds and their URLs |
| `lyrics.provider`, `subtitles.provider` | host → extension | find and fetch text tracks |
| `task.scheduled` | host → extension | a named job the host schedules and reports |
| `calendar` | host → extension | what is expected between two dates (the *arr case) |
| `webhook` | host → extension | a message received by the server at the address of this extension |

Candidates for later: `livetv.tuner`, `notification.sink`, `search.provider`.

Resolvers, media source providers, comparers and anything that decides library structure or
playback stay in core or official modules. An extension supplies data; the host decides.

### 5.2 The host API

An extension calls back through a **host API** that exposes DTOs, never `BaseItem`, EF entities or
internal services. Every call is checked against a **scope** granted in the declaration (§7):
`items:read`, `items:metadata:write`, `library:invalidate`, `events:<family>`, `storage:kv`, … .

The process has one way out, its line to the server (§6.2), and the server knows which extension is at
the other end: there is no credential to give it, and none to steal. It never holds a user's session
token. User-scoped data (watch state, for example) is visible only through a scope that names it and
that the administrator approved.

A secret setting, such as an API key, is never given to the extension either. It reads a mark in its
place, and the server puts the value in when it sends the request, for the declared sites only.

### 5.3 Versioning

The types of the package `@tesserafin/extension` are the source of truth: one `.d.ts` file holds the
host API and every capability. They have **one major version**, which the extension names. Minor
versions only add. The host refuses to activate an extension written for another major version and says
so; the server starts all the same.

## 6. Runtime

### 6.1 One process per extension

The host starts each enabled extension in a child process and supervises it. The program is the same for
all of them and comes with the server: it contains [Jint](https://github.com/sebastienros/jint), a
JavaScript engine written in .NET, and the file of the extension is its only input.

- **In the process**, the engine stops a call that takes too much memory, time or recursion. The
  extension gets an error and still answers the next call.
- **Outside**, the supervisor ends a process that misses its deadline or passes its memory limit. It
  starts it again with exponential backoff, then **disables** it with the reason recorded. The operating
  system limits it too where it can (cgroups on Linux, Job Objects on Windows).

Jint's own documentation says that it
[is not a security boundary](https://github.com/sebastienros/jint/blob/main/docs/guide/untrusted-code.md).
Hence the separate process, and the open question of what surrounds it (§12).

A crash, hang or leak in an extension degrades **that capability**. It never takes the server down
and never blocks a library scan or a playback request beyond the capability's deadline.

### 6.2 Transport

One JSON message per line on the standard streams of the process. The server asks, the extension
answers, and while it works it can put its own questions to the server. No socket is opened and no port
is used, so nothing else on the machine can speak to an extension.

The extension sees none of this: it calls typed functions.

### 6.3 Network and filesystem

The engine has no network and no files. `host.fetch` is the only way out, and **the server makes the
request**: the list of sites is applied, not only declared. A redirect is a new request, checked like
the first one.

A site is a name (`api.example.org`) or the address the administrator gives in a setting
(`setting:sonarr`), because nobody can know the address of a Sonarr in advance.

An extension reports a path; it never opens one. A path outside the libraries is refused.

### 6.4 Why this engine

The same Sonarr and Radarr connector was written once and run by three engines, and written again as a
compiled program, against a simulated Sonarr (2026-12-29, Linux x64, three runs that agree):

| | Jint | QuickJS in WebAssembly | Deno | Compiled program, gRPC |
| --- | --- | --- | --- | --- |
| Ready after | 0.31 s | 0.23 s | 0.06 s | 0.02 s |
| Memory when ready | 27 MB | 33 MB | 63 MB | 9 MB |
| Added to the server | 9 MB | 27 MB | 124 MB | 8 MB for each extension and platform |
| A mistake in the code | file and line of the TypeScript | line of the generated code | file and line | no line |
| An endless loop, or memory without end | an error, and it still answers | has to start again | has to start again | has to start again |
| A site that is not declared | refused | refused, and has to start again | refused | **reached** |
| `/etc/passwd` | no access | no access | refused | **read** |

The compiled program ran without an operating system sandbox, which it would need. Jint starts the
slowest, once per extension. It is the smallest addition, it adds no second runtime to keep up to date,
and it is the only one that survives every fault of the trial.

The contract does not name the engine. If Jint proves too slow or too weak, another one can run the same
files.

## 7. The declaration

There is no manifest beside the code: the file declares itself. The vocabulary is closed, in the spirit
of RFC-0007: an unknown key, capability or scope is a validation error, never ignored. The server reads
the declaration in a process that can ask nothing, before anything is granted.

```ts
import { defineExtension } from '@tesserafin/extension';

export default defineExtension({
    api: 1,
    id: 'org.example.sonarr',
    name: 'Sonarr',
    version: '1.2.0',
    settings: {
        sonarr: { type: 'address', label: 'Address of Sonarr' },
        key: { type: 'secret', label: 'API key of Sonarr' }
    },
    sites: ['setting:sonarr'],
    scopes: ['library:invalidate'],
    provides: {
        async calendar({ from, to }, host) {
            const answer = await host.fetch(
                `${host.settings.sonarr}/api/v3/calendar?start=${from}&end=${to}&includeSeries=true`,
                { headers: { 'X-Api-Key': host.settings.key } }
            );
            if (!answer.ok) throw new Error(`Sonarr answered ${answer.status}`);
            const episodes = await answer.json();
            return episodes.map((e) => ({ title: e.series.title, date: e.airDateUtc, has: e.hasFile }));
        },
        async webhook(message, host) {
            if (message.series) await host.library.report(message.series.path);
        }
    }
});
```

The same file runs on every platform of the server. The normative types are written in delivery slice 1
(§10).

## 8. What an extension may never do

- run inside the server process;
- ship HTML, CSS or JavaScript into Web, or any code that runs on a client;
- read the database, the server's configuration or another extension's data;
- hold or receive a user's session token or password;
- change authorisation, playback decisions or library structure;
- reach a network destination or a path it did not declare.

### 8.1 UI

Web renders an extension's settings **from its `settings`**. Secrets are stored encrypted by the host
and are never sent back to the browser. An extension adds to the UI
only through **data** the host already knows how to present: external links, badges, declarative
sections of the kind RFC-0007 recipes describe. A sandboxed iframe on a separate origin is a later
decision, not part of this contract.

The bundled providers lose their `IHasWebPages` pages. Their settings move to the modern dashboard,
as typed server configuration (official modules are not extensions, so they need no schema).

## 9. Distribution

- **Package**: the TypeScript file, its licence, and the JavaScript that the registry makes from it by
  blanking the types, so that a line of an error is a line of the source. No binary.
- **Registry**: one Git repository, with one pull request for each version of an extension. The source is
  open. Every version is checked by machine: permissions added, dependencies, licence, size, tests. A
  person reads only what asks for a sensitive permission. Listing is free, and nothing is sold there.
- **Compatibility**: before each release of the server, every extension of the registry is tested against
  it and its author is told. An extension that no longer fits is disabled with an explanation.
- **Signing and provenance**: Sigstore signatures and SLSA provenance, built on the provenance work
  Tesserafin already does for its own artefacts. The host verifies before install and before
  every start.
- **Other sources**: a file given by the administrator, marked as unchecked. The Jellyfin repository is
  removed.
- **Revocation**: the host fetches a signed revocation list at start and periodically. A revoked
  package is stopped and disabled, and the administrator is told why.
- **Consent**: permissions are shown at install and again whenever an update widens them. A
  widening update is not activated until approved.

## 10. Delivery slices

Each slice lands on its own.

0. **Remove v1.** *Done on 2026-12-29, except that the Web keeps
   `src/components/pluginManager.js`: it now loads only the players that come with the app.*
   Delete run-time loading (`PluginManager`, `PluginLoadContext`,
   `IPluginServiceRegistrator`), installation (`InstallationManager`, `PluginsController`,
   `RepositoryInfo`, the Jellyfin repository migrations) and `IHasWebPages` with its
   `DashboardController` route. Bundled providers become official modules registered directly;
   their settings move to the modern dashboard. Routes are removed through the OpenAPI deprecation
   path. Web drops `src/components/pluginManager.js` and the plugin pages of the dashboard.
1. **Minimal host.** The runner with Jint, process supervision, `host.fetch` with its sites and secrets,
   the normative types, and two capabilities: `library.pathInvalidation` and `webhook`.
2. **First real extension.** The Sonarr and Radarr connector (#142 C4) built on slice 1, with `calendar`
   and the settings UI, proving the contract end to end.
3. **Tools for authors.** `new`, `dev`, `test`, `check` and `publish`, each with `--json`, a simulated
   server with a sample library, one page of documentation per capability, and the registry. An extension
   is ready to publish when `check` passes. Writing one is easy enough for a coding agent, so the
   machine checks have to be there at the same time as the tools.
4. **Metadata out of process.** `subtitles.provider`, `metadata.provider` and `image.provider`.

### 10.1 Evidence each slice owes

- **Slice 0**: build and `ci/run.sh` green; provider tests green; the OpenAPI compatibility gate
  passes through deprecation; a started server still fetches TMDb metadata on a real scan.
- **Slice 1**: an integration test kills the extension mid-call and shows the server healthy, the
  capability degraded and the restart observed. An endless loop and memory without end are stopped. A
  site, a path or a scope that is not declared is refused, and each check is shown to fail when it is
  removed. The memory and the start are measured on a small ARM server.
- **Slices 2–4**: a changed or revoked package is refused; a widening update waits for consent.

## 11. Maintainer decisions

2026-12-21:

1. **Isolation**: third-party extensions run as separate processes. *The gRPC transport decided that day is
   replaced by the decision of 2026-12-29.*
2. **v1**: removed before v2 exists (slice 0).

2026-12-29:

3. **Form**: one TypeScript file per extension, instead of a compiled gRPC program per platform.
4. **Engine**: Jint, in a separate process, after the trial of §6.4.
5. **First extension**: Sonarr and Radarr.
6. **Registry**: free, in a Git repository. There is no paid marketplace.
7. **Out of the official scope**: downloaders for YouTube and similar sites.

## 12. Open questions

- OS sandbox per platform: Linux (Landlock, seccomp), Windows (AppContainer), macOS, and what
  "sandboxed" means inside the official Docker image.
- Until that sandbox exists, the process runs as the user of the server: through a flaw in Jint, an
  extension would reach every file the server can. What has to be in place before the registry accepts strangers?
- Cost on a small ARM server: not measured yet.
- Per-extension storage: how much, and what happens to it when the extension is removed.
- Dependencies: whether a file may bring in a library, and how the registry checks it.
- Which event families exist in `events.subscriber` v1, and which need a user-data scope.
