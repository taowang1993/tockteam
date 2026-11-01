# Public-API Sampling Discovery Review Addendum

## Result

**Current findings: 0.** The two historical findings below were test-harness issues and are fixed in the current frozen candidate. **GO for the small six-attempt selector only**, after the parent’s external hash checks. This is not approval for actual host-resource or clock sampling, native code, large fixtures, or a timing comparison.

## Historical Findings

1. **[P2, fixed before the first run] Discovery reads were not asserted for the derived catalogs.** The initial `d5a9b42f` candidate checked the nine unsampled reads only for `current-node`, even though `iterateSavedMenuSnapshots()` calls each catalog’s `savedMenuSnapshot(id)` during discovery. A derived implementation could have skipped or cached those reads and still passed the batch/final checks. In `be34fcce`, the test wraps all three catalog iterators and singular reads, checks the same nine expected IDs for each comparator, and rejects singular reads during derived final authentication. This was fixed before that candidate’s first test execution; it did not identify a product-source defect.

2. **[P2, fixed after the diagnostic run] The baseline omitted the legacy slot from its expected discovery-read list.** The test initially derived its expected reads from yielded discovery entries, but the real iterator first probes `legacy` and then omits it because it has no snapshot. The assertion therefore expected the first yielded install ID and failed when the actual first read was `legacy`. The current candidate separately records the full original discovery traversal, including `legacy` with an undefined snapshot, then requires each comparator’s discovery read sequence to equal `['legacy', ...nineInstallIds]`. Only the nine button-bearing IDs are passed to final sampling. This was a harness expectation error, not a product defect.

The first attempt (`0e3baa…`, exit 1) failed before completing the six attempts, and its earliest assertion obscured the captured failure. The diagnostic run (`25d2be…`, exit 1) exposed the `legacy` mismatch; it also records exact fixture cleanup. These are preserved failures, not new behavior REDs. The current corrected candidate was frozen but had **not** been executed when reviewed.

## Current Candidate

The frozen test records the original catalog’s full discovery IDs and snapshot-presence shape before installing wrappers. During each comparator attempt it wraps that comparator’s own iterator and singular snapshot method, enforces all ten discovery reads in order, and only enables final sampling after full iterator exhaustion. The two derived variants reject singular final reads and must use their final batch API. The current diff also adds bounded after-attempt diagnostics before the existing assertions, so a future failure exposes the captured error without weakening the assertions.

The candidate remains limited to six tiny public restore attempts over nine synthetic approved installs. Command bodies throw if executed; open, send, and tracking callbacks throw if reached. The clock and resource sampler use fakes, and the `batched-native-four` comparator uses the Node SHA-256 stub. It does not load a native add-on or claim performance evidence. The synthetic fixture is bounded and cleaned only after its exact receipt matches.

## Pins and Verification State

| Input | SHA-256 |
|---|---|
| Corrected frozen test | `c8292bde4b7d78f46b1feef47ea2f3b566f8d6a284cf6aa1450d0d9e80a84cc9` |
| Frozen manifest | `d977c1f4b6084f9e694629eb56e3ac63a2946dbab4a38ce759f635eeedbbc8a6` |
| Earlier pre-run review | `38281b0ca1156ac8f4c0c13e2b9b61d87d1fdc3bc9656a0e0457d2566b2feb87` |
| Diagnostic run result | `25d2bedfd2f3179ed420c4115e2c9e7cf5ff64160baedb9d2d35c0f8e715bff3` |
| First run result | `0e3baa9bacda5bc8ff8654fcd103c34226f67c841418b4da724753a4988930ee` |
| `saved-menu-comparison-sampling.mjs` | `6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392` |
| `saved-menu-batch-variant.mjs` | `9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f` |
| `saved-menu-snapshot-port-promises.mjs` | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |

The frozen copy matches the corrected test hash. Review was static; I did not execute tests, product imports, host-resource or clock APIs, native code, or fixture operations. All three review references were applied: code simplification, security and hardening, and performance optimization.
