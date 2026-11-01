# Public-API Sampling Pre-Run Review

## Decision

**GO for the exact six-attempt, tiny public-API selector in the frozen candidate.** This approval is limited to the small Node-only contract check. It does not approve a large fixture, native add-on load, resource or real-clock sampling, or a performance run.

## Finding Count

**Current findings: 0.** One historical P2 test-coverage finding was fixed in the frozen candidate before any test execution; it was not a product-source defect.

1. **[P2, fixed before execution] The first candidate did not verify discovery work for the two derived catalogs.** In `d5a9b42f` the discovery-read assertion was scoped to `current-node`, while the source catalog iterator calls `savedMenuSnapshot(id)` for each discovery item. A derived iterator could therefore skip or cache those reads yet still pass the final-batch trace assertions, making the end-to-end comparison cover different work. The correction wraps each of the three catalog iterators and singular snapshot methods, requires the same nine discovery IDs in order, and only enables final sampling after iterator exhaustion. The derived variants also fail if final authentication falls back to singular reads. This was corrected in `be34fcce` before the first test run; the original candidate remains preserved as `saved-menu-comparison-sampling-public-api-draft-02.test.mjs`.

## Current Candidate Review

The frozen candidate preserves discovery for all three comparators and separates it from final authentication. Its six attempts cover success and a second-group sample failure for the original, batched Node, and batched-four-worker-labeled variants. The test checks the 8+1 batch shape, identical published menu content apart from unique generations, zero publication after injected failure, one close per published controller, and clearing submitted job arrays and span arrays. The generated variants are private copies of the pinned sources; the “batched-native-four” case uses the Node SHA-256 stub and does not load native code.

Fixture setup uses nine synthetic approved first-party installs with command bodies that throw if executed. The bounded fixture receipt is captured before the restore attempts and checked before owned cleanup. Runtime open, send, and tracking callbacks throw if reached. Sampling and clock values are test fakes. The microtask observation checks that final authentication and publication remain in one synchronous interval.

The discovery fix is visible at lines 156–181 and its per-attempt assertions at lines 262–264 of the frozen test. The current catalog iterator calls its singular snapshot method during discovery; the unchanged menu restore then performs the final fresh snapshot or batch reads after discovery.

## Pins and Verification

| Input | SHA-256 |
|---|---|
| Frozen public-API test | `be34fccecae0591c5eda6ec711fd12ac75d83bcfd8866fffb88f6d2774f0f091` |
| Frozen manifest | `d6ac5c50c02ba82391fa534679e2bedfbf0a20b681abfb0d85b20214c0163215` |
| `saved-menu-comparison-sampling.mjs` | `6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392` |
| `saved-menu-batch-variant.mjs` | `9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f` |
| `saved-menu-snapshot-port-promises.mjs` | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |
| Pinned `src/user-raycast-install.ts` | `85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010` |
| Pinned `src/user-raycast-catalog.ts` | `6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4` |
| Pinned `src/user-raycast-desktop-menus.ts` | `2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69` |
| Pinned `src/user-raycast-desktop-menu.ts` | `38f44c1da6e5c477958f50733b75e463ccf5d6f57a1cdd0749698474f5499164` |

The frozen test copy matches the candidate hash, and the manifest pins the four test/helper sources and product references above. Review was static; I did not execute the test, import the product modules, call host resource or clock APIs, or load native code. The recorded `dc16c1` result is freeze-only, not test evidence.

All three review references were applied: code simplification, security and hardening, and performance optimization. The small selector is appropriately bounded and does not claim a performance result. Actual catalog integration behavior, host resource/clock behavior, native execution, and large-fixture comparison remain unverified.
