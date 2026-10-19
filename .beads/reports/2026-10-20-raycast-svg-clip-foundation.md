# SVG Clip Coordinates and Affine Bounds

Source: f2a13b9986b9cce610314bb93c37cf3e244055a0, with clip coordinates in 03e81383. This finite source/data checkpoint adds clip-resource root mapping and tight transformed primitive bounds. Production clip drawing is still pending.

The clip helper resolves validated local resource identity, definition styles and explicit computed copy contexts. It composes object-bounding-box mapping before the clip transform. Child percentages retain the surrounding SVG viewport for both coordinate-unit modes: clipPath creates no new viewport. A zero object-box extent ignores that effect; a singular explicit transform creates an empty silhouette. These rules follow [SVG2 coordinates](https://www.w3.org/TR/SVG2/coords.html#ObjectBoundingBoxUnits) and [CSS Masking](https://www.w3.org/TR/css-masking-1/#ClippingPaths).

The bounds overload transforms cubic controls before solving their extrema. Ellipses use exact affine support radii. Rounded rectangles use the support of their inner rectangle plus elliptical corners. This keeps transformed curves tighter than transformed local-box corners. Bounds remain finite and bounded, including singular transforms and zero-length line geometry.

Parent verification passed **90/90 tests**, with no skips or failures; TypeScript noEmit passed. Independent review applied all three review references and passed **2/2 Foundation-only tests**, covering 23 clip and 34 bounds vectors, with **0 current confirmed findings**. Counts overlap. The production bridge compiled for arm64/x86_64 to 509616 bytes, SHA-256 d393f4b7b4f84c3d4f4482cb9307403c9174a96e1a7c1eb21f365b5af10075b5; it was never loaded.

**Total confirmed development findings: 1; fixed. Unresolved confirmed findings: 0.**

1. **P2 — Wrong percentage basis in object-unit clips.** In src/user-raycast-menu-svg-clip.h, the initial 1 × 1 basis would size percentage geometry incorrectly. Fixed before committing, after clean behavioral RED width 1 != 100. Parent and independent checks now preserve the 100 × 50 viewport and resolve a 50% by 25% child rectangle to 50 × 12.5 before bbox mapping.

Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-clip-bounds-final-parent-regression-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-work-native.test.ts tests/user-raycast-svg-image-native.test.ts tests/user-raycast-svg-clip-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-clip-bounds-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-clip-bounds-final-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-clip-bounds-independent-20261020-reviewer-a --test --test-concurrency=1 --test-timeout=180000 tests/user-raycast-svg-clip-native.test.ts tests/user-raycast-svg-bounds-native.test.ts
```

The JSON proof embeds selected source pins, receipts, logs/manifests and cleanup records. All 626 current ledger pins match and all 37 requirement IDs are unique. Nine parent wrapper/root records have 27 once-only ESRCH observations. Helper/reviewer/fixture records remain separate; no historical or fixture process probes were repeated. Temporary roots were identity-checked before removal.

The first helper fixture failed compilation because of an unqualified namespace; it is retained as a setup failure. The affine feature stub produced a clean behavioral RED, but no separate pre-change header digest was saved. The final 15 explicit parent inputs were pinned before launch and matched afterward; this is not a claim of a complete transitive input snapshot. Explicit copy-context tests exercise supplied computed caller styles and source lookup, not a production clip/use drawing flow.

Unverified work remains: production clip union/intersection drawing, container object bounds, masks, text/ex, special/non-scaling strokes and selected capped degeneracies. Actual native drawing/pixels, image/font queries, screenshots, Electron/signed loading, installed behavior and human acceptance remain open. The overall goal and full 37-group audit remain incomplete.

No account, Keychain, clipboard or OS-input effect, third-party execution, installed/profile change, worktree or push occurred. The installed app is unchanged. Restart Electron after a later approved build and install to view the eventual drawing changes.

Follow-up: [zero-extent primitive geometry](2026-10-20-raycast-svg-zero-geometry.md) records source/data/compile-only proof for positioned points and lines needed by the unfinished container-bounds pass.
