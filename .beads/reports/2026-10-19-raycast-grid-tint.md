# Live Grid Image Tints

Grid image `tintColor` now reaches the approved child, Host and browser as bounded primitive data. It applies the existing shared color/contrast policy to the current launcher theme and skin, including fallback artwork. **Full ImageLike, swatch contrast, guarded Desktop, installed-app and handoff acceptance remain incomplete.**

## Resulting Behavior

A raw tint becomes two literal variants and an automatic-contrast flag. Dynamic tint preserves its light/dark values; omitted or null `adjustContrast` means true, and explicit false remains false. Null/undefined `tintColor` leaves the existing image behavior intact. Dynamic input is copied from plain data descriptors without reading getters; missing variants, symbols, extra fields, malformed booleans, oversized strings and resource/declaration syntax are rejected. Host and browser require the complete three-field tint packet or no tint fields, and reject mixed swatch/image packets.

The shared pure color module resolves admitted tint to canonical RGBA before any CSS assignment. This reuses TockTeam's existing 3:1 contrast policy against the overlay background, rather than claiming Raycast's unpublished pixel algorithm. Transparent colors remain transparent. Existing documented keyword, hexadecimal, RGB/RGBA and HSL parser behavior is retained; unsupported newer tint formats fail visibly before the image loads. Existing swatches retain their wider browser color-format support and their still-incomplete automatic contrast behavior.

Explicit tint makes all non-transparent image pixels an alpha template. The same tint applies to primary and fallback raster, SVG, generated built-in and emoji sources; generated template identity remains separate from explicit tint data. Masks, fit, tooltip, accessible image text and the surrounding Grid layout remain owned by the existing helpers. The child keeps image bytes and tint values theme neutral, and receives no new Host or color-parser dependency.

The document's existing bounded current-theme cache now retains the three public color tokens alongside its nine-token SVG palette. The live browser tint uses this same context. A palette-only tint change updates the current mask color in place: it keeps the pending image identity, does not restart a failed primary, and retains the selected fallback and keyboard focus. Variant changes still start that variant's primary. Existing generation/session/connection/disposal checks fence stale decode errors; malformed live theme tokens use bounded image feedback, and a fresh valid current render recovers.

## Verification

Source commit: `2bd0455e`. Additional interaction coverage: `6a74ea1b`. Five source/test paths changed from `6c1d10f7`; no launcher, native, dependency or lockfile change was needed.

The public-behavior RED rejected `Grid.Item` with a dynamic `Image.tintColor`: `/tmp/tockteam-raycast-grid-tint-red.log`. The same test passed after implementation: `/tmp/tockteam-raycast-grid-tint-green.log`. The complete Grid content file passes **25/25**. It covers all eight current palettes, raw/dynamic/default/null/false/transparent tint, descriptor and packet abuse, live fallback/focus/identity/disposal, malformed palette feedback and recovery, alongside the prior geometry, swatch and passive-image checks.

Root final focused selection passes **40/40**, exit 0: `/tmp/tockteam-raycast-grid-tint-final-focused.log`. Its real first-party child/Host fixture contains **17 items**, preserving the original eight and adding raw/dynamic/null/undefined tint, contrast opt-out, fallback, inline-palette SVG, generated template and emoji combinations. Actual received props are consumed by the browser helper; the fixture checks canonical mask color, alpha mode, hidden source image, fit and current fallback repaint. The file has two tests, not 17 independent tests. Agent and root counts overlap and are not additive.

Direct repository compiler passed with exit 0: `/tmp/tockteam-raycast-grid-tint-final-typecheck.log`. An incomplete theme test setup and an unsupported esbuild plugin-regex flag were corrected while authoring verification; neither is counted as a product finding.

The isolated minified browser helper grows from **38,345 to 39,349 bytes**, **+1,004 bytes**, with the same **14 inputs**, no externals and no Host theme/skin, filesystem, asset-reader or artwork-table import. The exact source comparison uses the same esbuild options with `write: false`. The service stops in `finally`. Receipt: `/tmp/tockteam-raycast-grid-tint-browser-graph.json`. This measures the helper bundle, not whole-launcher size or native paint responsiveness. Existing Color/runtime license retention remains unchanged.

**Total confirmed introduced findings: 0.** Independent review applied the review skill and all three references: simplification, security/hardening and performance. It passed **27/27** in both changed test files and independently passed the direct repository compiler. Review covered all five paths at `6a74ea1b9306b55de7b648e0ebb603895dd0ddd7`, tree `7469fb9482b826d7e31ccc07d022ccd341e70343`. Root checked its five-file hash manifest against both current bytes and that Git tree. Logs and receipts: `/tmp/tockteam-raycast-grid-tint-review-final.log`, `.sha256`, `.json`, and `/tmp/tockteam-raycast-grid-tint-review-typecheck.log` and `.json`.

The final broader selection passed **1,847**, with **27 skipped**, **1,874 total**, **zero failed or cancelled**, exit 0, over **210 files**. Log: `/tmp/tockteam-raycast-grid-tint-final-broader.log`; manifest: `/tmp/tockteam-raycast-grid-tint-final-broader-manifest.json`. The selected file hashes were recorded before launch at the final source commit and still match. Captured root group/wrapper: **64840/64838**. The private API graph retains **18 inputs and five existing externals**, excluding the color runtime; its compiled artifact hash is recorded in the ledger. The initial broader run also passed 1,847/27/1,874 at its earlier coverage snapshot (root/wrapper **62411/62409**); it is superseded because the extra generated/SVG/emoji interaction assertions were added afterward. Counts overlap and are not additive.

The ledger retains **210 matching source pins and 37 unique requirement groups**. Source audit: `/tmp/tockteam-raycast-grid-tint-source-audit.json`. Only `tockteam-qwzg.8.17` closes at its stated source/DOM/first-party-child acceptance scope. Parent Grid/full ImageLike, actual visual/native/installed acceptance and both full-Goal/audit completion flags remain open/false.

The cumulative available-record cleanup audit checked **500 logs, 23,972 distinct diagnostic groups, 33 captured root groups, 30 wrappers and 42 worker PIDs**: every recorded process check returned `ESRCH`. All **37 recorded temporary API roots** are absent. Receipt: `/tmp/tockteam-raycast-grid-tint-cleanup.json`. This includes both broader runs, the independent test and compiler owners, and the first-party fixture groups. Unrecorded outer focused/review wrappers, the historical unavailable 107-group audit and the earlier uncaptured package-manager setup incident remain excluded from captured-root/tree proof. No Electron app, browser or application server was launched for this checkpoint.

Exact root checks:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-grid-content.test.ts tests/user-raycast-grid-images.test.ts \
  tests/user-raycast-image-browser-palette.test.ts tests/user-raycast-image-color.test.ts \
  tests/user-raycast-image-tint.test.ts tests/user-raycast-image-api.test.ts tests/user-raycast-build.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
git diff --check
```

The broader run reused `/tmp/tockteam-raycast-toast-independent-broader-run.mjs` with prefix `tockteam-raycast-grid-tint-final-broader`. It runs the direct Node test command over `tests/user-raycast-*.test.ts` plus the five retained trusted-Raycast contract files; the manifest records the exact selection.

## Remaining Acceptance

The full Color format contract, deprecated `Color.Brown`, automatic swatch contrast, remote/Finder file-icon and other surfaces' rich ImageLike behavior remain open. Source, JSDOM and offline first-party child checks do not establish native pixel, focus, keyboard, accessibility, signed-package, installed-app or human acceptance.

This chat exposes no supported extended-display guard. No browser/Electron launch, user-app attachment, fresh display-inventory/refusal claim or screenshot was made. Final coordinated product build/stage and the permitted installed smoke remain open. The installed app was not changed; restart Electron after a later verified build/install.

This continuation used direct Node/compiler checks and authorized private first-party fixture packaging. It ran no package-manager wrapper, product build/stage/install, worktree, push, actual native/account/clipboard/OS-input or Keychain operation. The earlier uncaptured dependency-setup incident remains excluded from captured-root/tree claims. The full Goal and requirement-audit completion flags stay false.
