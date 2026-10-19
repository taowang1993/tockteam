# Native SVG Gradient Drawing

Source: 81faba8aa2ea05a1a41b36dab6a0bbb752a608fa. This finite source/data/compile checkpoint adds linear and concentric radial gradient fills and strokes to the existing native artwork renderer. The full SVG renderer and native acceptance remain open.

The closed drawing model now resolves gradient units, transforms, actual curve bounds, stops, currentColor and opacity before native work. A pure binary-search sampler interpolates straight RGBA and handles coincident stops. Zero-radius concentric radial gradients paint nothing. These rules follow [SVG2 paint servers](https://www.w3.org/TR/SVG2/pservers.html).

Reused artwork keeps each copy’s inherited color for definitions inside that copy. Definitions outside it retain their original ancestry, and inherited paint references retain their declaration tree. The renderer uses temporary scopes over the same immutable model, following [SVG2 reuse](https://www.w3.org/TR/SVG2/struct.html#UseElementShadowTree), [fragment URL lookup](https://www.w3.org/TR/css-values-4/#local-urls) and [tree-scoped inheritance](https://drafts.csswg.org/css-shadow-1/#shadow-names).

The public CoreGraphics consumer clips fill paths or standard dashed-stroke outlines, then draws an axial or radial CGShading using that sampler. Native objects and graphics states have scoped ownership. There is no new parser, scene format, runtime or dependency. This uses the existing [Quartz shading API](https://developer.apple.com/library/archive/documentation/GraphicsImaging/Conceptual/drawingwithquartz2d/dq_shadings/dq_shadings.html).

Dash expansion is bounded before native path-copy APIs. A conservative estimate uses path length bounds, input segments and every subpath reset, then charges the existing cumulative command budget. The repeated-shape test refuses further work after 606 sink calls. This proves admission accounting, not actual CoreGraphics timing or an exact native point count.

Parent verification passed 88/88 tests with no skips or failures. TypeScript noEmit passed. The final independent review applied all three review references and passed three Foundation-only tests with 126 vectors: 42 gradient, 14 dash-work and 70 walk vectors. The parent selection also covers the 19 bounds vectors. These counts overlap.

**Total confirmed development findings: 2; both fixed. Unresolved confirmed findings: 0. Final independent review introduced findings: 0.**

1. **P2 — Incorrect zero-radius radial paint.** In src/user-raycast-menu-svg-gradient.h, an overlapping radial gradient became a solid last-stop fill. Fixed before the data commit; public behavioral RED showed Solid != None, followed by GREEN and an independent correction snapshot.

2. **P2 — Missing dash reset after closepath.** In src/user-raycast-menu-svg-work.h, a subsequent drawing command did not add its implicit new subpath to the expansion estimate. Fixed with public behavioral RED 132 != 140, followed by GREEN and the final regression. This follows [SVG2 path semantics](https://www.w3.org/TR/SVG2/paths.html#PathDataClosePathCommand).

Exact final parent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-gradient-regression-20261020-parent-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-work-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-gradient-final-types-20261020-parent-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-gradient-final-compile-20261020-parent-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

Exact independent command:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-gradient-walk-independent-final-20261020-a --test --test-concurrency=1 --test-timeout=180000 tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-work-native.test.ts tests/user-raycast-svg-walk-native.test.ts
```

The full production bridge compiled for arm64 and x86_64: 490544 bytes, SHA-256 d3486b9e3f7c311dd29ad3f9de04eb7618ef6a2ae21e994d1712aec17448bd92. It was never loaded or constructed. Private outputs were identity-checked and removed. Twenty complete parent wrapper/root records have 60 once-only ESRCH observations. A superseded parent run has two additional root/group observations; its original wrapper is not claimed. Reviewer and fixture custody are recorded separately; no historical or fixture probes were repeated.

One helper reused the parent’s initial one-vector dash GREEN label and overwrote its temporary log/root/manifest. The correction receipt identifies those files as the helper’s later fixture-failure run. The original wrapper PID and artifacts are unavailable. This checkpoint relies on the final uniquely labeled runs, and the proof preserves the gap. Initial setup/type/invalid-fixture failures are retained as such, not counted as product behavioral RED.

The JSON proof embeds exact source pins, receipts, artifact hashes and custody observations. All 622 current ledger source pins match, and all 37 requirement IDs are unique. Full-goal and requirement-audit completion stay false.

Unverified concerns and remaining work:

- Duplicate initial-stop extension outside the [0,1] CGShading callback domain remains a native pixel-fidelity question. No mismatch was confirmed from the source/spec review.
- Actual native font/image queries, image decoding, CoreGraphics/AppKit output, pixel fidelity, screenshots, Electron/signed loading, installed behavior and human acceptance remain unverified. Foundation observers execute metadata/math only; the production bridge was compiled only.
- Embedded raster, clips/masks, text/ex metrics, special/non-scaling strokes and selected degenerate capped paths remain pending. Unsupported visible content still discards the whole optional SVG. Full 22-kind/25-style support and parent .13.6 stay open.
- Main provider-approved OAuth, two pending human policy answers, the full 37-group audit and final build/stage/guarded GUI/installed/human gates remain open. No account, Keychain, clipboard or OS-input effect, third-party execution, profile rewrite, worktree or push occurred.
- The installed app is unchanged. Restart Electron after a later approved build and install to view these changes.

Follow-up: [embedded raster source/data checkpoint](2026-10-20-raycast-svg-native-images.md) adds image placement/cache/drawing source; native output and full acceptance remain open.
