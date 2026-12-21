# RFC-0012 — Passkeys (WebAuthn) for sign-in

- **Status**: Accepted 2026-12-21, with the maintainer's decisions recorded in §10.
- **Date**: 2026-12-21
- **Author**: Tesserafin Project
- **Repository**: `tesserafin-web` (contract, settings and sign-in screen). The ceremonies, storage and
  policy live in `tesserafin`.
- **Issue**: [`tesserafin-web#374`](https://github.com/tesserafin/tesserafin-web/issues/374), slice 3.
  Slices 1–2 (the modern sign-in page, Quick Connect by QR code) are
  [web#376](https://github.com/tesserafin/tesserafin-web/pull/376),
  [server#613](https://github.com/tesserafin/tesserafin/pull/613) and
  [web#377](https://github.com/tesserafin/tesserafin-web/pull/377).
- **Related**: [`tesserafin#241`](https://github.com/tesserafin/tesserafin/issues/241) (secure remote
  access and managed HTTPS), which decides how most servers get the HTTPS name passkeys need.
- **Number**: RFC-0011 is the open extension-platform draft (web#375); this takes `0012`.

---

## 1. What this document is

On 2026-12-21 the maintainer asked for a sign-in screen with the features people now expect, and chose
two: **QR sign-in** (slices 1–2) and **passkeys**. A passkey lets a person sign in with a fingerprint,
face or device PIN, or a security key, instead of typing a password. It cannot be phished: the browser
only gives it to the site it was made for.

This RFC fixes what a passkey is in Tesserafin, where it is stored, which endpoints exist, which policy
applies and what the clients show. It also states plainly **where passkeys cannot work** on a
self-hosted server (§2), because that limit shapes everything else.

Scope of this RFC: web clients, passkeys **in addition to** the password. Native apps and passkey-only
accounts are explicitly later (§9).

## 2. The constraint that decides the design

WebAuthn has two hard rules, enforced by every browser:

1. **Secure context.** The API exists only over HTTPS, or on `localhost`. On
   `http://192.168.1.20:8096` — how many households reach their server — `navigator.credentials`
   rejects every passkey call.
2. **The relying-party id (RP ID) is a domain name.** A passkey is bound to a registrable domain such as
   `media.example.org`. **IP addresses are not allowed.** A passkey made on `media.example.org` is offered
   on `media.example.org` and its subdomains, and nowhere else: not on the LAN IP of the same server, and
   not on a second domain name.

Consequences:

- Passkeys work for a server reached **by a domain name over HTTPS**: behind a reverse proxy with a
  certificate, with Tesserafin's own HTTPS (`EnableHttps`, `CertificatePath`), or later through #241.
- A household that uses the LAN IP keeps the password and Quick Connect. Quick Connect by QR (slice 2)
  is the "no typing" path that works everywhere, including the TV.
- The server needs **one configured RP ID**. It cannot guess it from the request: a LAN request and a
  remote request reach the same server under different names, and a passkey made under one is invisible
  under the other.
- Clients must hide the passkey UI when it cannot work, and **say why**, never show a button that fails.

## 3. What a passkey is in Tesserafin

- A **second way to prove who you are**, next to the password. The account and its password stay. A
  person may register several passkeys (phone, laptop, security key) and name them.
- **Discoverable** ("resident") credentials, so sign-in needs no username: the browser lists the
  passkeys it holds for this server. Signing in with a passkey therefore reveals nothing about which
  accounts exist.
- **User verification required** (`userVerification: "required"`): the passkey replaces a password, so
  presence alone ("tap the key") is not enough.
- **Attestation `none`.** Tesserafin does not restrict authenticator makers and does not collect
  attestation statements (privacy; nothing to maintain).
- A passkey only signs the person in. It grants nothing a password sign-in would not: the same user
  policy, the same session rules, the same audit.

## 4. Server design

### 4.1 Library

**Fido2** (`passwordless-lib/fido2-net-lib`) **4.3.3**, the stable v4 line. It covers both ceremonies
(`RequestNewCredential` / `MakeNewCredentialAsync`, `GetAssertionOptions` / `MakeAssertionAsync`) with
no dependency on ASP.NET Core Identity. Configuration: `Fido2Configuration { RPID, RPName, Origins }`.

Rejected: the passkey support of ASP.NET Core 10 Identity. It is built on `UserManager<TUser>`,
`SignInManager<TUser>` and an Identity user store, and Tesserafin has its own user manager and session
model. Using it would mean adopting ASP.NET Identity for one feature.

Writing WebAuthn verification by hand is rejected: COSE key parsing, signature formats and the counter
rules are exactly what a maintained library is for.

### 4.2 Configuration

A new section in the server configuration (`ServerConfiguration`):

| Setting | Default | Meaning |
| --- | --- | --- |
| `PasskeysEnabled` | `false` | Master switch. Off: every passkey endpoint answers 404 and clients show nothing. |
| `PasskeyRelyingPartyId` | empty | The domain passkeys are bound to, e.g. `media.example.org`. Required to enable passkeys. An IP address is refused at save time. |
| `PasskeyAllowedOrigins` | derived | `https://<RP ID>` (any port, configurable) plus explicit extra origins under the same domain. `http://localhost:<port>` is accepted for development and tests only. |

The dashboard explains the §2 constraint next to the setting and checks it: it shows which origin the
admin is using right now and whether a passkey made there would work.

### 4.3 Storage

A new table `PasskeyCredentials` (EF Core, SQLite migration):

| Column | Type | Notes |
| --- | --- | --- |
| `Id` | GUID | Primary key, the id the API exposes. |
| `UserId` | GUID | FK → `Users`, **cascade delete**. |
| `CredentialId` | bytes | Unique index. Never logged in full. |
| `PublicKey` | bytes | COSE key, as returned by the library. |
| `SignCount` | uint | Last counter seen (§4.5). |
| `UserHandle` | bytes | 32 random bytes, **one per person**, not the user's GUID (WebAuthn says the handle must not identify the person outside the RP). Stored on each of the person's passkeys and reused when they add another; a person whose passkeys were all deleted gets a new one. Kept off `Users` so the cached, versioned user entity is untouched. |
| `Transports` | string | As reported (`internal`, `hybrid`, `usb`…), for UI hints only. |
| `AaGuid` | GUID | Authenticator model, display only ("iCloud Keychain", "Google Password Manager" from a small bundled name map). |
| `BackupEligible`, `BackedUp` | bool | Synced passkey or device-bound. |
| `Name` | string ≤ 64 | Chosen by the person; defaults to the model name or the device. |
| `CreatedAt`, `LastUsedAt` | UTC | `LastUsedAt` is updated on each sign-in. |
| `LastUsedDeviceName` | string | From the signing-in session's authorization header. |

The full-system backup enumerates every `DbSet` of `TesserafinDbContext` by reflection, so the table is
backed up and restored with no backup change. Restoring a backup restores passkeys; they keep working
only if the RP ID is unchanged.

### 4.4 Ceremony state

The server keeps each ceremony's challenge **in memory**, keyed by an opaque `CeremonyId`, the way Quick
Connect keeps its requests: single use, **5-minute lifetime**, bounded count per user and per client
address. No cookie: Tesserafin's API clients authenticate with tokens, and a cookie would make the web
client a special case. A server restart drops ceremonies in flight, which only means "try again".

### 4.5 Endpoints

Signed-in management (the current user):

| Method and path | Result |
| --- | --- |
| `POST /Users/Me/Passkeys/RegistrationOptions` | `{ CeremonyId, Options }` (creation options JSON; `excludeCredentials` lists the user's passkeys) |
| `POST /Users/Me/Passkeys` | body `{ CeremonyId, Credential, Name? }` → `PasskeyDto`. Verifies the attestation, origin and challenge. |
| `GET /Users/Me/Passkeys` | `PasskeyDto[]`: id, name, model, synced or not, created, last used, last device. Never the key or the credential id. |
| `PATCH /Users/Me/Passkeys/{id}` | rename |
| `DELETE /Users/Me/Passkeys/{id}` | delete |

Administration (`RequiresElevation`):

| Method and path | Result |
| --- | --- |
| `GET /Users/{userId}/Passkeys` | same `PasskeyDto[]` |
| `DELETE /Users/{userId}/Passkeys/{id}` | revoke one |
| `DELETE /Users/{userId}/Passkeys` | revoke all |

An administrator cannot register a passkey for someone else: registration happens on the person's own
device by definition.

Sign-in (anonymous):

| Method and path | Result |
| --- | --- |
| `POST /Users/AuthenticateWithPasskey/Options` | `{ CeremonyId, Options }`; empty `allowCredentials` (discoverable), `userVerification: required` |
| `POST /Users/AuthenticateWithPasskey` | body `{ CeremonyId, Credential }` → `AuthenticationResult`, exactly like `AuthenticateByName` |

Sign-in rules:

- The user is found **by credential id**, then checked against the returned user handle.
- **The same policy as a password sign-in**, through one shared path in `SessionManager`: disabled
  account, access schedule, remote-access restriction, `MaxActiveSessions`, device rules and the
  activity log entry ("signed in with passkey *Name*").
- **Counter**: if both the stored and the received counter are non-zero and the received one is not
  larger, the sign-in is refused and logged as a possible cloned authenticator. Synced passkeys always
  report 0 and skip this check, as the specification allows.
- **Failures**: an unknown credential gets the same answer as a bad signature (401, no detail). A failed
  assertion for a known credential counts toward the user's `InvalidLoginAttemptCount` and
  `LoginAttemptsBeforeLockout` like a wrong password (decision D5).
- **Rate limiting**: the server has none today, `AuthenticateByName` included. The two anonymous
  passkey endpoints get a fixed-window limit per client address (ASP.NET Core rate limiting
  middleware, decision D8), and the in-memory ceremony store is capped (§4.4). Extending the same
  limit to `AuthenticateByName` is a separate fix, tracked by its own issue.
- **Logs** never contain the credential id, the user handle, the challenge or the assertion; at most the
  passkey's id and name.

### 4.6 What a passkey does not change

Changing or resetting the password leaves passkeys alone. "Sign out everywhere" ends sessions, not
passkeys. Deleting the user deletes their passkeys (cascade). Disabling `PasskeysEnabled` keeps the rows,
so turning it back on restores them, and the dashboard can still delete them.

## 5. Web design

### 5.1 When the UI appears

Every passkey control is shown only if **all** of these hold, checked on each page load:

1. the server reports `PasskeysEnabled` (public system info gains `PasskeysEnabled` and
   `PasskeyRelyingPartyId`);
2. `window.isSecureContext` and `window.PublicKeyCredential` exist;
3. the page's hostname is the RP ID or one of its subdomains.

If 1 holds and 2 or 3 does not, settings show one sentence instead of the controls. Examples: "Passkeys
work on https://media.example.org. You are on http://192.168.1.20:8096." The sign-in page shows nothing.

### 5.2 Settings → Passkeys

A list (name, model, "synced" badge, created, last used and device), with **Add a passkey**, **Rename**
and **Delete** (with confirmation). Adding calls `RegistrationOptions`, then
`navigator.credentials.create()`, then `POST /Users/Me/Passkeys`. Conversion uses the browser's
`PublicKeyCredential.parseCreationOptionsFromJSON()` and `toJSON()` where they exist. A small base64url
fallback keeps older browsers working, and adds no dependency.

### 5.3 Sign-in page

- A **Sign in with a passkey** button above the manual form.
- **Autofill** (conditional mediation) where the browser supports it: the user field becomes
  `autocomplete="username webauthn"`, and the browser offers saved passkeys in the same dropdown as
  saved passwords.
- Cancelling the browser prompt is silent. A refused sign-in shows the same message under the field as a
  wrong password.
- The temporary-password dialog (#606) does not appear after a passkey sign-in (decision D4).

### 5.4 Dashboard → Users → *user*

A "Passkeys" section with the list and **Revoke** / **Revoke all**, for a lost phone.

## 6. Clients other than the web

The TV and the Android phone keep the password, Quick Connect and QR sign-in. Android passkeys
(Credential Manager) need a Digital Asset Links file (`/.well-known/assetlinks.json`) on the RP ID domain
and the app's signing certificate. That waits for the native-app distribution work (§9). The API above
is client-neutral, so nothing in it changes then.

## 7. Security notes

- **Phishing**: the browser binds the assertion to the origin; the server checks it against
  `PasskeyAllowedOrigins`. A look-alike domain gets nothing.
- **Replay**: challenges are random, single use and expire after 5 minutes.
- **Account enumeration**: discoverable sign-in takes no username; unknown and wrong credentials get the
  same answer.
- **Lost device**: the person deletes the passkey from another session; an administrator can revoke all
  of them; the password still works.
- **Server compromise**: the table holds public keys only, which cannot be used to sign in elsewhere.

## 8. Evidence and tests

- **Server unit tests**: registration and assertion against recorded WebAuthn fixtures (packed and none
  attestation, ES256 and RS256), wrong origin, wrong RP ID, reused or expired challenge, counter
  regression, a user handle that does not match, a disabled user, lockout counting, the rate limit.
- **Server integration tests**: the full HTTP round trip with a software authenticator in the test, the
  same policy refusals as `AuthenticateByName`, cascade on user deletion, backup/restore of the table.
- **Web unit tests**: §5.1 gating, JSON conversion fallback, settings list states.
- **Real browser**: Playwright with Chromium's virtual authenticator (CDP
  `WebAuthn.addVirtualAuthenticator`, internal transport, resident keys, user verification). It runs
  against `ci/serve-e2e.sh` on `http://localhost:<port>`, which is a secure context with RP ID
  `localhost`. Journey: register in settings → sign out → sign in with the passkey (button and autofill)
  → rename → delete → sign-in refused. An admin revokes another user's passkey → that user's next
  sign-in is refused.
- **Manual**: one real phone and one laptop against an HTTPS test domain, recorded in the PR.

## 9. Explicitly later

Passkey-only accounts (password disabled) and "require a passkey" policies. Passkeys as a second factor
after the password. Native Android/Android TV passkeys and Digital Asset Links. Several RP IDs for one
server. Admin-side AAGUID allow or deny lists. Importing passkeys from Jellyfin (it has none).

## 10. Maintainer decisions (2026-12-21)

The maintainer accepted D1–D8 as proposed below. GO for P1, then P2–P5 in order.

| # | Subject | Decision |
| --- | --- | --- |
| D1 | Library | **Fido2 4.3.3** (§4.1). The alternative, ASP.NET Core 10 Identity passkeys, means adopting ASP.NET Identity. |
| D2 | Where the RP ID comes from | **An explicit admin setting** (§4.2), refused if it is an IP. Not derived from the request or from `PublishedServerUriBySubnet`, which can list several names. |
| D3 | Default and scope | **Off by default**, one server-wide switch; when on, every user may register passkeys. No per-user policy in this RFC. |
| D4 | Temporary password (#606) | **A passkey sign-in does not ask for the password change.** The temporary password stays pending until the next password sign-in. Alternative: refuse passkey sign-in while a temporary password is pending. |
| D5 | Lockout | **A failed assertion for a known passkey counts** toward `LoginAttemptsBeforeLockout`, like a wrong password. |
| D6 | Admin visibility | **Admins see names, model, dates and last device, and can revoke.** They never see keys or credential ids, and cannot register for someone else. |
| D7 | Delivery | Slices below, each one a server PR and a web PR with an SDK pin, in this order. |
| D8 | Rate limiting | **Per-address limit on the anonymous passkey endpoints** in P2, using the framework middleware. Password sign-in gets the same limit in a separate issue, not in this RFC. |

### Delivery slices

| # | Slice | Repos | Proves |
| --- | --- | --- | --- |
| P0 | This RFC | web | §10 decisions |
| P1 | Configuration, storage, migration, registration and management endpoints; public info flags | server | §8 server tests (registration side), migration, backup round trip |
| P2 | Passkey sign-in through the shared `SessionManager` path, lockout, rate limit (D8) | server | §8 server tests (assertion side) |
| P3 | Settings → Passkeys, §5.1 gating | web (+ SDK pin) | Virtual-authenticator registration journey |
| P4 | Sign-in button and autofill | web | Virtual-authenticator sign-in journey, refusals |
| P5 | Dashboard: RP ID setting with its live check; per-user list and revoke | server + web | Admin revoke journey; manual phone and laptop run |
