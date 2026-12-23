# OneAmp WebAssembly module: provenance

`oneamp_wasm.wasm` is vendored from OneAmp. It is built outside Tesserafin's CI, and web CI
contains no Rust build (decision in `docs/tesserafin/oneamp-web-host-contract.md` §12).
`tests/oneamp/provenance.test.ts` checks that the file's sha256 matches the value recorded
below.

That check proves the vendored file is **intact**. It does not prove that the file was built
from the source named here. That rests on the build inputs recorded below, and on a reviewer
rebuilding the module whenever the pin changes (contract §10).

## Source

| Item | Value |
|---|---|
| Repository | <https://github.com/all3f0r1/oneamp> |
| Commit | `49614b80df42f286f86e0313b55eafa9ed292774` (`main`, 2026-12-23, tag `v2.0.0`; all3f0r1/oneamp#7) |
| Crate | `oneamp-wasm` 2.0.0, with `oneamp-core` 2.0.0 (`default-features = false`) |
| `Cargo.lock` at that commit | sha256 `4bd4109ea2dee5b67abcbe829c01ddf69f8696615caf1c9032e616c3aac14921` |

The contract was audited at `c2eb12157d` (v1.4.1), and the module before this one was built
from the same Rust source. Compared with it, measured through the C ABI:

- **Same interface:** the 23 exports of contract §1.1, no imports, no change in
  `oneamp-wasm/src`. The latency is the same (87 frames at 44.1 kHz, 95 at 48 kHz), the
  transparent chain is still an exact delay, and a block costs no more CPU time.
- **The equalizer plays what its sliders show.** At 44.1 and 48 kHz, the response at the
  bands' frequencies was up to 6.3 dB away from the sliders (all ten at +6 dB). It is now
  within 0.01 dB.
- **Switching the equalizer on or off no longer clicks.** With a 60 Hz tone, the energy
  above 2 kHz around the switch was -42 dB. It is now -93 dB.
- **ReplayGain:** preventing clipping is now the default in `DspParams`. The worklet always
  sends `preventClipping` itself, so nothing changes here.

## Build

```sh
git -C oneamp checkout 49614b80df42f286f86e0313b55eafa9ed292774
cd oneamp
cargo clean --release --target wasm32-unknown-unknown
SYSROOT="$(rustc --print sysroot)"
RUSTFLAGS="--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}/registry/src=/cargo/registry/src \
--remap-path-prefix=${SYSROOT}/lib/rustlib/src/rust=/rustc/58cf8f9c35b355199727627d07ae34a4e2846d67 \
--remap-path-prefix=$PWD=/oneamp" \
  cargo build -p oneamp-wasm --target wasm32-unknown-unknown --release --locked
sha256sum target/wasm32-unknown-unknown/release/oneamp_wasm.wasm
```

The path remapping is required. Without it, panic locations embed the builder's absolute
paths (`/home/<user>/.cargo/registry/...`, the rustup `rust-src` path), which the Linux
packages refuse (`ci/package/verify-artifacts.sh`, unenumerated embedded build path) and
which would publish the builder's home directory. With it, the module carries only
`/cargo/registry/src/...` and `/rustc/<commit>/library/...`, and the hash does not depend on
where the checkout or `CARGO_HOME` lives (verified from two different checkout paths).

Toolchain (`rustc -vV`), Linux x86_64 host:

```
rustc 1.99.1 (58cf8f9c3 2026-10-13)
binary: rustc
commit-hash: 58cf8f9c35b355199727627d07ae34a4e2846d67
commit-date: 2026-10-13
host: x86_64-unknown-linux-gnu
release: 1.99.1
LLVM version: 23.1.1
```

`cargo 1.99.1 (5f94df478 2026-08-27)`. The `wasm32` output is not assumed to be
byte-reproducible across rustc versions: to reproduce this hash, use this toolchain.

## Artifact

| Item | Value |
|---|---|
| File | `oneamp_wasm.wasm` |
| Size | 172,624 bytes (73,331 bytes `gzip -9`) |
| sha256 | `e86dbcfdfe16612ff5f8f7f661de5909699165ce670e0cee4aa54485d1533e1b` |
| Imports | none (`WebAssembly.Module.imports(m).length === 0`) |

## Licences

OneAmp is `MIT OR Apache-2.0`. Tesserafin Web is `GPL-2.0-or-later` and takes the **MIT**
option for OneAmp and for every crate linked into the module. The notices are in
`LICENSES/`.

| Crate | Version | Licence (option taken) | Authors | Notice |
|---|---|---|---|---|
| oneamp-wasm, oneamp-core | 2.0.0 | MIT OR Apache-2.0 (MIT) | all3f0r1 | `LICENSES/OneAmp-MIT.txt` |
| anyhow | 1.0.104 | MIT OR Apache-2.0 (MIT) | David Tolnay | `LICENSES/anyhow-MIT.txt` |
| itoa | 1.0.18 | MIT OR Apache-2.0 (MIT) | David Tolnay | `LICENSES/itoa-MIT.txt` |
| memchr | 2.8.3 | Unlicense OR MIT (MIT) | Andrew Gallant, bluss | `LICENSES/memchr-MIT.txt` |
| serde, serde_core | 1.0.230 | MIT OR Apache-2.0 (MIT) | Erick Tryzelaar, David Tolnay | `LICENSES/serde-MIT.txt`, `LICENSES/serde_core-MIT.txt` |
| serde_json | 1.0.157 | MIT OR Apache-2.0 (MIT) | Erick Tryzelaar, David Tolnay | `LICENSES/serde_json-MIT.txt` |
| zmij | 1.0.23 | MIT | David Tolnay | `LICENSES/zmij-MIT.txt` |

Build-time only, not linked into the module, so no notice is shipped: `serde_derive`
1.0.230, `proc-macro2` 1.0.107, `quote` 1.0.47, `syn` 3.0.6, all `MIT OR Apache-2.0`, and
`unicode-ident` 1.0.26, `(MIT OR Apache-2.0) AND Unicode-3.0`.

The list comes from `cargo tree -p oneamp-wasm --target wasm32-unknown-unknown -e normal,build`
and `cargo metadata --locked` at the commit above.

## Glue

`oneampWorklet.js` is Tesserafin-owned. It is derived from OneAmp's
`oneamp-wasm/www/oneamp-worklet.js` at the same commit (MIT) and implements the contract's
§4.4 protocol. OneAmp's main-thread helper `www/oneamp.js` is not used.

## Changing the pin

1. Rebuild with the commands above at the new commit, with the toolchain recorded here or a
   new one recorded in its place.
2. Replace the file, update every value in this record, and re-check the crate list and the
   notices.
3. Run `npx vitest --watch=false tests/oneamp`: the provenance test and the worklet tests
   against the real module.
