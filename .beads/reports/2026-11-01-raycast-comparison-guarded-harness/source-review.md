# Guarded Comparison Harness Review

## Scope And Pins

This is a read-only review of the guarded harness and its frozen pure regression tests. I did not run or import them.

- Harness: `saved-menu-comparison-guarded-harness.mjs`, SHA-256 `a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df` (9,265 bytes)
- Primary test: `saved-menu-comparison-guarded-harness.test.mjs`, SHA-256 `576cbcac6449e372dc7175fcff535f214fcfc296ddf5cb93bb18b48b2dea4f12`
- Regression test: `saved-menu-comparison-guarded-harness-regressions.test.mjs`, SHA-256 `1c4a43ce2037dabfb20e6739c37bc620324ffde49180cae2abf5e327780fdfb4`
- Lifecycle regression: `saved-menu-comparison-guarded-harness-lifecycle.test.mjs`, SHA-256 `3fdd4a2cb181ef577287b7cf8a8ee68ef4f291a9478e55e1cf0af8571064dd7e`
- Dependencies: resources `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28`; deadlines `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21`; promise observer `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d`; sampler `6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392`.

## Findings

**Current findings: 0. Product findings: 0.**

1. **Historical private-tooling P2, fixed:** The original lifecycle predicate rejected directly detected generators but accepted bound generators. Awaiting a bound generator returns its iterator without running its body, so setup or parity could be marked complete, and a case could pass the guarded boundary without running its work. The new regression exercises ordinary and async bound generators in all four lifecycle slots. It reproduced the issue against the prior harness (RED `3ac548`, 0/1), then passed against the prototype check in the current source (GREEN `caf7b1`, 1/1). The final combined suite passed 15/15 (actual `8391af`). The fix rejects both generator prototypes in `lifecycleFunction` at lines 10–12. This is a harness-tooling finding, not a product bug.

## Review

The current implementation checks own data properties before using caller-supplied records, rejects proxies and malformed sample events, and validates the fixed nine-case rotation. The adapter serializes setup, parity and case work; records whether a case returned and passed its following boundary; and preserves the first work failure separately from cleanup failure. Resource sampling follows the stated setup cadence and four sampling stages. Cleanup remains available after a refused work phase and is not blocked by the owner, resource or deadline guards.

The tests cover resource refusal before factory creation, the 128-call setup cadence, all comparator/group sampling stages, deadline refusal, native-Promise rejection observation, swallowed reentry, invalid event shapes, rotation errors, post-case resource failure, owner failure, cleanup failure, and disposal while work is pending. The added lifecycle test verifies rejected bound generators are not invoked and cannot satisfy any lifecycle slot.

All three review perspectives were applied: simplification, security and hardening, and performance. This is a pure injected-port harness check. It does not establish public-harness/fixture integration, actual host-resource sampling, native-addon behavior, host-clock timing, performance gain, or full-goal completion; those gates remain open.
