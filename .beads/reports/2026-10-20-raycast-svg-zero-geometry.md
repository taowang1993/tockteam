# SVG Zero-Extent Geometry for Bounds

Source: d531131904025f4205178fdc8765fa0d21184250. Primitive resolution now has an explicit Geometry purpose that retains positioned zero-size rectangles, circles and ellipses. Their point or line bounds survive analytical transforms. Normal painting still uses the original default and skips those shapes. The change shares the existing length, metric, radius, clamping and endpoint validation. This follows the positioned zero-extent geometry rules in [SVG2 bounding boxes](https://www.w3.org/TR/SVG2/coords.html#BoundingBoxes).

**Total confirmed source findings: 0.** Fresh independent review applied all three review references and found no issue within this finite scope. Container bounds and production clipping remain unfinished.

The clean RED fixture expected Rectangle but observed Empty for a positioned zero-width shape. GREEN covers 44 primitive vectors: 28 preserved Paint cases and 16 Geometry cases. Parent checks passed **7/7 tests with 262 vector cases**, no skips or failures, and TypeScript noEmit passed. Fresh independent checks passed **2/2 tests with 78 vector cases**. Counts overlap.

The production bridge compiled for arm64/x86_64 to 509632 bytes, SHA-256 ce6bd65c7254647989f04579d767fff2fbc55110eda57219a22cf3fe0d791440; it was never loaded. Primitive fixtures compile and execute only for host arm64. Bounds fixtures compile both architectures and execute only for host arm64. These checks use Foundation schema/metadata and pure math, with no drawing, image decoding or font queries.

Exact final verification commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-zero-geometry-final-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-clip-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-gradient-native.test.ts tests/user-raycast-svg-image-native.test.ts tests/user-raycast-svg-work-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-zero-geometry-final-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-zero-geometry-final-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-zero-geometry-fresh-independent-20261020-a --test --test-concurrency=1 --test-timeout=180000 tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-bounds-native.test.ts
```

The proof embeds the 16 selected parent pins, 30 selected independent pre/post pins, actual artifact hashes, logs, manifests and cleanup records. These are selected inputs, not a complete transitive graph. All 626 current ledger pins match; all 37 requirement IDs remain unique and the full audit remains incomplete. Four parent custody records contain 12 once-only ESRCH observations. The fresh reviewer recorded three once-only observations separately. Fixture children were retired by their owning runOwned helpers; private temporary roots were identity-checked before removal. No historical or fixture process probe was repeated.

Evidence corrections, separate from product findings:

1. The expanded helper receipt mistyped one root-artifact hash. Its original and append-only correction are retained. The correction verifies current saved bytes and does not prove historical root bytes. The parent's first integrity-check batch continued into its own explanatory comment and fresh runs before diagnosis; the final source is covered by the current parent and fresh independent evidence.
2. A former reviewer copied optional SDKSettings and five package-tree hashes without measuring them. Those claims were rejected. The original receipt and correction are retained as rejected history. Final acceptance uses the fresh independent run, whose source and artifact hashes were computed from actual file reads and verified by the parent. The correction's current SDK bytes establish no historical identity.

Production container bounds, clip silhouette union/intersection, masks, text/ex and special strokes remain open. Actual native drawing/pixels, image/font queries, GUI screenshots, Electron loading, installed behavior, OAuth/policy/Forms and human acceptance remain unverified. The overall goal remains active. No third-party execution, account/Keychain/clipboard/OS-input effect, worktree, push, profile or installed-app change occurred. Restart Electron after a later approved build/install to view the eventual drawing change.

Follow-up: [shared SVG node layout](2026-10-20-raycast-svg-shared-layout.md) records the preserved Paint rules reused by the unfinished container-bounds pass.
