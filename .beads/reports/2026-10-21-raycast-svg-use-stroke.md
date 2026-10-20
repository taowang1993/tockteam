# macOS Reused SVG Stroke Effects

Source: `3630e31cfd89e809d08b7986dd64f0de2908c408`. Issue: `tockteam-qwzg.8.14.13.6.21`.

Reused SVG shapes carrying a stroke-width hint no longer cause the entire optional icon to disappear. The existing instance cascade resolves each child independently. A child can explicitly inherit fixed-width strokes; an unspecified child keeps ordinary strokes, and explicit resets still win. Intermediate groups and nested uses follow the same rule. No definition or shared gradient is mutated.

The change removes one blanket Walker rejection and uses the existing style, instance, bounds, budget and paint paths. It adds no runtime or implicit subtree override.

## Evidence and Interpretation

SVG2 defines vector-effect as non-inherited with initial none in its [property table](https://www.w3.org/TR/SVG2/coords.html#VectorEffectProperty), and applies ordinary style inheritance in [use shadow trees](https://www.w3.org/TR/SVG2/struct.html#UseElementShadowTree). The [stroke painting rule](https://www.w3.org/TR/SVG2/painting.html#VectorEffects) operates on the shape path. The implemented per-node policy is an inference from those rules, corroborated by Blink's shape-local style check. Static engine links are retained in the proof. A separate intrinsic effect on the use container and live browser interoperability remain unverified.

- Public model/Walker RED failed on the two intended previously rejected inputs before the source change. Native RED independently returned no bitmap for the reused fixed-width shape.
- Final three focused fixtures passed, as did the independent three-fixture run and no-emit type check. Default native execution remains skipped.
- There are 516 model/Walker rows (21 new), 58 presentation rows, and 16 fixed bitmap rows with 21 existing controls. Counts overlap and are not additive.
- All 4096 RGBA bytes of each of the three reused frames equal its directly styled inline equivalent. Pixel samples distinguish fixed width 2 from ordinary width 4 after scaling. The previous 13 native bitmap rows remain exactly equal to the prior checkpoint.
- Defaults, resets, explicit inheritance chains, nested/sibling uses, symbol mapping, user-space gradients, exact/one-short command budgets and transformed dash limits are covered. Parent selected 48 explicit inputs remained unchanged; this is not a full transitive-input inventory.
- Universal arm64/x86_64 binaries target minimum macOS12; only arm64 executed. Owned processes and private noindex roots were retired by their fixture owners. No prior process IDs or removed roots were re-probed.

Exact final command (with `TOCKTEAM_RAYCAST_ARCS_COVERAGE_MODE=run`):

```sh
.stage/node-runtime/bin/node --test --test-concurrency=3 tests/user-raycast-svg-walk-native.test.ts tests/user-raycast-svg-style-native.test.ts tests/user-raycast-svg-arcs-coverage-native.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

All launches used the frozen bounded custody runner; exact argv, artifacts, selected pins and terminal outcomes are embedded in the proof.

## Review and Preview

Total confirmed introduced findings: **0**. Parent and independent reviewer applied all three review references: code simplification, security and hardening, and performance optimization. Candidate fixes before acceptance included symbol-level explicit inheritance, observer typing, and removal of a duplicate vector; no source workaround was added.

![Synthetic Reused Stroke Preview](2026-10-21-raycast-svg-use-stroke.png)

From left to right: explicit inherited fixed width, ordinary width by default, explicit none override. Each frame is native bitmap data enlarged 8x on a dark matte, not an application screenshot. The test uses three fixed first-party straight-line SVG models, the real strict reader/Walker/Sink and an empty font provider. No text, ex units, image nodes, GUI, product Node-API loading, user data, account, clipboard, Keychain or input was used.

The installed app was not changed. A rebuilt version must be installed before restarting Electron shows these source changes. Text/font policy, real menu and guarded Desktop/installed/human checks and the full 37-group goal remain open. Tinycast remains the unchanged pinned behavior reference only. No root build/stage/install or push occurred.

Proof: `.beads/reports/2026-10-21-raycast-svg-use-stroke.json`, 2104839 bytes, SHA-256 `6020cbda779eab3edd55c53a0271c22eafe078592c2ad8dedec60fa2128a09cf`. Full completion flags remain false.
