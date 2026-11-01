# Saved-Menu Comparison Collector Primary Review

## Scope And Result

Applied the code-simplification, security-and-hardening, and performance-optimization review references. Current findings: **0**; product findings: **0**. **GO** to continue the already-authorized small, creator-owned checkpoint-file TDD slice. This is not acceptance of the complete collector or approval for IPC, full-size fixtures, native code, resource sampling, clock sampling, or performance measurement.

Reviewed source pins:

- `work/saved-menu-comparison-collector.mjs` — SHA-256 `8556776ccc60a3b3430678080af47707553e5bd4406fcba53badce8cfb505ad0`.
- `work/saved-menu-comparison-collector.test.mjs` — SHA-256 `aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8`.
- Reused `readSnapshotCheckpoint` in `work/saved-menu-snapshot-custody-collect.mjs` — SHA-256 `cacea59a3d3a457b7b0319c0b14bc5ac7736e3012b6bedfe24ba73249c463ac1`.
- Supporting writer/server/fixture/codec: `work/saved-menu-snapshot-progress-writer.mjs` (`438c1f…`), `work/saved-menu-worker-progress.mjs` (`0fcfe9…`), `work/saved-menu-comparison-collector-fixture.mjs` (`d39366…`), and `work/saved-menu-comparison-checkpoints.mjs` (`37265a…`).

## Primary Test And Custody

The test uses the actual synchronous checkpoint writer and progress server with an in-memory client/send callback. For each written checkpoint, the writer callback calls `readSnapshotCheckpoint`, checks the receipt’s byte count and digest, and retains that read’s full identity before returning the receipt; the server constructs its acknowledgement only after the writer returns (`saved-menu-comparison-collector.test.mjs:20-25`, `saved-menu-worker-progress.mjs:101-109`). The test drains all 19 request callbacks before making its controlled replacement (`collector.test.mjs:34-46`).

It writes the first checkpoint’s exact bytes to a new file and renames that file over the original, then captures a new cleanup receipt for this test-owned mutation before invoking the collector. The assertions confirm the replacement preserves the original byte count and SHA-256 while changing file identity, and that the collector throws `TypeError` when it compares the new read with the pre-ack identity (`collector.test.mjs:48-61`). This tests the identity check against a same-content replacement, rather than merely a hash mismatch.

The fixture creates an empty `0700` directory, installs the existing mutation witness, and requires every client to be drained and every descriptor, file handle, and pending operation to be retired before restoring bindings or deleting the fixture. Removal requires the exact latest complete receipt; otherwise the helper preserves and reports the root (`collector-fixture.mjs:46-139`). The saved GREEN run reports 20 files / 11,010 bytes, 62 witnessed mutation events, 85 guard checks, and zero open descriptors or pending operations; cleanup removed the receipted fixture. The RED run also cleaned its receipted fixture and reports zero fixture-setup failures.

## Saved Evidence

- RED `9dd9b7`, exit 1: the intended `Missing expected exception (TypeError)` because the first collector version accepted a same-byte replacement.
- GREEN `9471d9`, exit 0: the same test passes after comparing the newly read full identity with the identity captured before acknowledgement.
- RED postflight `cef215`, exit 0: 20 source files rechecked, one fixture absence verified, 11,008 bytes removed, expected behavior failure recorded.
- GREEN postflight `de0ec4`, exit 0: 20 source files rechecked, one fixture absence verified, 11,010 bytes removed, expected behavior failure cleared.

The frozen manifest binds the 20 source files, original roster helper, Node runtime, source head, product commit, and ledger. Its pre-run `fixtureCreated: false` field describes the state at freeze time; the later test diagnostics record fixture creation and cleanup. I inspected the saved raw execution and postflight receipts and frozen hashes; I did not rerun them.

## Remaining Boundary

This primary seam does not yet validate the full input schema, canonical paths, directory/root identity, bounds, copied/frozen records, canonical checkpoint encoding, or aggregated error handling. Those are explicitly later TDD work, not claims made by this primary test. The test’s `controls` are all false, so it does not grant completion or cleanup authority. The evidence is for a tiny real-filesystem fixture and controlled in-process transport only; no real IPC worker, host resource or clock read, native addon, full-size fixture, or benchmark ran.

The current files are suitable for the next focused small-fixture tests. Broader collector acceptance remains open.
