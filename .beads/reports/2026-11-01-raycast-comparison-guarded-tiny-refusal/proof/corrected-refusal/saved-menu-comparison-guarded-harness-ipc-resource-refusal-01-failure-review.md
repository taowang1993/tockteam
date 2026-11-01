# Guarded Harness IPC Resource-Refusal Failure Review

## Scope and Result

I reviewed the preserved one-shot refusal attempt, its strict read-only failure postflight, the unchanged frozen test, and the exact proposed one-line test correction. I applied the code-simplification, security-and-hardening, and performance-optimization review perspectives. No test, source, freezer, postflight, producer, or application module was executed or imported for this review, and I did not query any actor.

**Classification: one verification assertion failure; zero behavior failures and zero fixture-setup failures. Product findings: 0.** The refusal attempt failed and is not accepted. Its failure exposes a test expectation mismatch, not a product behavior RED. The one-literal corrected test is consistent with the existing protocol, but it has not been run and grants no retry or launch approval.

## Preserved Attempt and Cleanup

The frozen manifest is 39,985 bytes, SHA-256 `6956de62327861b2a5da2df62389f45899bab61e76eb7428e8f14b2dfae639a2`. The original actual test return is tool chunk `926193`, exit code 1, one test failed, no skips, cancellations, todos, warnings, or `session_id`; saved JSON SHA-256 `ef29bdf6258eb1569d03ab4446887091f65c1140fd3f5a14fd1de3e677a59f7b` (11,351 bytes). The failure is the assertion at test line 57: actual persisted stage `worker-before-case`, expected `before-case`.

The strict failure postflight returned exit code 0 (chunk `6bf70c`; saved JSON SHA-256 `c3226b7604855e8f6d84cca2ec2e016b9b54bfd536ad02c02e62919c719a82b9`, 1,325 bytes). It reports one verification assertion failure, zero behavior failures, zero fixture-setup failures, and that assertions after the failing parent assertion did not execute. It rechecked all 44 source copies against their originals, the 131-file source inventory, 46-file package inventory, 14 aliases, 12 package roots, module-format scope, runtime and ledger pins, and clean repository head. It also verified the parent fixture, child fixture, and TMP absences.

The actual output records the expected resource-refusal child path: parity completed, the synthetic before-case check refused at 512 MiB minus one, the original resource error identity matched inside the child, and the child exited 7 with a null signal and no forced stop. One ACK callback retired; the parent drain fulfilled; owned listeners and the TMP directory were removed. The witness was restored with zero descriptors, handles, or pending operations. The child fixture removal was 115,356 bytes and the parent fixture removal was 752 bytes. Because the test callback threw at line 57, the later success-contract event and later parent assertions are absent; the strict failure postflight accounts for this six-event failure shape. This result does not pass the refusal test.

## Diagnosis and Narrow Correction

The correction is justified by the unchanged protocol sources. The worker checkpoint codec defines `worker-before-case` as the allowed persisted stage (`saved-menu-comparison-checkpoints.mjs:13, 106–117`). The progress server prefixes each request stage with `worker-` before writing it (`saved-menu-worker-progress.mjs:103–106`). The refusal test reads the persisted checkpoint and asserts `values[0].stage`; therefore its expected value must be `worker-before-case`.

The new test file `saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs` (7,586 bytes, SHA-256 `8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d`) changes only that literal. The old frozen test `saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs` remains SHA-256 `df922f4d756014f5743641bbf32f46d3d27542121d4965b4e74ee947b4b4b39b`. No assertion was removed or weakened; the corrected file is unexecuted, unfrozen, and not launch-reviewed.

## Findings and Limits

1. **[P2, private verification] Persisted-stage expectation mismatch.** The one-shot test failed because it expected the request-stage label rather than the server's prefixed checkpoint-stage label. The one-literal corrected test appears to repair that mismatch, but the failure remains recorded and the correction is unverified. This is not a product finding.

The previous conditional GO is consumed by the failed attempt. Do not rerun or freeze the corrected test under that authorization. Any future attempt needs a fresh source, caller, and launch review for the corrected file and exact new freezer profile.

The refusal signal, resources, clock, and native-hash counts are synthetic or injected; they do not establish host resource availability, native-addon execution, benchmark timing, or performance gain. The earlier .3.7 checkpoint remains closed; the parent comparison driver, .3.9 work, and full goal remain open. The original test and four original tool returns remain preserved in `work/saved-menu-comparison-guarded-harness-ipc-resource-refusal-01.noindex`.
