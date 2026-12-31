# Design documents

What was decided about Tesserafin, and why. New documents are in English. The first ones are in French and stay
as they were written, because they record history; this page says in English what still holds in them.

## Decisions in force

| Document | What it decides |
| --- | --- |
| [RFC-0006](RFC-0006-native-client-foundation.md) | What the native applications share with this one: the contract, the words, the design tokens. The order of the platforms. |
| [RFC-0007](RFC-0007-theme-platform-v2.md) | What a theme may change, and how it is packaged. |
| [RFC-0008](RFC-0008-paid-client-distribution-and-entitlements.md) | How the native applications are sold. The server and this client stay free. |
| [RFC-0009](RFC-0009-play-on-device-session-contract.md) | "Play on": sending a film to another device. Proposed. |
| [RFC-0010](RFC-0010-assisted-jellyfin-import.md) | Importing what everybody watched from Jellyfin, with a plan first and a way back. |
| [RFC-0011](RFC-0011-extension-platform-v2.md) | Extensions: one TypeScript file, in a process of its own. Draft. |
| [RFC-0012](RFC-0012-passkeys.md) | Signing in with a passkey. |
| [Playback credentials](playback-credential-contract.md) and [how the client carries them](playback-credential-transport-design.md) | No address holds the key of a session. |
| [OneAmp in the browser](oneamp-web-host-contract.md) | How the audio engine plugs into the player. |
| [Text slots of a theme](design-theme-text-slots.md) | Which texts a theme may place. |
| [What the client downloads](web-delivery-budget.md) | The limits on its size, and how they are checked. |

## What still holds in the French documents

**[RFC-0001, vision](RFC-0001-vision-and-feasibility.md).**
- Tesserafin leaves the path of Jellyfin on purpose. It does so when that removes an inherited weight, makes the
  product simpler, or allows something important.
- A feature belongs to the core when it needs a stable model in the server, touches security, or is part of
  everybody's day. The rest is for extensions.
- The native applications have their own repositories.

**[RFC-0002, browsers and tools](RFC-0002-browser-support-and-toolchain.md).**
- The client supports the last two versions of the main browsers, and Firefox ESR. The exact list is
  `browserslist` in [`package.json`](../../package.json).
- Biome formats and checks the code.

**[RFC-0003, the break](RFC-0003-product-rupture.md).**
- The rule of the project: **the contracts and the architecture that were inherited may break, the data of the
  people may not.**
- No rewrite in Rust, no microservices.
- Its import had no way back. RFC-0010 replaced it, and has one.

**[RFC-0004, televisions](RFC-0004-platform-scope-and-legacy-tv-removal.md).**
- This client has no code for the system of one brand of television.
- It keeps what serves every large screen: the remote, the keyboard, the gamepad, a focus that can be seen, and
  layouts to read from the sofa.

**[RFC-0005, design system](RFC-0005-design-system-themes-and-catalog.md).**
- The platforms share a language, not one interface.
- The components, the theme, the layout and the extensions are four separate things. A theme needs no JavaScript.
- RFC-0007 replaced its theme contract and its package format.

**Designs that are built**, useful to know why something is the way it is:
[the generated SDK](design-tesserafin-api-layer.md), [the shell and its addresses](design-tesserafin-shell-and-routing.md)
and [the pages of a library](design-library-navigation.md). The page of the
[playback diagnostics](design-web-playback-diagnostics.md) was built, then removed.

The other files of this folder are notes of one moment: an audit, a measurement, a trial.
