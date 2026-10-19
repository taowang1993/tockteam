# Native SVG Embedded Images

Source: ccc76f13146525db8e2debfb7eca70119c9cd2b9. This finite source/data/compile checkpoint connects sanitized embedded raster images to the existing native SVG renderer. It covers intrinsic and one-axis sizing, explicit and percentage sizes, numeric font-relative sizes, cropping/stretching and all eight orientation mappings. Sizing and fitting follow [SVG2 embedded images](https://www.w3.org/TR/SVG2/embedded.html).

Each original image node parses its canonical metadata once. Reused copies share immutable bytes while resolving their own size and placement. Each copy still charges the cumulative pixel and command budgets. The drawing consumer caches a direct built-in native image representation per canonical source, checks dimensions and frame metadata, selects the first frame and clips to the requested rectangle. Native decoding and output were reviewed by source only.

Parent verification passed **89/89 tests**, with no skips or failures. TypeScript noEmit passed. The independent all-three-reference review passed **2/2 Foundation-only tests**, covering 27 placement and 78 walk vectors, with **0 unresolved confirmed findings**. These counts overlap. The universal arm64/x86_64 production bridge compiled to 509584 bytes, SHA-256 0937cf57d5a348a90e1a2c2fd7e144ab16c56c03dcb1dc8afe45dd5a3ef1bd53; it was never loaded.

**Total confirmed development findings: 1; fixed. Current confirmed findings: 0.**

1. **P2 — Repeated image parsing and byte copies.** In src/user-raycast-menu-svg-image.h, reused artwork repeated metadata parsing and copied canonical bytes on every visit. Fixed with a source-node cache and shared immutable data. The corrected public-model RED observed reads 2 != 1; the parent and independent GREEN runs prove reuse with separate placement. No measured speed claim is made.

Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-image-final-parent-regression-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-work-native.test.ts tests/user-raycast-svg-image-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-image-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-image-cache-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-image-walk-independent-final-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-image-native.test.ts tests/user-raycast-svg-walk-native.test.ts
```

The JSON proof embeds current source pins, original receipts, artifact hashes and custody. All 624 current ledger pins match and all 37 requirement IDs are unique. Seventeen complete parent wrapper/root records have 51 once-only ESRCH observations. Helper/reviewer/fixture custody is recorded separately. Temporary roots were identity-checked before removal; no historical or fixture process IDs were re-probed.

The proof retains setup failures and test corrections separately from behavioral RED. An undeclared fixture variable failed compilation before the clean cache RED. An initial readonly-array type mismatch was corrected. A separate image-failure switch corrected a case that previously stopped at an earlier shape.

Actual native image decoding, orientation pixels, frame behavior, CoreGraphics/AppKit output, screenshots, Electron/signed loading, installed behavior and human acceptance remain unverified. Full clips/masks, text/ex metrics, special/non-scaling strokes and selected capped degeneracies remain pending. Unsupported visible content still discards the whole optional SVG. The full renderer and overall goal remain open.

Provider-approved Main OAuth, two pending human policy answers, the full 37-group audit and final coordinated build/stage/guarded GUI/installed/human gates remain open. No account, Keychain, clipboard or OS-input effect, broader third-party execution, installed/profile change, worktree or push occurred.

The installed app is unchanged. Restart Electron after a later approved build and install to see these changes.

Follow-up: [clip coordinates and affine bounds](2026-10-20-raycast-svg-clip-foundation.md) adds pure data foundations; production clipping and native output remain open.
