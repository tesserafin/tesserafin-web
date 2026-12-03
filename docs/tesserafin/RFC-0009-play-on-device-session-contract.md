# RFC-0009 — "Play on": device, capability and remote-session contract (P0)

- **Status**: Proposed. P0 decision pending in [tesserafin#141](https://github.com/tesserafin/tesserafin/issues/141).
- **Date**: 2026-10-24 (revised 2026-10-28, 2026-11-10, 2026-12-03)
- **Author**: Tesserafin Project
- **Repository**: `tesserafin-web`
- **Issue**: [`tesserafin#141`](https://github.com/tesserafin/tesserafin/issues/141), P0
  (contract and first-receiver selection), the preparation slot in
  [`tesserafin#129`](https://github.com/tesserafin/tesserafin/issues/129) during consolidation
- **Depends on**: RFC-0006 (three contract layers, §3.2 semantic rows, §5.4 platform-owned
  responsibilities, §1.3 no WebView) and RFC-0008 §10.3 (no Tesserafin infrastructure in the media
  path). Neither is reopened.
- **Number**: the published corpus is RFC-0001 – RFC-0008; this takes `0009`.

---

## 1. What this document is

This RFC proposes the shared semantics and first receiver for **Play on…**. The M3 phone
vertical (connection, sign-in, browse and local playback) was accepted on 2026-11-10.
Under [#129](https://github.com/tesserafin/tesserafin/issues/129), the remaining M3-E evidence and
Android TV M4 follow acceptance of consolidation step 2 in
[#305](https://github.com/tesserafin/tesserafin/issues/305). P1 uses the accepted local playback
baseline and the M4 receiver.

## 2. Roles

| Role | Meaning | Example |
| --- | --- | --- |
| **Controller** | A signed-in Tesserafin client that issues commands about a session it does not render | the phone app while the TV plays |
| **Receiver** | A client that obtains media from the household server itself and renders it | the first-party Android TV app |
| **Output route** | Where a *local* player's audio/video leaves the device. Owned by the OS | Bluetooth headphones, HDMI, a speaker paired to the phone |

Consequences:

- **Bluetooth is an output route, never a receiver.** A phone playing to Bluetooth headphones is a
  local playback session; the server sees nothing different. Routing uses the platform's media-routing
  and media-session APIs when scoped; there is no server-side Bluetooth service.
- A device may hold more than one role over time (a TV is a receiver; the same TV app may later be a
  controller of another room). Roles are per session, not per device.

## 3. Identity

- A device is identified by its **authenticated session on the household server**: the credential the
  server issued binds one user and one device. That identity is meaningful only within one household
  server; two servers never compare device identities.
- **`DeviceId` alone is not a trusted identity.** It is a value the client declares, which the server
  keys sessions and devices on. A rule in this contract that names "the device" means the device bound
  to an authenticated session, never a bare `DeviceId` presented on its own.
- **Names and network addresses are not identity.** They are display and reachability hints, and
  may change (the M3-A2 rule — "deduplication is by server `Id`" — applied one level down).
- The server issues an opaque **receiver reference** bound to the receiver's authenticated
  session and control registration. Registering a new control connection invalidates the old
  reference. A controller reconnecting to the same receiver can re-read the existing reference
  and current state.
- During playback, the remote session adds the receiver's authoritative `PlaySessionId` to that
  reference. The server validates the pair together, including when another receiver reports the
  same client-chosen playback ID. The controller holds a reference to the receiver's session.

## 4. Capabilities

A receiver declares what it can do. The vocabulary follows the shape M2B already landed for
`PlaybackDelivery`: a closed set **plus `Unknown(raw)`**, and **absent is distinct from unknown**.

| Capability family | Values | Rule |
| --- | --- | --- |
| Media | the receiver's decode and output profile, expressed in the server's playback-decision domain (`ClientCapabilities`, decode vs output) | never the inherited Jellyfin `DeviceProfile` / DLNA model |
| Commands | `Play`, `Pause`, `Resume`, `Seek`, `Stop`, `SetVolume`, `SetAudioTrack`, `SetSubtitleTrack` | a controller shows only declared commands; an undeclared one is `Unsupported`, not hidden silently |
| Queue / handoff | `Unsupported` for P1 | declared explicitly so a controller cannot assume it |

The command names describe semantics. The server currently uses the inherited types below.
P1 transport selection follows the dispatch and admission proofs in §10.

| Contract command | Inherited server transport (`origin/master`) |
| --- | --- |
| `Play` | `PlayRequest` (`Sessions/{id}/Playing`) |
| `Pause` / `Resume` | `PlaystateCommand.Pause` / `PlaystateCommand.Unpause` |
| `Seek` | `PlaystateCommand.Seek` |
| `Stop` | `PlaystateCommand.Stop` |
| `SetVolume` | `GeneralCommandType.SetVolume` |
| `SetAudioTrack` / `SetSubtitleTrack` | `GeneralCommandType.SetAudioStreamIndex` / `GeneralCommandType.SetSubtitleStreamIndex` |

`PlaystateCommand.PlayPause`, `NextTrack`, `PreviousTrack`, `Rewind` and `FastForward` have no P1
contract command. A receiver must not declare them, and a controller must not send them.

A controller renders "this device cannot do that" from the declaration, never from a guess about the
platform.

## 5. Session ownership and control

1. **One authoritative session.** The receiver's server play session is the source of truth for
   position, state and selected streams. Controllers display it; they do not keep a competing copy.
2. **The receiver owns the job** — a target invariant. Remote playback runs under the receiver's own
   authenticated context: the receiver requests its own playback plan, and the job has one coherent
   (user, device) owner whose stop ends it. The controller never transfers its credential (§6).
   The ownership provenance is settled server-side by
   [`tesserafin#301`](https://github.com/tesserafin/tesserafin/issues/301), landed in
   [`tesserafin#377`](https://github.com/tesserafin/tesserafin/pull/377) (`c310916c72`,
   `docs/playback-job-ownership.md`): one owner from one credential; a capability's device is its
   session's; a capability presented beside another user's token or an API key is refused. Play on
   adopts that rule unchanged. A receiver therefore owns its job only by requesting the plan under its
   own credential, never by replaying a controller's capability.
3. **Authorization is checked when a command is dispatched**, on every command, by the server, against
   the controller's authenticated user and the receiver session's user — not only when sessions are
   listed. For P1:
   - control is allowed only between sessions of the **same user**, and only when the receiver
     declares itself controllable;
   - a **cross-user command is refused** explicitly, with a typed error, and has no effect on the
     receiver's session or job. It is never dropped silently;
   - the check uses the rights in force at dispatch, so a command issued after a rights change is
     judged by the new rights.

   Positive cross-user control (delegation agreed by both users) is **not** part of P1. It needs its
   own decision and its own evidence.
4. **Command admission is atomic.** The server compares the receiver reference, the expected
   active play session and the expected revision as part of the same operation that authorizes
   and admits a command. The revision is monotonic for a receiver registration and covers both
   idle and active playback.

   | Command | Expected receiver state |
   | --- | --- |
   | `Play` | Idle, with no active play-session ID. Admission reserves the start so another controller cannot start a second item. |
   | `Pause`, `Resume`, `Seek`, `Stop`, volume and track commands | The named play session is active and the receiver declares the command. |

   A changed reference, session or revision returns a typed stale result. Every admission and each
   state change that affects a command advance the revision, including start, pause, resume, stop,
   seek and track changes. Progress ticks and pings leave it unchanged. The server delivers
   admitted commands in order for that receiver. Before forwarding a queued command, it rechecks
   authorization and that the registration and playback target still match. If a start fails or
   times out, the server releases the reservation and reports the resulting receiver state.
5. **Controllers reconcile with receiver state.** Admission means the server accepted the request.
   The receiver's subsequent state confirms whether playback changed. After a timeout or stale
   response, the controller reads current state before issuing another command. The atomic check
   lets only one of two controllers using the same revision advance it.
6. **Stop and loss.**
   - Stop from any authorised controller ends the receiver's play session *and* its server job.
   - Controller loss (app killed, network gone) does not stop playback; a controller that returns
     re-attaches by session reference and reads current state.
   - Receiver loss ends the session once the server detects it. Detection and cleanup of the session
     and its job are **bounded** (a stated timeout), not instantaneous; until then controllers may see
     the last known state. Once ended, controllers observe it as ended, not as an error loop.
     The bound P1 starts from is the one the server already has, as measured on `origin/master`:
     an HLS transcoding job is killed after **~60 s** without a ping (measured 60.4 s in
     #377). The play session is marked stopped by `SessionManager.CheckForIdlePlayback`: it runs every
     5 min and stops sessions whose last check-in is older than 5 min, so worst case **~10 min**.
     P1 must either accept that bound and show it to the controller, or name a shorter one and prove
     it. It must not leave the bound unstated.
   - An unrelated user's session survives all of the above.

## 6. Credentials and the media path

- **A controller never hands its credential to a receiver.** The receiver authenticates to the
  household server as itself and requests its own playback plan. No bearer token, playback
  capability or household password travels in a command, a receiver URL or a log line.
- Media flows **receiver ↔ household server only**. The controller carries no media, and no
  Tesserafin-operated service is on the path (RFC-0008 §10.3).
- A future external receiver would need a receiver-scoped, short-lived, device-bound playback
  capability and its own authorization review. Web removed the inherited Cast player in
  [Web #323](https://github.com/tesserafin/tesserafin-web/pull/323).

## 7. Discovery and reachability

- **P1 is server-mediated.** A receiver is a signed-in client session that declares itself
  controllable; a controller lists receivers through the household server, filtered by §5.3's rule.
  Listing is a convenience, never the authorization: §5.3 is enforced again at every dispatch.
- No new local-network discovery, multicast, mDNS or Android permission is introduced for P1. The
  only network precondition is the one M3-A3 already handles: the controller and receiver each reach
  the household server.
- Client-side discovery (mDNS for Cast, Bonjour for AirPlay) belongs to the adapter that needs it and
  brings its own permission review.

## 8. Recommended first topology

**Android phone (controller) → first-party Android TV app (receiver) → household server**, local
network, receiver-fetched media, the **same user of the same household server** on both devices,
server-mediated discovery (§7).

Why this one:

- it reuses the committed platform wave (#221: M4 is Android TV) instead of adding a protocol SDK;
- it needs no credential handoff and no pairing protocol beyond signing in on both devices;
- every rule in §§3–7 can be proven end to end with two real devices and a disposable server.

Later receiver and output options:

| Option | Follow-up |
| --- | --- |
| **Google Cast** (first external protocol) | needs a registered receiver application served from an HTTPS origin, a credential model for the receiver (§6), and the Cast SDK as a dependency on both senders. Evaluate after P1 as the first adapter onto this same contract. |
| **Fire TV** | two platforms, assessed separately: **Fire OS** is Android-derived, so the M4 app *may* run there, but store, device matrix and media behaviour need their own evidence; **Vega OS** is not Android and is covered by neither M4 nor any casting adapter. |
| AirPlay, DLNA/UPnP, vendor audio | separate adapters after one accepted path (#141 P2). |
| Bluetooth | not a receiver (§2). |

Record the P1 topology decision in #141. The implementation sequence follows §11.

## 9. Layer placement

- The meanings in §§2–6 are layer-2 semantics (RFC-0006 §3.2, the existing "progress, queues and
  session handoff" and "authentication and session lifecycle" rows). On Android they will live in
  `:semantic-client`, consumed by the app — **in a later, separately authorised slice**, not M3.
  Generated transport types stay behind the semantic boundary.
- Web maps the same semantics onto its own code; Google Cast, AirPlay and any vendor SDK are
  adapters underneath, never the contract.
- No plugin framework is a prerequisite.

## 10. Server prerequisites P1 will need

Recorded so P1 is not scoped against assumptions:

1. **#301 ownership decided and proven** — done by #377 (`c310916c72`): stopping the effective owner
   ends the job, and other users' sessions are preserved. P1 re-proves it only for a receiver-owned
   job started on a controller's request.
2. **Dispatch-time command authorization** (§5.3) proven on a real server: a refused command has no
   effect, including after a rights change. The inherited `Sessions/{id}/Playing|Command|System`
   endpoints are not adopted as the contract until that proof exists.
3. **Stale-command guard** (§5.4) scoped to the authenticated receiver registration and checked
   atomically. Prove that two controllers racing to start from idle or command the same play
   session admit only one request per revision. Prove that a fresh receiver registration rejects
   references from its predecessor, even if a play-session ID or revision value is reused.

## 11. P1 implementation and evidence

After step 2 is accepted in #305, use these work packages under #141 and #221.

1. `tesserafin` owns authenticated receiver registration, authorized dispatch and the revision guard.
2. `tesserafin-mobile` owns the Android TV receiver within M4 and the phone controller through
   `:semantic-client`.

Run the acceptance journey on a physical Android phone, a physical Android TV and a disposable
household server on the same network. Record the app and server revisions, media profile and
observed outcomes.

| Scenario | Evidence required |
| --- | --- |
| Discover → play → pause → seek → resume → stop | One receiver session and consistent state on both clients. Run Direct Play and a fixture that forces transcoding. The controlled stop ends the receiver-owned job and preserves an unrelated session. |
| Denied or stale command | A second user, a controller whose rights changed, a superseded receiver reference and two controllers racing on one revision are covered by §10. Record the refusal and the receiver state after it. |
| Controller loss | Playback continues. On return the controller reads current state and resumes control. |
| Receiver loss | Record job cleanup time and when the controller sees the session end. Compare both against the stated §5.6 bounds. |
| Media and credentials | Trace receiver-to-server delivery and verify that receiver URLs, command payloads and logs contain no controller credential. |

## 12. Explicitly later

Cast, AirPlay, handoff/takeover, queues on receivers, DLNA/UPnP, vendor connectors, multiroom,
Fire OS / Vega OS clients, Web as receiver, positive cross-user control (§5.3).

## 13. Decisions requested from the maintainer

1. Accept the controller / receiver / output-route split, one authoritative play session, no
   credential transfer from controller to receiver, and the direct receiver ↔ household-server media
   path (§§2, 5.1, 6). Adapters stay below the semantic boundary; no plugin framework is required.
2. Accept "the receiver owns the job" (§5.2), with ownership provenance taken unchanged from the
   #301 rule landed in #377.
3. Select the §8 topology for P1, or name another.
4. Restrict P1 to same-user control with an explicit, effect-free refusal of cross-user commands
   (§5.3); defer positive cross-user control to a later decision.
5. Keep the P1 server prerequisites of §10: §10.1 is met by #377, §10.2 and §10.3 remain open.

Record the disposition of these decisions in #141. Record P1 completion separately against the
evidence in §11.
