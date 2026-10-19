# SVG Native Artwork Handoff

Sources: `97c55231976a404025f239d9981d6f685cc0e348`, `b65809e1709d4ca304637cc79a1da94935693d44`, `57084ed932585691bf1db02be710c24856a1cb06`. Finite Beads children `.6.1`, `.6.2`, `.6.2.1` and `.6.3` are ready for closure; parent `tockteam-qwzg.8.14.13.6` and the full objective remain open.

The Host carries four independently themed/fallback drawing models using an exact private MIME. The real native snapshot and row gates now validate that model and its work counts with existing template/tint/mask/orientation and cumulative byte/pixel limits. Native gate counters commit only after a whole descriptor succeeds. A failed artwork slot remains optional at rendering time; existing menu labels/actions remain admitted.

Pure C++ geometry now maps viewports, aspect alignment, matrices and explicit px/%/em/ex lengths. A Foundation helper computes all25 presentation fields, selective inheritance/CSS-wide values, currentColor, relative font weights and font-relative lengths, preserving literal/generic family identity. Absolute sizes use a deterministic16px medium with [CSS Fonts4 scaling guidance](https://www.w3.org/TR/css-fonts-4/#font-size-prop); relative weights follow the [defined buckets](https://www.w3.org/TR/css-fonts-4/#relative-weights). Baseline inheritance follows [CSS Inline Layout](https://www.w3.org/TR/css-inline-3/#dominant-baseline-property). These are data computations with supplied metrics.

**The SVG drawing consumer is still missing.** The native renderer currently omits SVG optionally or uses a raster fallback. These commits do not make SVG artwork visible or establish full22-kind/25-style native support.

Final parent selection **82/82 passed**, no skips/failures; final noEmit **exit0**. Coverage includes90 native artwork admission vectors,83 SVG model vectors,21 geometry cases,58 presentation cases,324 raster metadata vectors,12 transforms and16 dimension cases. A real257×1 PNG is rejected as an outer raster and the same PNG is accepted embedded in SVG with1,281 pixels of work. Independent projection11/11, contexts2/2, admissionA13/13 and finalB1/1 all passed with0 findings in their reviewed scopes; counts overlap. All three mandatory review references were applied by parent/reviewer.

The existing builder compiled the production bridge for arm64 and x86_64 without loading/constructing it. Binary SHA256 was `cbdb460e3a2e713ed01aed4d031a232760ebe065b8e5d55053de8b9ac099fc60`; the private binary/root were removed after identity checks. This supersedes the earlier standalone-schema-only compile limit for the snapshot boundary, while drawing remains unimplemented.

**Total confirmed findings:2, both corrected before checkpoint acceptance;0 open.**

1. **P2** — The first Host projection checkpoint emitted private SVG data that the raster-only native snapshot gate rejected, invalidating the whole menu snapshot instead of omitting optional artwork. Affected: `src/user-raycast-menu-artwork.ts`, `src/user-raycast-menu-native.mm`. Fixed before checkpoint acceptance in57084ed9: shared Foundation descriptor gate admits independently validated SVG work at root and row boundaries. Public Host-producer/native-descriptor RED→GREEN; final90 vectors, independent A/B and universal compile-only bridge.

2. **P2** — The geometry fixture issued a second set of process-group retirement signals after runOwned had already retired that group. Affected: `tests/user-raycast-svg-geometry-native.test.ts`. Fixed before commit: runOwned is the single retirement owner. Original root dev/ino/type guard retained. HelperGreenD, parent final82 and independent context2 passed; no observed user-process interference is claimed.

Exact parent final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-projection-regression-20261020-c --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-projection-types-20261020-c node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-native-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

Independent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-projection-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-menu-artwork.test.ts tests/user-raycast-svg-model-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-context-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-native-admission-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-menu-native-admission-independent-20261020-b --test --test-timeout=180000 tests/user-raycast-menu-artwork-native.test.ts
```

The JSON proof preserves20 parent run artifact sets and60 already-recorded once-only ESRCH observations. Fixtures own compiler/reader/first-party-child retirement and identity-checked temporary-root removal; reviewers/helper own their separate groups. No historical probes were repeated. All **609 current ledger pins** match,37 requirement IDs remain unique, and full-goal flags remain false. The historical admissionA test pin is superseded only by the two new boundary vectors inB; all production inputs remained unchanged.

- Projection RedA omitted iconTintAdjustContrast and failed source admission; it is setup only. RedB reached and failed the missing private drawing output behavior.
- Geometry helper had two oracle/expected-list setup mistakes and one stale diagnostic; corrected. One GreenA label was reused and its first failed attempt artifacts were overwritten. That attempt is explicitly not hash-verified or reconstructed. The initial behavioral RED and final GreenD remain preserved; parent/independent current-source runs passed.
- The helper original receipt predates its duplicate-cleanup fix. Supplemental receiptB preserves its history and pins final GreenD. Parent report generation never repeats helper/fixture/reviewer or historical PID probes.

- The production native snapshot/row gate now consumes the strict model validator. The image renderer still handles raster data only and omits unsupported SVG or uses a raster fallback. No SVG pixel/visual support is claimed.
- Geometry/presentation helpers are not yet used by a production drawing consumer. Font-size em/ex uses supplied parent metrics; other font-relative lengths use supplied current metrics. No actual font selection, metrics query, image decoding, CoreGraphics/CoreText drawing or AppKit interaction occurred.
- The production bridge compiled arm64/x86_64 through the existing builder in an isolated0700.noindex root; it was never loaded/constructed and its binary/root were removed after identity checks. Standalone Foundation fixtures also compile both architectures and execute host architecture; geometry fixture is host-architecture standard C++ only.
- ABI6 is retained: method/descriptor field shapes are unchanged; source review found the supported build/package flow rebuilds and packages Host/native together, with no supported split-update path. Manually mixed app contents were not tested.
- Existing64KiB decoded/model,256KiB cumulative encoded artwork,1M cumulative pixel and2MiB wire bounds remain. Derived JSON may reject SVG admitted at the XML boundary; see the drawing-model report for the explicit expansion cutoff. Ordinary raster axis stays256; embedded SVG raster may use4096 within work limits.
- The82-test selection includes actual first-party child/private runtime-build fixtures and pure native metadata tests. It is not real-browser or native visual proof. Supported extended-display guard metadata was unavailable; no display inventory, browser/Electron launch or screenshot occurred.
- No new runtime/dependency, third-party extension execution, actual native/account/Keychain/clipboard/OS-input effect, installed/profile mutation, worktree or push. Final build/stage/native/installed/human and remaining full-goal gates stay open.

The installed app is unchanged. After a later approved build/install, restart Electron to see completed UX changes. Screenshot and human acceptance remain pending.
