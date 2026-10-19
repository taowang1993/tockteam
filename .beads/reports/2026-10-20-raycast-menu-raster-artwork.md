# Native Menu Raster Artwork

The existing native-menu image path now carries JPEG, GIF and WebP alongside PNG. Source commit: `390a49bf`. This is a finite source checkpoint for `tockteam-qwzg.8.7.10.3.6`. The full 37-group implementation, native image acceptance and release gates remain incomplete.

## Result and Boundaries

- The shared command image pool still resolves sources privately. Native descriptors carry only closed MIME data URIs, appearance/fallback settings, tint/mask/template settings and an orientation value from 1 through 8. Saved button state retains the original resolved source so cold restoration can apply the same processing.
- Metadata stripping applies at the decoder handoff. The existing private saved-state contract retains the original admitted inline bytes, including any source metadata; it does not persist the original resource URL/path. This checkpoint does not promise metadata removal from private application storage.
- TypeScript and the original in-process public-AppKit bridge independently inspect complete bounded containers before decoding. Each source is at most 64 KiB with a canvas at most 256 by 256. Each menu projection retains its existing 256 KiB URI-text and 1 Mi declared-pixel budgets. GIF graphic blocks and WebP animation frames conservatively multiply canvas work, with at most 128 blocks/frames. These are admission bounds, not a measured decoding latency guarantee.
- JPEG coding segments/scans and the Adobe color transform are retained; other APP/comment metadata is removed. Only the inline EXIF IFD0 orientation is read. Pointer graphs/thumbnails are not followed. Orientation metadata is removed from decoder bytes and carried through four closed appearance fields, then applied with a public affine transform.
- GIF palettes, graphic controls, bounded text grids and image descriptors are retained. WebP retains all admitted animation frames, their positions, duration and blend/disposal controls. Optional root/frame metadata is removed, with WebP metadata flags corrected. The native presentation selects frame zero and adds no animation timer.
- The existing bitmap compositor, optional fallback, named symbols, menu actions, tracking rules and retirement custody remain in place. Native ABI 5 changes the loader and module together.
- Only the bitmap class's direct format list is consulted. No installed filter-service expansion, new helper/framework/runtime, private API, global hook or image query was added. Apple's [direct image type API](https://developer.apple.com/documentation/appkit/nsimage/imageunfilteredtypes?changes=la&language=objc) distinguishes direct types from filter-expanded types. The [WebP type identifier](https://developer.apple.com/documentation/uniformtypeidentifiers/uttypewebp?changes=_2_9) alone does not establish decoder availability; unsupported/failed optional artwork uses the existing fallback.

This checkpoint ran no actual AppKit image decode/draw, Finder query, GUI, clipboard/Keychain/account/OS-input operation, third-party command, product build/stage, installed update or push. The private universal module compile/load test refused construction before an existing Desktop application. It created no application or menu.

## Verification

Final parent command:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-raster-final-20261020-b --test --test-concurrency=1 --test-timeout=90000 tests/user-raycast-menu-raster.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-raster-runtime.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-image-contract.test.ts tests/user-raycast-menu-image-runtime.test.ts tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-build.test.ts
```

**84/84 passed**, no failures, cancellations or skips; exit 0. This includes ABI 5 arm64/x86_64 universal compilation in a private root and plain-Node constructor refusal. The prior `20261019-a` selection passed 83/83 before the additional exact-signature regression; counts overlap.

Fresh global typecheck, exit 0:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-raster-types-20261020-final node_modules/typescript/bin/tsc --noEmit
```

The metadata-only C++ test passed independently, comparing **324 raster vectors and 12 orientation-transform cases** with TypeScript for exact admission, dimensions, frame count, orientation and canonical bytes:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-menu-raster-native-20261020-a --test --test-concurrency=1 --test-timeout=120000 --test-reporter=spec tests/user-raycast-menu-raster-native.test.ts
```

That harness uses only standard C++ byte operations. It does not link AppKit or decode pixels. Explicit positive/negative assertions prevent matching rejections from disguising a missing feature. Positive animation fixtures use real compressed image payloads, including frame offsets/local palettes and WebP nested unknown metadata. Synthetic metadata-only cases are not decoding evidence. Transform cases check all eight matrices and asymmetric 3-by-2 corner mapping, plus invalid dimensions/orientations.

The owned first-party command test serves JPEG/GIF/WebP from a private loopback server, verifies one read per shared source across button/row/submenu/nested nodes, MIME/orientation/native descriptors, metadata removal, private cold state, a retained action callback, runtime retirement and zero actual native calls. Fixture images were generated from our own 2-by-2 RGB pattern with installed ffmpeg 9.0.2 and cwebp 1.6.0; there is no encoder runtime dependency or copied reference artwork.

## TDD and Corrections

The public handoff check failed before implementation because JPEG/GIF/WebP artwork was empty, then passed after the format handoff:

```sh
.stage/node-runtime/bin/node --test --test-name-pattern='JPEG, GIF and WebP menu icons' tests/user-raycast-desktop-menu.test.ts
```

All eight JPEG orientations, opposite appearance/fallback values, metadata removal and identical cold descriptors pass in the separate `JPEG orientation survives` test.

The following three selected tests failed for their intended guard behavior before fixes and passed afterward:

```sh
.stage/node-runtime/bin/node --test --test-name-pattern='GIF background indices|GIF text graphics|WebP animation permits' tests/user-raycast-menu-raster.test.ts
```

The `binary raster signatures` test separately failed before replacing Node's high-bit-masking ASCII reads with exact Latin-1 reads, then passed. Outer malformed signatures were already rejected by the Host MIME guard; this is parser/native consistency strengthening, not evidence of a new reachable native effect.

Earlier helper setup corrections were not product REDs: malformed TIFF entry count; ESM versus CommonJS fixture export; compiler SDK/driver selection; and a GIF fixture's actual global palette size. Final private harness and runtime checks passed after correction.

## Review

Total confirmed findings during development: **3**, all **P3**, all fixed before saving. No actual decoder crash, native effect or security exploit was established.

1. **P3 — Invalid GIF background palette index.** `src/user-raycast-menu-raster.ts` and `.h` accepted an index outside the global table. Malformed optional artwork could reach the decoder admission path. Both readers now reject it when a global table exists; no-global/local-table positives and TypeScript/C++ parity pass. **Fixed and verified.**
2. **P3 — GIF text graphics bypassed geometry/work accounting.** The same paths accepted a 65,535-wide text grid on a 2-by-2 logical canvas and did not count its graphic block. Text grids/cells/palette/transparency are now checked and each graphic counts toward the existing frame/work cap. Boundary 128/129 and parity checks pass. **Fixed and verified.**
3. **P3 — Valid WebP frame extension rejected.** The same paths rejected unknown bounded ANMF subchunks permitted by the [WebP container specification](https://developers.google.com/speed/webp/docs/riff_container). Both readers now drop these chunks before decoding while retaining the recognized frame payload and all frame controls. Canonical bytes and retained-frame tests pass. **Fixed and verified.**

GIF bounds follow the public [GIF89a specification](https://www.w3.org/Graphics/GIF/spec-gif89a.txt); JPEG structure follows [ITU T.81](https://www.w3.org/Graphics/JPEG/itu-t81.pdf). These are behavioral/format references, not copied implementation.

The independent final review used all three required simplification, security/hardening and performance references and found no further confirmed defect. Its first-party selection passed **41/41**; a pure-only follow-up passed **40/40**. Those counts overlap the parent selection and each other, and are not additive. Final reviewed source hashes matched. Exact commands, receipts and review details are recorded in the adjacent JSON proof.

## Cleanup and Remaining Acceptance

Parent audit `/tmp/raycast-menu-raster-process-audit-20261020.json` records four terminal verification wrappers and root groups returning ESRCH, and 14 logged disposable-root receipts confirmed absent across the overlapping parent runs. Child fixtures assert their own recorded process-group teardown. Native metadata-harness compiler/reader groups and its private root were separately verified removed. This is owned-fixture cleanup evidence, not a complete historical PID journal; old PNG/other-turn PIDs were not re-probed.

SVG native artwork remains open. Actual decoder availability, first-frame pixels, orientation drawing, tint/mask/appearance, performance, tracking/accessibility, Electron/signed/installed loading and human acceptance remain unverified. No fresh display inventory was made; the supported extended-display launch guard is unavailable in this thread. No raw or foreground fallback was used and no screenshot was produced. After a later permitted build/install, restart Electron to exercise these UX changes.

The adjacent proof pins current source and the ledger still records 37 unique requirement groups with completion/audit flags false. Only this finite leaf may close; parent image/menu/compatibility/release work stays open.
