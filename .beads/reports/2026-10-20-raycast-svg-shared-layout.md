# Shared SVG Node Layout

Source: dcd3a1f4aa0aa4f2019026ac33b9df04cf2d580b. The drawing walk now calls one pure Frame helper for root fitting, nested viewports, source transforms, use positioning and symbol size overrides. Style scopes, resource references, budgets and drawing stay in the existing walk. The extraction preserves the previous Paint ordering, including zero-viewport, singular-transform and missing-use early exits. This prepares the unfinished bounds collector to reuse those rules.

Parent verification passed **5/5 tests with 192 vector cases**, no failures or skips. TypeScript noEmit passed at this checkpoint. Fresh independent review applied all three references and passed **2/2 tests with 91 cases**, finding **0 current confirmed issues**. Counts overlap. Layout has 13 direct Frame cases. The production bridge compiled for arm64/x86_64 to 509792 bytes, SHA-256 eb8911da6e1f14a12d05c1b331a14341c44e2a73aaa4f14f89a272ae295dd47d; it was never loaded. Layout executes only on host arm64; universal fixtures also execute only the host slice.

**Total confirmed development findings: 1; fixed. Unresolved confirmed findings: 0.**

1. **P2 — Missing clip declaration after extraction.** In src/user-raycast-menu-svg-walk.h, the helper draft assigned clip after removing its declaration, so consumers would not compile. Parent source review caught and fixed it before save. The final focused tests, noEmit and universal production compilation pass. Parent also corrected the fixture clip tuple type, reviewed all arithmetic together, added an instanced-symbol override case and retained finite numeric tolerance.

Exact final commands issued through the bounded runner and recorded wrapper:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-layout-parent-focused-20261020-a --test --test-concurrency=2 --test-timeout=180000 tests/user-raycast-svg-layout-native.test.ts tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-primitives-native.test.ts tests/user-raycast-svg-bounds-native.test.ts tests/user-raycast-svg-clip-native.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-layout-parent-types-20261020-a node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-layout-parent-compile-20261020-a /tmp/tockteam-raycast-menu-compile-only-20261020-a.mjs
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-svg-layout-fresh-independent-20261020-a --test --test-concurrency=1 --test-timeout=180000 tests/user-raycast-svg-layout-native.test.ts tests/user-raycast-svg-walk-native.test.ts
````

The runner refuses reused artifact labels and missing Node test-runner mode. It saves actual selected pre/post hashes and observes each new wrapper/root/group once after terminal. Three parent runs recorded nine ESRCH observations; independent and helper observations remain separate. Fixtures own their compiler/reader retirement and identity-check private temporary roots before removal. No historical process was re-probed.

Evidence limits: the helper reused one early label four times, overwriting setup artifacts; those attempts are ambiguous and provide no complete source/result/cleanup proof. Fresh stub RED reached the intended assertion after clean compilation. Later unique attempts corrected fixture arithmetic/tolerance, but omitted --test, so their five-file manifests actually executed only the first file. Final acceptance uses the preserved parent five-test and independent two-test runs. The proof retains those limits and helper history. Selected inputs are not a complete transitive graph. Two collector WIP inputs changed after parent focused/noEmit snapshots; the other 26 inputs match. Universal compile has 30 matching inputs and independent review has 42. All 628 saved-source ledger pins match, with 37 unique requirements and both completion flags false.

The separate container collector and its tests remain unfinished WIP. Source research also clarified that zero-size basic shapes keep direct leaf bounds while render-disabled shapes do not extend ancestor bounds. Missing-href image auto sizing remains unsupported; singular descendant aggregation still needs parity confirmation. The source/data interpretation follows [SVG2 bounding boxes](https://www.w3.org/TR/SVG2/coords.html#BoundingBoxes), [shape rendering rules](https://www.w3.org/TR/SVG2/shapes.html#RectElement) and [image placement](https://www.w3.org/TR/SVG2/embedded.html#PlacementOfTheEmbeddedContent).

Full container/clip/mask/text/stroke work, actual drawing/pixels/font/image queries, GUI/screenshots, Electron loading, installed behavior and human acceptance remain open. No account/Keychain/clipboard/OS-input effects, third-party execution, product build/stage, worktree, push or installed/profile change occurred. Restart Electron after a later approved build/install to view eventual drawing changes. The overall goal remains active.

Proof maintenance: accidental embedded runtime binary contents were removed; byte counts and checksums remain. Source bytes and verification artifacts are unchanged. The original unpublished history is retained in the local recovery reference refs/codex/raycast-proof-binary-recovery-20261020-a.

Follow-up: [container geometry bounds](2026-10-20-raycast-svg-container-bounds.md) records the pure data helper built on this layout. Production clipping remains open.
