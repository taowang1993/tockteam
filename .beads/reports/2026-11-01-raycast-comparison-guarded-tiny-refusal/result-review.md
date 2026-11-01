# Guarded Tiny Resource-Refusal Result Review

## Verdict

Current findings: **0**. Product findings: **0**. One historical private-tooling P2 is resolved: the prior refusal test expected the wrong persisted checkpoint stage. The corrected test passed once and exercised all its assertions.

This accepts only the corrected, pinned resource-refusal characterization. It does not close task .3.9 or the parent comparison work. Final audit, publication, and commit/export remain pending; the broader host-resource, native-addon, full-size, and performance gates remain open.

## Reviewed Evidence

The run used the fresh `saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.noindex` root. Its frozen manifest records 49 source copies. The final proof root has 56 leaves: those sources and manifests plus four original tool-return objects.

- Freeze: chunk `561a44`, exit 0; frozen manifest SHA-256 `ba0a35b38e3b186b032dc8a0e1c5f0806334f058833bda5e6e856ac724e18b1f`.
- External checksum verification: chunk `b62f7f`, exit 0, 228 checks passed (50 local and 178 external entries).
- Corrected test: chunk `514cb3`, exit 0, 1 passed, 0 failed, skipped, cancelled, or todo.
- Read-only postflight: chunk `bbf003`, exit 0. It matched the 49 source originals and copies, the admitted source/package inventories, runtime, ledger, clean repository state, and the three expected fixture/TMP absences.
- The saved native return objects are the freeze, external-check, test, and postflight results. Their preserved hashes are respectively `192ba655359bb22fe77a2eb46ad8a88ec3e89b5ddcbba9f6a04c82086ef1095b`, `be162b143b89e1f85a53e1bf7d3b3619eb7b95c16367dd93168f255e8d460241`, `de72276cd572455230ab70ef32d009b0b5223e650684de92a4749dda56115cbf`, and `7d072f9136d102b7e5734135c7404b11c6e45746cd0958a68ae79dda69cd4ec2`.

The reviewed test is [saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs), SHA-256 `8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d`. The success-only postflight used for this passing run is [saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-postflight.txt](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-postflight.txt), SHA-256 `061c6a7aa0a9a806fdf505ca876b2cc3187634b41c2175feb080556bf8a8fffe`.

## Historical Test-Oracle Finding

1. **[P2, fixed; private tooling] Wrong persisted-stage expectation.** The earlier refusal run `926193` failed at the assertion comparing the persisted checkpoint stage to `before-case`; later assertions did not run. The server persists the worker-prefixed stage `worker-before-case`. The corrected test changes that expected literal at line 57 and passed the same refusal path. The test contract now matches the existing server protocol. The prior failed run and its postflight remain preserved; this was not a product failure or a producer RED/GREEN cycle.

A separate caller-preflight source-generation attempt had a syntax error before its bootstrap or checks; the corrected preflight later passed before this test. That preparation error is not a test or product failure.

## Review Perspectives

- **Simplification:** The refusal test uses the existing writer, checkpoint reader, collector, and parent fixture path. It does not duplicate checkpoint parsing or cleanup logic.
- **Security and hardening:** The parent records the actual checkpoint receipt and identity before acknowledging it. The child checks the original refusal error locally; the parent verifies bounded report encoding, callback retirement, and cleanup against complete prior receipts. This result does not give saved IDs or hashes authority to adopt or delete files.
- **Performance:** This is a refusal-path characterization, not a throughput or timing comparison. The observed clock and resource inputs are synthetic, and no performance gain is claimed.

## Refusal and Cleanup Observations

The public harness completed parity for all three comparators. Each restored nine buttons and closed nine simulated controllers. The resource guard then refused the first `before-case` boundary when synthetic free memory was one byte below the 512 MiB floor. The child persisted and received one checkpoint acknowledgement before refusal; the stored stage is `worker-before-case`, while the guard’s local failed stage is `before-case`. No case body, after-case checkpoint, finished checkpoint, or completed row followed.

The child exited with code 7 and no signal or forced stop, as expected for this refusal. The parent observed one checkpoint delivery and callback, a fulfilled drain, retired control callbacks/listeners, and no continuation. Inside the child, the original resource error identity was checked. The transported failure report was bounded, canonical base64, and SHA-256 checked. The collector returned zero rows, zero completed cases, and an unevaluated assessment; the test also confirmed that collection caused no witness mutation.

The synthetic resource record count was 41: 40 passed and the first failed at `before-case`. This matches the asserted cadence formula `30 + floor(setupCurrentnessCalls / 128)` with 1,505 setup currentness calls. The refusal path recorded 24 sample events and 12 injected kernel-clock reads. Disposal left resource, clock, and owner-check counters unchanged.

Cleanup was verified against the pre-existing complete receipts. The child fixture (115,356 bytes), parent fixture (753 bytes), and private TMP root were removed after child close, callback/drain/listener retirement, and fixture disposal. The witness reported restored hooks, zero descriptors, zero file handles, and zero pending operations; open menus were zero. Postflight confirmed the expected three absences.

## Scope and Limits

This run exercised the actual pinned public harness setup and parity path, plus a controlled synthetic resource refusal under the pinned Node/runtime and admitted source/package set. The resource reader, observation clock, and native-call accounting are synthetic. The fixed observer values remain 7/9. The test explicitly reports no actual native addon, host-resource read, benchmark clock, or performance measurement; all seven assessment controls remain false and material gain remains null.

Saved hashes and receipts establish the recorded run’s consistency, not independent origin authentication or general cleanup authority. This result does not establish broader runtime/module closure, other Node URL realms, real resource conditions, full-size behavior, or benchmark performance. The previous accepted positive run remains separate; the original failed refusal result remains preserved.

