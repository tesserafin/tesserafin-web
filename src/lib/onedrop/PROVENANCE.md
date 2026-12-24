# OneDrop WebAssembly module: provenance

`onedrop_wasm_bg.wasm` and its generated glue are vendored from OneDrop, a MilkDrop engine in
Rust. They are built outside Tesserafin's CI. `tests/visualizer/provenance.test.ts` checks the
hashes below: that proves the files are **intact**, not that they match the source named here.
A reviewer establishes that by rebuilding whenever the pin changes.

## Source

| Item | Value |
|---|---|
| Repository | <https://github.com/all3f0r1/onedrop> |
| Commit | `d62c324e44c4cc7d3cbb7657a532f8ebab4253a2` |
| Crate | `onedrop-wasm` 0.54.0 |
| `Cargo.lock` used | sha256 `79c88bffc4c6f31c915599b485b20fac46cef07e1940341dfb813854d24682b2` |

OneDrop does not commit its `Cargo.lock`. The crate versions listed below are the ones linked;
resolving others gives another hash.

## Build

```sh
cargo install wasm-bindgen-cli --version 0.2.130 --locked
OPT_LEVEL=s ./scripts/build_wasm.sh
```

`rustc 1.92.0 (ded5c06cf 2025-12-08)`, Linux x86_64 host. The script remaps the builder's
paths, so the module carries none of them.

## Artifacts

| File | Bytes | sha256 |
|---|---|---|
| `onedrop_wasm_bg.wasm` | 3771802 | `d10249ba86a50076f7d3f7c83977f174d506de28d96086c4221dbf34585c445c` |
| `onedrop_wasm.js` | 59188 | `1fce98d11ae1712a48cf533841d9d4b4f9a1ef70b8666968001c5b862e1fecbc` |

The module is 1,417,904 bytes with `gzip -9`. It is fetched only when a user opens
the visualizer.

## Licences

OneDrop is MIT. Tesserafin Web is `GPL-2.0-or-later`. MIT is taken wherever a crate offers it.
Four linked crates are Apache-2.0 only, which is compatible with version 3 of the GPL but not
with version 2. Texts are in `THIRD_PARTY_NOTICES.txt`.

| Crate | Version | Licence | Taken |
|---|---|---|---|
| ab_glyph | 0.2.33 | Apache-2.0 | Apache-2.0 |
| ab_glyph_rasterizer | 0.1.10 | Apache-2.0 | Apache-2.0 |
| adler2 | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | MIT |
| aho-corasick | 1.1.5 | Unlicense OR MIT | MIT |
| arrayvec | 0.7.9 | MIT OR Apache-2.0 | MIT |
| bit-set | 0.9.1 | Apache-2.0 OR MIT | MIT |
| bit-vec | 0.9.1 | Apache-2.0 OR MIT | MIT |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | MIT |
| bytemuck | 1.25.2 | Zlib OR Apache-2.0 OR MIT | MIT |
| byteorder-lite | 0.1.0 | Unlicense OR MIT | MIT |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | MIT |
| codespan-reporting | 0.13.1 | Apache-2.0 | Apache-2.0 |
| console_error_panic_hook | 0.1.7 | Apache-2.0 OR MIT | MIT |
| crc32fast | 1.5.6 | MIT OR Apache-2.0 | MIT |
| crossbeam-deque | 0.8.8 | MIT OR Apache-2.0 | MIT |
| crossbeam-epoch | 0.9.21 | MIT OR Apache-2.0 | MIT |
| crossbeam-utils | 0.8.23 | MIT OR Apache-2.0 | MIT |
| either | 1.19.0 | MIT OR Apache-2.0 | MIT |
| epaint_default_fonts | 0.34.3 | (MIT OR Apache-2.0) AND OFL-1.1 AND Ubuntu-font-1.0 | MIT AND OFL-1.1 AND Ubuntu-font-1.0 |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | MIT |
| evalexpr | 11.3.1 | MIT | MIT |
| fdeflate | 0.3.7 | MIT OR Apache-2.0 | MIT |
| flate2 | 1.1.11 | MIT OR Apache-2.0 | MIT |
| foldhash | 0.2.0 | Zlib | Zlib |
| futures-core | 0.3.34 | MIT OR Apache-2.0 | MIT |
| futures-task | 0.3.34 | MIT OR Apache-2.0 | MIT |
| futures-util | 0.3.34 | MIT OR Apache-2.0 | MIT |
| glam | 0.32.1 | MIT OR Apache-2.0 | MIT |
| half | 2.7.1 | MIT OR Apache-2.0 | MIT |
| hashbrown | 0.16.1 | MIT OR Apache-2.0 | MIT |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 | MIT |
| hexf-parse | 0.2.1 | CC0-1.0 | CC0-1.0 |
| image | 0.25.10 | MIT OR Apache-2.0 | MIT |
| indexmap | 2.15.0 | Apache-2.0 OR MIT | MIT |
| js-sys | 0.3.107 | MIT OR Apache-2.0 | MIT |
| libm | 0.2.16 | MIT | MIT |
| lock_api | 0.4.14 | MIT OR Apache-2.0 | MIT |
| log | 0.4.35 | MIT OR Apache-2.0 | MIT |
| memchr | 2.8.4 | Unlicense OR MIT | MIT |
| miniz_oxide | 0.8.9 | MIT OR Zlib OR Apache-2.0 | MIT |
| miniz_oxide | 0.9.1 | MIT OR Zlib OR Apache-2.0 | MIT |
| moxcms | 0.8.2 | BSD-3-Clause OR Apache-2.0 | BSD-3-Clause OR Apache-2.0 |
| naga | 29.0.4 | MIT OR Apache-2.0 | MIT |
| num-traits | 0.2.19 | MIT OR Apache-2.0 | MIT |
| once_cell | 1.21.4 | MIT OR Apache-2.0 | MIT |
| owned_ttf_parser | 0.25.3 | Apache-2.0 | Apache-2.0 |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 | MIT |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 | MIT |
| pin-project-lite | 0.2.19 | Apache-2.0 OR MIT | MIT |
| png | 0.18.1 | MIT OR Apache-2.0 | MIT |
| pollster | 0.4.0 | Apache-2.0 OR MIT | MIT |
| profiling | 1.0.18 | MIT OR Apache-2.0 | MIT |
| pxfm | 0.2.2 | BSD-3-Clause OR Apache-2.0 | BSD-3-Clause OR Apache-2.0 |
| raw-window-handle | 0.6.2 | MIT OR Apache-2.0 OR Zlib | MIT |
| rayon | 1.12.0 | MIT OR Apache-2.0 | MIT |
| rayon-core | 1.13.0 | MIT OR Apache-2.0 | MIT |
| regex | 1.13.2 | MIT OR Apache-2.0 | MIT |
| regex-automata | 0.4.19 | MIT OR Apache-2.0 | MIT |
| regex-syntax | 0.8.12 | MIT OR Apache-2.0 | MIT |
| rustc-hash | 1.1.0 | Apache-2.0 OR MIT | MIT |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 | MIT |
| serde | 1.0.230 | MIT OR Apache-2.0 | MIT |
| serde_core | 1.0.230 | MIT OR Apache-2.0 | MIT |
| serde_spanned | 0.6.9 | MIT OR Apache-2.0 | MIT |
| simd-adler32 | 0.3.10 | MIT | MIT |
| slab | 0.4.12 | MIT | MIT |
| smallvec | 1.16.6 | MIT OR Apache-2.0 | MIT |
| static_assertions | 1.1.0 | MIT OR Apache-2.0 | MIT |
| thiserror | 2.0.21 | MIT OR Apache-2.0 | MIT |
| toml | 0.8.23 | MIT OR Apache-2.0 | MIT |
| toml_datetime | 0.6.11 | MIT OR Apache-2.0 | MIT |
| toml_edit | 0.22.27 | MIT OR Apache-2.0 | MIT |
| toml_write | 0.1.2 | MIT OR Apache-2.0 | MIT |
| ttf-parser | 0.25.1 | MIT OR Apache-2.0 | MIT |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | MIT |
| unicode-width | 0.2.3 | MIT OR Apache-2.0 | MIT |
| wasm-bindgen | 0.2.130 | MIT OR Apache-2.0 | MIT |
| wasm-bindgen-futures | 0.4.80 | MIT OR Apache-2.0 | MIT |
| wasm-bindgen-shared | 0.2.130 | MIT OR Apache-2.0 | MIT |
| web-sys | 0.3.107 | MIT OR Apache-2.0 | MIT |
| web-time | 1.1.0 | MIT OR Apache-2.0 | MIT |
| wgpu | 29.0.4 | MIT OR Apache-2.0 | MIT |
| wgpu-types | 29.0.4 | MIT OR Apache-2.0 | MIT |
| winnow | 0.7.15 | MIT | MIT |
| zerocopy | 0.8.66 | BSD-2-Clause OR Apache-2.0 OR MIT | MIT |
| zune-core | 0.5.4 | MIT OR Apache-2.0 OR Zlib | MIT |
| zune-jpeg | 0.5.15 | MIT OR Apache-2.0 OR Zlib | MIT |
