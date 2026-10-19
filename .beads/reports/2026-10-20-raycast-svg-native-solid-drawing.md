# Native SVG Solid Drawing

Source commits: b16374de4c157e18a7e563f127fe0b4472a14f62, 68f4050a66a1be7db550077b1c18298763c6412a. Finite Beads .13.6.4 source checkpoint; full SVG/native/installed objective remains open.

The existing native artwork adapter now routes each private SVG model to a private32x32 sRGB bitmap presented at16points. It draws normalized paths, rectangles, circles, ellipses, lines and polygons with solid fill/stroke colors, currentColor, standard caps/joins/dashes, font-relative em lengths, nested viewport clipping and finite transforms. Group opacity wraps the complete group. The existing four appearance/fallback slots, orientation, template/tint and outer artwork mask remain the owning presentation path.

The walker directly consumes the admitted model through either the actual native sink or a data-only observer. Any unsupported reachable visual feature fails the complete optional image, so earlier private bitmap drawing is discarded and existing menu/fallback behavior remains available. This is not full SVG acceptance.

Viewport mapping follows the [SVG2 coordinate model](https://www.w3.org/TR/SVG2/coords.html). Radius percentages/copying follow [SVG2 basic shapes](https://www.w3.org/TR/SVG2/shapes.html). Quartz applies group alpha at the [end of a transparency layer](https://developer.apple.com/documentation/coregraphics/cgcontext/begintransparencylayer(auxiliaryinfo:)). Its [current path is outside saved graphics state](https://developer.apple.com/documentation/coregraphics/cgcontext/savegstate()), so each native clip/paint begins a fresh path.

Final parent verification:85/85 tests passed, no failures/skips; noEmit exit0. New data vectors:28primitive,32paint,36walk. Independent current review:3tests/96vectors passed,0current findings, all three review references applied. The earlier pure-helper review2tests/60vectors overlaps. Parent/reviewer independently compiled the same420464-byte arm64/x86_64 bridge, SHA256 6f6583bbdfd30c70a2ceab64309e24ce642a62f3dadb034f58e7f7f8aeaee003. Neither loaded it. Actual native drawing/pixels were not tested.

**Total confirmed pre-save findings:3; all fixed;0open.** The current independent review found0.

1. **P2** — The initial no-fill/no-stroke path could remain in the Quartz current path and contaminate a later paint or clip because current paths are outside saved graphics state. Affected: src/user-raycast-menu-svg-draw.h. Fixed before commit/review: explicitly begin each clip/paint path and clear the no-paint path. Strong source review and universal compile pass; actual pixel regression remains unverified.

2. **P2** — The early RED-A fixture omitted recursive temporary-root removal, raising EISDIR and leaving its private files after the test. Affected: tests/user-raycast-svg-primitives-native.test.ts. Fixed before commit: recursive removal follows root identity checks. The original dev/ino/type/owned contents were checked before guarded manual removal; the append-only supplement records the root already absent. Final focused fixtures clean up normally.

3. **P2** — New fixture objects violated exactOptionalPropertyTypes, causing three root noEmit diagnostics. Affected: tests/user-raycast-svg-paint-native.test.ts, tests/user-raycast-svg-walk-native.test.ts. Fixed before commit: explicit paint default, fixed tuple inference, and omitted absent check callback. Final noEmitB exit0 and current 85-test/independent96-vector runs pass.

Exact final parent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-draw-regression-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-draw-types-20261020-b node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-draw-compile-20261020-b /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

Exact current independent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-walk-draw-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-walk-draw-compile-independent-20261020-a /tmp/raycast-svg-walk-draw-compile-only-20261020-a.mjs
```

The JSON proof retains18 parent invocation artifacts and54 already-recorded once-only ESRCH observations. Helper/reviewer groups and fixture compiler/reader retirement remain under their separate receipts; no historical process probes were repeated. All616 current source pins match,37 requirement IDs remain unique, and complete/requirementAuditComplete remain false.

- Primitive RED-A cleanup masked a raw-SVG model setup failure; RED-B/C exposed that setup error. RED-D is the clean-compiling intended missing-resolver RED. All six helper invocation artifact sets remain preserved.

- Paint RED-A is the clean missing solid/metric behavior RED. GreenB used an incorrect overflow expectation; changing its viewport to200x100 made the percentage resolve above the actual1e9 bound. GreenC passed32 vectors.

- Walk helper RED-A compiled and failed because the stub returned false. Initial root-clip oracle confused local16px bounds at2x with output32px bounds; corrected. Host rejects zero svg dimensions, explicit derived overflow and em svg dimensions before native admission, so those setup vectors were removed/replaced with an admitted4096% width case. Sub-ulp matrix cancellation uses1e-10 comparison tolerance.

- Walk GreenA-G include oracle/setup failures; GreenH passed36 vectors. Final tests after typing edits and independent review pass on current source. All parent labels are unique.

- Walk helper receiptB contains a63-hex runtime hash transcription error and A misnames its input URI; append-only C corrects both. Actual tested flow is image/svg+xml data URI -> Host model -> Foundation JSON reader. Ambient PATH node v24.22.0 was not the tested runtime; staged Node24.20.0 hash remained9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a.

- The early independent pure-helper paint-test pin is superseded by the two typing-only edits; final independent consumer review pins the current test. Historical walk stub/test hashes are preserved as historical, not asserted current.

Unverified and Remaining Work

- This is intermediate source support for primitive shapes and solid paint only. Reachable use/symbol instances, gradients, clip/mask references, embedded raster images, text/font queries/ex lengths, special joins, non-scaling stroke and selected degenerate capped paths still omit the whole optional SVG. Parent .13.6 and all22-kind/25-style rendering stay open.

- Only the same strict, bounded model enters the walker; no XML/CSS/native image parser or second serialized scene was added. Current artwork/model/cumulative/wire limits remain. Derived primitive path work, transformed control points and stroke extent, depth and layer allocations are checked separately before the corresponding native work.

- Actual CoreGraphics/AppKit drawing, native font/image queries/decoding, pixel orientation/antialiasing/dash/cap/opacity fidelity, Electron loading, signed packaging, guarded GUI/screenshots and installed/human acceptance remain unverified. Compile-only binaries were never loaded or constructed.

- The final85 tests include first-party child/private runtime fixtures and Foundation metadata/data observers. These are not live browser or Desktop proof. Parent85 and independent3/96-vector counts overlap and are not additive.

- Parent kept sole ownership of native sources during final tests/compile. Current pins were checked afterward; no fabricated pre-run parent header manifest is claimed. Independent reviewer captured matching pre/post input hashes.

- The existing build uses Foundation, AppKit and public CoreGraphics. No private framework, new dependency/runtime, third-party extension execution, actual account/Keychain/clipboard/OS-input effect, installed/profile mutation, worktree or push.

- The earlier supported display metadata discovery returned no usable entry. No display inventory, raw launch, user-app attachment, screenshot or GUI fallback was attempted in this checkpoint.

- The full37-group audit, Main provider-approved OAuth setup, two pending policy answers, remaining Forms/full-source requirements and coordinated final build/stage/native/installed/human gates remain open. Installed app unchanged; restart Electron after a later approved build/install.
