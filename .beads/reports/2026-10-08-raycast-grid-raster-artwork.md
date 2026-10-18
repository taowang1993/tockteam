# Raycast Grid Raster Artwork

## Scope

Continues the owner's expanded Tinycast macOS / `@raycast/api` 2.0.3 goal. This checkpoint is a bounded raster-image and color component result, **not completion of Grid, the SDK, the Desktop app, or installed compatibility**. No Tinycast implementation or artwork was copied. Existing peer changes, Gallery, generated product outputs, Git/index and installed profiles were not written.

## Behavior

- Public Grid image strings and image objects, light/dark variants (including a supplied single side), tooltip wrappers, Circle/RoundedRectangle masks and bounded raster fallbacks.
- Approved-child asset resolution converts snapshot-contained regular PNG/JPEG/GIF/WebP files to inert data. Traversal, linked files/directories, external local paths, unsupported protocols, invalid headers and oversized sources fail explicitly. The Host and browser independently reject unresolved paths/URLs and mixed color/image packets.
- Existing 64 KiB image bound and 256 KiB aggregate projection bound; no byte-quota expansion. Declared dimensions are bounded; pixel validity belongs to the native image decoder, whose failure is visible. This is not hostile-code containment or an atomic filesystem-race guarantee.
- Tile-sized images, Contain/Fill, section geometry/inset overrides, captions outside the inset, live appearance without replacing focus, fallback-once and error recovery. Bundled Grid projection stays unchanged.
- The legacy menu regression now proves Cache persistence by reopening its actual command, rather than asserting the obsolete private LocalStorage JSON layout. Assertions retain owned action/copy and process teardown checks.

## Verification

The public raster rendering regression failed first: `Public Grid image content must reach the view`. It passes after implementation.

Focused checks: **20 passed, 0 failed/skipped**. The real first-party approved child transmitted only canonical raster bytes, mask and tooltip; its owned process group stopped.

Selected regressions: **150 passed, 0 failed/skipped** on the exact staged Node **24.20.0**, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`:

```sh
.stage/node-runtime/bin/node --test --test-isolation=none \
  tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts \
  tests/trusted-raycast-grid.test.ts tests/user-raycast-collection-renderer.test.ts \
  tests/user-raycast-navigation-renderer.test.ts tests/user-raycast-detail-api.test.ts \
  tests/user-raycast-detail-limits.test.ts tests/user-raycast-detail-renderer.test.ts \
  tests/user-raycast-form-renderer.test.ts tests/user-raycast-renderer.test.ts \
  tests/user-raycast-runtime.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-build.test.ts
```

Focused TypeScript 6.0.3 no-emit check passed:

```sh
node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false \
  --target ES2024 --module NodeNext --moduleResolution NodeNext --jsx react-jsx \
  --lib ES2024,DOM --types node --allowImportingTsExtensions --strict \
  --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck \
  src/user-raycast-grid-content.ts src/user-raycast-image-assets.ts \
  src/trusted-raycast-compat-api.ts src/user-raycast-child.ts \
  src/user-raycast-manager.ts src/user-raycast-renderer.ts \
  tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts \
  client.d.ts host.d.ts
```

Private renderer-only Electron/CDP proof reused `scripts/user-raycast-grid-proof.mjs` and existing theme, Playwright, geometry and exclusive publication helpers. Current display **51** was inspected, not inferred from historical display44. Eight visible tiles, decoded original 120×80 PNGs, exact **1512×949 CSS / DPR2 / 3024×1898 PNG**, dark/no-skin, Contain-to-Fill update, section override, live light/dark sources, preserved focus/selection, semantic SecondaryText and zero runtime errors/failed requests passed. CSS/device metrics are emulated; this is not installed/native-window-size acceptance. The component uses staged DSH theme sheets matching current `dsh-source.json` **0.1.2-rc.1**. It is not a full-app typography/UX approval.

Publication allowed only the passing PNG and proof after explicit owned stop, using proof-last exclusive publication without replacing an existing path:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-grid-raster-artwork/grid-artwork-preview.png
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-grid-raster-artwork/proof.json
```

Successful owned run `fcdcfa02-8426-4999-b6ae-3fd01c313fb4`, root38987 and all four recorded process identities stopped with `remaining: []`. Earlier failing run753860d2/root38836 likewise stopped. A guarded top-level-await entry startup was unsupported; the same guarded protocol succeeded with a data-only CJS entry invoking the reusable adapter. Failed startup root38789 was absent in a fixed-System snapshot; its historical complete tree is **not** claimed. Browser capture disconnected in `finally`. No web server was started. Compiler/display holds were returned to both peers.

Raw earlier failures and passing logs remain intact:

```text
/private/tmp/tockteam-grid-artwork-20261008.noindex-GzzD0b
```

## Confirmed Development Findings

**Total: 1, fixed and verified.**

1. **P2 — intrinsic image height enlarged Grid content.** Impact: an image tile could ignore its declared aspect ratio and displace captions. Affected path: `src/user-raycast-renderer.ts`. Actual Electron check failed at a 360×252 image-content box declared16:9. Fixed by placing the image in an absolute padded canvas so intrinsic dimensions cannot enlarge the tile. Fresh focused tests/no-emit and the same native geometry check pass. This was caught during development, not reported as a released-product defect.

## Separate Harness and Environment Results

- First combined regression run on local Node24.21 rejected the intentionally pinned Cache runtime. That failure remains recorded; the production runtime guard was not weakened.
- On pinned Node24.20, the older menu test expected Cache to write the legacy JSON file, although current Cache has an independent backend. Its exact old failure is retained; the test now proves cold-command persistence and both process groups stopping. This is not counted as another product finding.
- TypeScript6 requires `--ignoreConfig` for explicit file roots. The first invocation's TS5112 is retained as a command setup error, not a type/product defect.

## Still Required by the Full Goal

Remote/vector/glyph/Finder-icon/tint forms and automatic contrast; richer collection accessories/dropdowns; complete Detail markdown/images/metadata; remaining Forms, preferences, environment/arguments, actions/native effects, menus/background refresh, provider-approved PKCE, runtime matrix and coordinated final build/installed evidence. These are unfinished requirements, not optional deferrals or confirmed bugs. No issue closure, full-compatibility claim, push, third-party command execution, account/clipboard/Keychain interaction or OS-level input occurred.
