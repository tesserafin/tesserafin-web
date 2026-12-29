# RFC-0011 — Extension platform v2

- **Status**: Draft 2026-12-21. The maintainer's decisions so far are recorded in §11.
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

This RFC defines the target: **third-party extensions run out of process**, speak a **versioned
protocol** against a **narrow host API**, declare everything they need in a **closed manifest**, ship
no code into Web, and are distributed as **signed, revocable packages**. The current plugin system
is deleted first.

It is a contract and a sequence. It does not authorise the marketplace, payments or any specific
extension.

## 2. What exists today, and why it is not a starting point

Facts on `tesserafin` master `7c87c49ff4`:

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
isolation; the manifest; the UI boundary; packaging, signing, repositories and revocation;
diagnostics; the removal of v1; the delivery sequence.

**Out of scope**, explicitly: marketplace storefront, payments and entitlements (RFC-0008 owns
paid distribution), extension review policy, any specific third-party extension, themes (RFC-0007
keeps a separate pipeline, as #142 C3 requires).

## 4. Trust tiers

#146 already rejects a binary core-versus-plugin split. This RFC binds each tier to a runtime:

| Tier | Runs | Contract | Examples |
| --- | --- | --- | --- |
| Core | in the server process | internal, free to break | security, library semantics, playback, sessions |
| Official module | in the server process, built and versioned with the server | internal, no public ABI | TMDb, MusicBrainz and the other bundled providers; a future DLNA pack |
| Third-party extension | **its own process**, supervised | **public, versioned** | *arr connectors, smart-home bridges, niche providers |

An official module is ordinary C# in the server solution, registered directly. Nothing loads a DLL
at run time. Only the third tier uses the extension platform.

## 5. The contract

### 5.1 Capabilities, not the service container

An extension declares the **capabilities** it implements. Each capability is a small, typed
interface with its **own version**, so one can evolve without breaking the others.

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

Candidates for later: `livetv.tuner`, `notification.sink`, `search.provider`.

Resolvers, media source providers, comparers and anything that decides library structure or
playback stay in core or official modules. An extension supplies data; the host decides.

### 5.2 The host API

An extension calls back through a **host API** that exposes DTOs, never `BaseItem`, EF entities or
internal services. Every call is checked against a **scope** granted in the manifest:
`items:read`, `items:metadata:write`, `library:invalidate`, `events:<family>`, `storage:kv`, … .

Each extension authenticates with its **own credential**, issued by the host at start. It never
holds a user's session token. User-scoped data (watch state, for example) is visible only through
a scope that names it and the administrator approved.

### 5.3 Versioning

The `.proto` files are the source of truth. The host API has a major version (`hostApi`); each
capability has its own major and minor. A manifest declares ranges. The host refuses to activate an
extension whose ranges it cannot satisfy and says which one failed. Minor versions only add.

## 6. Runtime

### 6.1 One process per extension

The host starts each enabled extension as a child process and supervises it:

- start, readiness and health checks;
- per-call deadlines and a circuit breaker per capability;
- restart with exponential backoff, then **disabled** with the reason recorded;
- CPU and memory limits where the platform offers them (cgroups on Linux, Job Objects on Windows).

A crash, hang or leak in an extension degrades **that capability**. It never takes the server down
and never blocks a library scan or a playback request beyond the capability's deadline.

### 6.2 Transport

gRPC over a Unix domain socket (Linux, macOS) or a named pipe (Windows), created by the host with
permissions that only the extension's process can use. SDKs are generated from the `.proto` files:
C# first, then TypeScript, Python and Go. Extensions can be written in any language that can speak
gRPC.

### 6.3 Network and filesystem

The manifest lists outbound domains. The host offers an egress HTTP proxy that enforces the list.
Where an OS sandbox is available, the proxy is the extension's only network path. Where it is not,
the list is declarative and shown to the administrator as such.

The filesystem default is **none**: an extension gets its own data directory and nothing else.
Media paths are never opened directly; content reaches an extension only through host API calls.

### 6.4 WebAssembly, later and narrow

WebAssembly components (Wasmtime, WIT) would give a real cross-platform sandbox for capabilities
that are pure functions (parsing, naming rules). Component-model support in the .NET embedding is
not verified. It is a possible second runtime behind the same capability contract, after a spike.
It is not the platform's only runtime.

## 7. The manifest

A closed declarative vocabulary, in the spirit of RFC-0007: an unknown key, capability or scope is a
validation error, never ignored.

```json
{
  "contractVersion": 1,
  "id": "org.example.sonarr-connector",
  "version": "1.2.0",
  "hostApi": ">=1.0 <2",
  "capabilities": [
    { "name": "library.pathInvalidation", "version": ">=1.0 <2" },
    { "name": "events.subscriber", "version": ">=1.0 <2", "events": ["library.itemRemoved"] }
  ],
  "permissions": {
    "scopes": ["library:invalidate", "events:library"],
    "network": ["sonarr.local:8989"],
    "filesystem": []
  },
  "configSchema": "config.schema.json",
  "platforms": {
    "linux-x64": "bin/linux-x64/connector",
    "linux-arm64": "bin/linux-arm64/connector",
    "win-x64": "bin/win-x64/connector.exe"
  }
}
```

The normative JSON Schema is written in delivery slice 2 (§10) and lives next to the `.proto`
files.

## 8. What an extension may never do

- run inside the server process;
- ship HTML, CSS or JavaScript into Web, or any code that runs on a client;
- read the database, the server's configuration or another extension's data;
- hold or receive a user's session token or password;
- change authorisation, playback decisions or library structure;
- reach a network destination or a path it did not declare.

### 8.1 UI

Web renders an extension's settings **from its `configSchema`**. Secrets marked in the schema are
stored encrypted by the host and are never sent back to the browser. An extension adds to the UI
only through **data** the host already knows how to present: external links, badges, declarative
sections of the kind RFC-0007 recipes describe. A sandboxed iframe on a separate origin is a later
decision, not part of this contract.

The bundled providers lose their `IHasWebPages` pages. Their settings move to the modern dashboard,
as typed server configuration (official modules are not extensions, so they need no schema).

## 9. Distribution

- **Package**: a manifest plus per-platform binaries, signed. The container format (a `.tfx`
  archive or an OCI artefact) is an open question (§12).
- **Signing and provenance**: Sigstore signatures and SLSA provenance, built on the provenance work
  Tesserafin already does for its own artefacts. The host verifies before install and before
  every start.
- **Repositories**: channels `trusted` and `experimental`, kept separate from the theme pipeline.
  There is no default third-party repository; the Jellyfin repository is removed.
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
1. **Minimal host.** Process supervision, the host API `.proto`, one capability
   (`library.pathInvalidation` or `events.subscriber`), the generated C# SDK and a sample extension.
2. **First real extension.** An *arr connector (#142 C4) built on slice 1, proving the contract
   end to end. The manifest's normative schema lands here.
3. **Metadata out of process.** `metadata.provider` and `image.provider`; signing, a repository and
   the generated settings UI.

### 10.1 Evidence each slice owes

- **Slice 0**: build and `ci/run.sh` green; provider tests green; the OpenAPI compatibility gate
  passes through deprecation; a started server still fetches TMDb metadata on a real scan.
- **Slice 1**: an integration test kills the extension mid-call and shows the server healthy, the
  capability degraded and the restart observed; an extension calling outside its scopes is refused,
  and that check is shown to fail when the scope check is removed.
- **Slices 2–3**: an unsigned or revoked package is refused; a widening update waits for consent.

## 11. Maintainer decisions (2026-12-21)

1. **Isolation**: third-party extensions run as separate processes over gRPC. WebAssembly is a
   later, narrow option, not the only runtime.
2. **v1**: removed before v2 exists (slice 0).
3. **This lot**: the RFC only; no code.

## 12. Open questions

- OS sandbox per platform: Linux (Landlock, seccomp), Windows (AppContainer), macOS, and what
  "sandboxed" means inside the official Docker image.
- Package container: `.tfx` archive or OCI artefact in a registry.
- Host API transport: gRPC on both sides, or local HTTP for callbacks.
- Per-extension storage: a host-provided key-value store, a private directory, or both.
- Which event families exist in `events.subscriber` v1, and which need a user-data scope.
