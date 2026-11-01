# Saved-Menu Comparison IPC Launch Review 02

## Scope And Verdict

Applied all three review references: simplification, security hardening, and performance. I reviewed the revised actor fixture, controlled regression, contract, and freezer source as data only; I did not invoke any module, test, freezer, child, or IPC operation.

**GO for one bounded initial expected-red baseline run**, after the freezer and external preflight verify the exact source, runtime, helper, repository, and ledger pins. This approval covers only the single `saved-menu-comparison-ipc.test.mjs` selector at concurrency 4 with the pinned generic child. The expected result is that two generic checkpoints fail the test's nineteen-checkpoint assertion after the child closes normally and callbacks and owned resources retire. It does not approve adapting or running the comparison worker; that child needs a fresh review.

Reviewed current pins:

- Contract: `work/saved-menu-comparison-ipc-contract.md`, SHA-256 `664b2436d47295aa3c2272f4b24ed635f3e678a84f8d9f078da491d3d3a71f00`.
- Actor fixture: `work/saved-menu-comparison-ipc-fixture.mjs`, SHA-256 `4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6`.
- Controlled release-guard regression: `work/saved-menu-comparison-ipc-release-guard.test.mjs`, SHA-256 `f32b8b984bd7423378997f1d78e24450bec31f7ad332dfbb1ddfd2c28766bc88`.
- Baseline child and primary test: `work/saved-menu-comparison-ipc-child.mjs` (`b8a5f178…`) and `work/saved-menu-comparison-ipc.test.mjs` (`88846eae…`), unchanged.
- Future IPC freezer: `work/freeze-saved-menu-comparison-ipc-proof.mjs`, SHA-256 `1210803bae14f672f488280a5b1a56fc12aefa2ae25c50b3d6389a7c15bd3c3a`.

## Corrected Pre-Release Gate

The previous P2 is fixed at `saved-menu-comparison-ipc-fixture.mjs:166`: after readiness and exact listening-identity validation, the actor now throws a remembered fault before constructing the parent port or sending the captured release. This closes the path where a duplicate or malformed readiness message, or a stream error, could be recorded while `ready` was already fulfilled and the child could still be released.

The focused controlled regression freezes and runs the actual actor helper body with injected in-memory spawn, filesystem, and process ports. It queues two valid `listening` messages before the readiness continuation, then asserts the remembered fault rejects the helper, sends no captured release, performs no checkpoint write, and retires only its injected actor, listeners, and temporary directory. The saved controlled RED (`152b08`, exit 1) failed specifically because a release was sent; the unchanged test then passed after the guard (`0a28a4`, exit 0). This is controlled-port evidence, not an actual child or IPC run.

## Initial Baseline Boundaries

The initial child remains the previously reviewed generic IPC child and emits only `before-case` and `after-case`. The primary test checks normal child exit, two progress writes and acknowledgements, and then expects nineteen reads. The intended RED is the assertion at `saved-menu-comparison-ipc.test.mjs:31`, after the actor has reported real close, callback retirement, listener removal, parent drain, and temporary-directory removal. The enclosing fixture then removes the checkpoint root only after the mutation witness is drained and restored, the actor's registered quiescence predicate passes, and removal matches its complete prior receipt.

The freezer pins the corrected actor, unchanged baseline child and primary test, 24 source/review inputs, staged Node 24.20.0, external roster helper, clean repository head, and ledger. It freezes only; no actual IPC or primary test has run. Accept the first run as the intended RED only if the exact read-count assertion is the sole test failure and saved actor/fixture cleanup evidence confirms normal exit, zero forced signals, retired callbacks, removed listeners, and absent owned temporary/checkpoint roots. Any other failure, skipped test, or incomplete cleanup is not the intended RED and must not be accepted as one.

This narrow run proves only that the actual parent/child IPC path and checkpoint writer compose with the generic two-request child, and that the expected-red test teardown is safe. It does not prove the comparison worker, nine-case transcript, owner-change refusal, product harness/parity, controller lifecycle, native add-on, host resource or clock sampling, full-size fixture, or performance. The planned synthetic row values are format-test data. `.3.7`, the 735.324 ms pause, and the full compatibility goal remain open.

## Findings

Historical confirmed findings: **1** private harness P2, fixed by the guard and controlled RED/GREEN. Current findings: **0**. Product findings: **0**. The earlier NO-GO note remains unchanged as historical review; this note releases only the single initial expected-red baseline scope above.
