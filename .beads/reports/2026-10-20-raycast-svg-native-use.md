# Native SVG Use Instances

Source: 9a8457ab472061330699a20b947e54bba7b63d77. Finite .13.6.5 source/data/compile checkpoint; full renderer and native acceptance remain open.

Local use references now draw the referenced geometry with the caller inherited style, followed by the referenced element specified style. Each instance owns its x/y translation and transforms. Width/height overrides apply to referenced svg/symbol viewports, resolve percentages/em at the caller, and leave shared definitions unchanged. Unused symbols remain invisible. This follows [SVG2 use inheritance and sizing](https://www.w3.org/TR/SVG2/struct.html#UseElement) and [viewport mapping](https://www.w3.org/TR/SVG2/coords.html#EstablishingANewSVGViewport).

Two clean behavioral REDs preceded implementation: local reuse returned false before support; the next symbol viewport returned false before instance viewport support. Both progressed to GREEN with no setup failures in this slice. Final58data vectors cover caller/target styles, multiple copies, transform order, nested use, missing references, viewport defaults/overrides/percent/em/zero, clipping/slice, target svg position, opacity, bounds and derived command work. Parent final85/85 passed with no skips/failures; noEmit exit0; independent1/1 test with58vectors passed and all three review references applied.

**Total confirmed findings:0.** No unresolved confirmed finding in this slice. Deferred/unverified features are listed separately below.

Exact final parent commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-use-regression-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-model.test.ts tests/user-raycast-menu-artwork.test.ts tests/user-raycast-menu-image-data.test.ts tests/user-raycast-menu-raster.test.ts tests/user-raycast-svg-model-native.test.ts tests/user-raycast-menu-raster-native.test.ts tests/user-raycast-svg-geometry-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-menu-artwork-native.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-menu-api.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-paint-native.test.ts tests/user-raycast-svg-walk-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-use-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-native-use-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
```

Exact independent command:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-use-independent-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-walk-native.test.ts
```

The existing builder produced an arm64/x86_64 production bridge of436864bytes, SHA256 2f62eabbd2cb37687d8a1c2b5bc4b3e679d65aeac4b1e9be809cf512a4bc66de. It was not loaded/constructed; private output was identity-checked and removed. Eight new parent wrapper/root records have24already-recorded once-only ESRCH observations. The independent fixture separately retired its compiler/reader and root. No historical process probes were repeated. The JSON proof preserves exact source/test/artifact pins and custody; all616current ledger pins match and37requirement IDs remain unique, with complete/requirementAuditComplete false.

- Actual CoreGraphics/AppKit output, native font/image queries or decoding, pixel fidelity, Electron/signed-package loading, guarded GUI/screenshots, installed and human acceptance remain unverified. The production bridge was compiled but never loaded.

- Gradients, clips/masks, embedded raster, text/ex metrics, special/non-scaling strokes and selected degenerate capped paths remain deferred. Reaching any unsupported visible feature still discards the whole optional image. Full22-kind/25-style native support and parent .13.6 remain open.

- The expanded-instance budget remains separate from the strictly recounted model budget: implicit primitive path operations are charged across every instance. The32rect-by128instance fixture is schema-admitted but exceeds32768 derived commands, omitting the whole image after3276 observed private paint calls with all scopes restored. This is bounded work proof, not maximum-menu responsiveness or actual drawing performance proof.

- Parent85 and independent1/58-vector test counts overlap. Data fixtures execute only Foundation/math/schema code through an observer, not the native drawing sink. Standalone observer and production bridge compile arm64/x86_64, host architecture observer only executes.

- No actual account/Keychain/clipboard/OS-input effect, third-party extension execution, new framework/dependency/runtime, installed/profile change, worktree or push occurred. No display inventory or unsupported launch fallback was used.

- Main provider-approved OAuth setup, pending menu-lifetime/Form-identity policy answers, full37-group/current native/guarded GUI/build/stage/installed/human gates and the full objective remain open. Installed app is unchanged; restart Electron after a later approved build/install.
