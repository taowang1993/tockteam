# Saved-Menu Comparison Harness Review

## Result

**Current confirmed findings: 0. Product findings: 0.** The final harness and its boundary tests are suitable for the bounded private comparison composition exercised here. This is not approval to load the native add-on, create the large fixture, or run performance comparisons.

I applied all three review references: code simplification, security and hardening, and performance optimization.

## Historical Findings

Four confirmed P2 findings were fixed; none remains current. The first three were private test-harness defects caught before the first public-API test run, not product defects. The fourth was reproduced by a boundary RED and fixed in the current harness.

1. **[P2, fixed before first test run] The draft fake native result included an unsupported extra field.** The preserved draft `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-public-api-draft-01.test.mjs` returned an extra `jobCount`, while the native-port wrapper correctly accepts exactly seven own-data fields. That would prevent the fixture from exercising the intended path. The final fake result returns the required fields only.
2. **[P2, fixed before first test run] Draft menu instrumentation replaced callbacks instead of forwarding them.** The same test draft did not faithfully wrap the configured native/open/send/tracking callbacks, so it could miss real controller ownership or side effects in the public menu flow. The final `observeMenuFactory` wraps and forwards the original callbacks while recording each operation.
3. **[P2, fixed before first test run] A disposal exception could skip fixture cleanup.** The same draft's cleanup path could stop at `harness.dispose()` and leave the test fixture behind. The final test collects disposal/close errors and still attempts all owned-menu and receipt-checked fixture cleanup; incomplete setup is preserved and reported rather than deleted without a receipt.
4. **[P2, fixed] A Promise-returning currentness guard could be treated as approval.** In the first harness implementation, `ensureCurrent()`'s return value was ignored and `current()` returned `true`. A fulfilled Promise could therefore pass the currentness check, and a rejected Promise could become unhandled. Boundary RED `6b8eea` reproduced the ignored-guard behavior. The current implementation requires the guard to finish synchronously and return `undefined`, observes ordinary native-Promise rejection with the shared promise observer, fails closed, and exposes the captured rejection through `portRejection`.

## Final Evidence

The current harness is `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness.mjs`, SHA-256 `02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda`. The final public-API test is SHA-256 `2bfad304af76d937bd7e872b1e31ff8f78802f97930720a5c8150e3760cba7e1`; its eight lifecycle boundary tests are SHA-256 `33de9ad5e3da464a446b68128a0d99e8bba10f9a4207726c9b26982d6248d032`.

The frozen run at `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness-cycle-02-green.noindex` records the final harness and test hashes in `frozen.json` (SHA-256 `1fe473abc167b3016b310cc3252ecd37d842103c28cae693f6d377b3552a049b`). Its actual result, `exec-result.json` (SHA-256 `82235c1e363ddd840bb4708c4f67665a536b70643328edf1e1cbe7a0e8a6ea06`), is chunk `3a84bd`, exit 0: **9/9 tests passed**, with no skips or cancellations. External preflight was `952d58`, exit 0; freeze receipt was `175318`, exit 0.

The one public-API test exercised three parity restores and nine rotated measured-case restores over nine synthetic approved installs. It recorded 12 restores, 108 simulated controllers closed, 96 fake sample events, 48 manual-clock reads, and eight fake native-port calls. The 115,356-byte private fixture was reported removed. The eight boundary tests cover malformed inputs, ordering and parity gates, rejected guard Promises, falsy errors, cleanup failures, descriptor ownership during disposal, and the fixed matrix size.

## Limits

This check used private synthetic data and trusted first-party callbacks. The sample reader, clock, measurement observer, and native-port digest implementation were fakes; the “batched-native-four” path did not load the C++ add-on or create worker threads. The test imported the real public catalog and menu APIs, but used a small fixture and simulated native controllers. It did not read host resources, use an actual timing observer, create the full comparison fixture, or measure performance.

Ordinary native-Promise rejections are observed. Altered, proxied, subclassed, or cross-realm Promise shapes are outside this trusted-port contract; this is not a sandbox for arbitrary callbacks. The sampler's kernel spans are diagnostics, not comparable end-to-end timings. In particular, the current comparator measures its final snapshot path while the derived comparators measure their framed batch-hash path. Any later report must use full `wallMs`/event-loop results for comparison and describe native-call spans as wrapper-call measurements, not raw SHA kernel time.

The complete source adaptation, actual resource checks, real comparison observer, actual native implementation/parity, full-size fixture, and threshold evaluation remain separate work and require their own review. The 735.324 ms historical pause, large-launch, performance-gain, and full-goal claims remain unverified.
