# Saved Menu Comparison IPC Launch Review 03

## Decision

**GO for one narrowly scoped adapted-child GREEN attempt only.** Use the new green-only freezer and its exact pinned test selector with the staged Node runtime, only after its source, runtime, repository, ledger, external-helper, and destination-absence checks pass. Run once in the prescribed clean environment. Preserve any failure and stop; do not retry automatically.

This review does not approve the actual comparison harness, fixture builder, native addon, host resource or clock reads, performance measurement, larger fixture, GUI or product integration, or the broader `.3.7`/full-goal work.

## Reviewed Inputs

- Adapted child: `work/saved-menu-comparison-ipc-child.mjs`, SHA-256 `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`.
- Comparison worker: `work/saved-menu-comparison-worker.mjs`, SHA-256 `450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a`.
- Parent test: `work/saved-menu-comparison-ipc.test.mjs`, SHA-256 `88846eaef174f09251ca5f7f0a4dbfd9c09b263b3d56c6ba8eb3b267c12d92a0`.
- Actor fixture: `work/saved-menu-comparison-ipc-fixture.mjs`, SHA-256 `4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6`.
- Contract: `work/saved-menu-comparison-ipc-contract.md`, SHA-256 `c457e196d25af8a8f75c49f5cead013977480ebc0cf8635fdaf66fcadc7c0447`.
- Green-only freezer: `work/freeze-saved-menu-comparison-ipc-green-proof.mjs`, SHA-256 `64d4db79ffbe1c4c301ed047bec81a0c492895e466771156983398dc695a93f8`.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Current Findings

**Current findings: 0. Product findings: 0.** The adapted child and its freezer have not been run. This is a static launch review of the bounded test described below, not evidence that the run passed.

### Historical Finding — Fixed Before This Review

1. **[P2, private IPC fixture] A remembered setup fault could previously be followed by release.** The controlled injected-port regression found that the fixture could release the child after recording a readiness fault. The fixture now checks the remembered fault immediately after readiness validation and before constructing the parent port or sending release (`work/saved-menu-comparison-ipc-fixture.mjs:164-168`). The controlled same-test RED/GREEN pair was `152b08` exit 1 to `0a28a4` exit 0. This is fixed private test infrastructure, not a product finding.

The earlier generic-child baseline is separate: its one actual run (`30c052`, exit 1) failed only because it produced two requests where the new parent test expected nineteen. The child closed normally, its callbacks and owned listeners retired, the private TMP was removed, and the checkpoint fixture was removed against its prior receipt. That expected baseline failure is not a current implementation defect and is not approval to replay it.

## Basis for the Bounded GO

The child keeps the established identity handshake and first-party IPC boundary (`saved-menu-comparison-ipc-child.mjs:20-33, 47-84`). After release it invokes the reviewed worker adapter with nine explicitly synthetic buttons, a no-op parity callback, and fixed synthetic row fields. The adapter runs the established three-rotation dispatcher, emits before-case and after-case requests for each of nine cases, encodes each row through the strict canonical row encoder, then sends one finished request (`saved-menu-comparison-worker.mjs:29-43`; child `:109-146`). Each request awaits the existing client ACK before proceeding. The IPC test checks all nineteen saved checkpoints and ACKs, fixed row order and shape, collector output, and zero mutation during collection (`saved-menu-comparison-ipc.test.mjs:12-67`).

The parent remains the sole checkpoint writer. Its wrapper records each known write before reading the full file identity and content, and the server cannot ACK until that wrapper returns (`saved-menu-comparison-ipc.test.mjs:14-27`). The collector runs only after actor retirement, compares the original pre-ACK identities and receipts, and receives all seven assessment controls as false; the test requires an unevaluated assessment (`:51-67`). Thus the row values and successful transcript prove protocol composition and file handling only. They do not prove parity, actual controller cleanup, actual native timing, or a gain.

The actor fixture retains the previously reviewed close and cleanup order: it captures the newly spawned handle, waits for real close and callbacks, drains the parent, removes only its own listeners, confirms the private TMP is empty, and only then allows receipt-based fixture cleanup (`saved-menu-comparison-ipc-fixture.mjs:73-108, 117-158, 184-242`). The new freezer pins the exact adapted child and all imported reviewed modules, checks the fixed Node runtime, repository state, ledger, external helper and a fresh destination before evaluation, and permits only the exact test selector (`freeze-saved-menu-comparison-ipc-green-proof.mjs:10-100, 101-140`).

For security, I checked identity binding, own-data packet validation, the synchronous callback/boolean send contract, listener ownership, bounded child output, and refusal to infer closure from exit alone. For simplification, the change reuses the existing worker adapter, dispatcher, progress client/server, writer, collector, and actor fixture instead of duplicating their protocols. For performance, the proof is intentionally tiny and synthetic; its fixed `1` timing fields are format data, and no performance comparison was run.

## Remaining Boundaries

The child’s `runParity` is a no-op and its case rows are constructed constants. The mode exercised by the parent test is `saved`; the owner-changed failure mode is not part of this one-case launch decision. The run must therefore be reported only as a tiny actual-IPC composition check with synthetic rows and parent-owned checkpoints. Any assertion failure, refusal, or cleanup uncertainty must be preserved and stop further execution pending review.
