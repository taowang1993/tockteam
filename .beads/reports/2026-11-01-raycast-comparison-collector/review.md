# Saved-Menu Comparison Collector Strict Review

## Scope And Verdict

Applied all three required review references: code simplification, security and hardening, and performance optimization. Current findings: **0**. Product findings: **0**. The strict collector is suitable for the reviewed bounded, read-only transcript collection contract. Its saved GREEN is credible for this scope. This does not close `.3.7` or approve an actual IPC worker, full-size fixture, native code, resource/clock sampling, or performance run.

Reviewed source pins:

- Collector: `work/saved-menu-comparison-collector.mjs`, SHA-256 `af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f`.
- Primary test: `work/saved-menu-comparison-collector.test.mjs`, SHA-256 `aa22604b780ff1c9dea9365ef05bb66176a9473ef4872b8236025306ee0f5ae8`.
- Boundary tests: `work/saved-menu-comparison-collector-boundaries.test.mjs`, SHA-256 `545ebcb62d70acc840006b7ec85360ed04e9315c9ebbc42250d463908fc22b19`.
- Reused read/pin/encode/assessment dependencies: `saved-menu-snapshot-custody-collect.mjs` (`cacea59a…`), `saved-menu-snapshot-custody-prepare.mjs` (`ad7f9a09…`), `saved-menu-snapshot-progress.mjs` (`8e3e4a9b…`), and `saved-menu-comparison-checkpoints.mjs` (`37265a5a…`).
- The saved GREEN root carries the same collector and test hashes as the working copies.

## Correctness And Security

The collector copies exact own-data records and rejects proxies, accessors, non-dense arrays, extra fields, invalid identities, noncanonical checkpoint paths, out-of-order/oversized receipts, and noncanonical file-identity strings before any checkpoint read (`collector.mjs:14-79`). It invokes the existing codec with an empty transcript first to reuse its pure common identity/control/directory validation. It then binds the creator-supplied private directory pin to the protocol root device/inode/UID.

For each admitted receipt, it checks the directory pin before reading and after the read. The reused `readSnapshotCheckpoint` is bounded to 512 KiB, uses no-follow/nonblocking file access, compares prechecked path and descriptor identity, verifies bytes and digest, rechecks path/descriptor identity, and preserves read/close failures. The collector compares the full seven-field identity captured before acknowledgement, receipt length and SHA-256, parses the bytes, checks envelope stage/sequence/owner, and re-encodes to require canonical bytes before handing checkpoints to the semantic codec (`collector.mjs:81-120`). If a read fails and the post-read directory guard also fails, `followedByDirectoryGuard` keeps both errors and sets the original operation error as cause. A failed input validation causes no file reads; a failed read or mismatch exits the loop without attempting later entries.

The output reuses the codec’s frozen assessment and rows and returns the collector’s copied/frozen receipt identities; it retains no read buffers (`collector.mjs:121`). The codec validates the stage and nine-case rotation transcript. Parent controls are separately supplied, and the tested nine-button run passes all controls as false, so it remains unevaluated. Nothing in this module grants write, retry, cleanup, process, PID, actor, or lifecycle authority.

The primary test captures the full file identity inside the synchronous writer, before the server returns its acknowledgement (`collector.test.mjs:20-25`; `saved-menu-worker-progress.mjs:101-109`). After all 19 send callbacks and the client drain complete, it replaces a checkpoint with a new file containing identical bytes. It advances the fixture’s cleanup receipt for this explicit test-owned mutation, proves the bytes and SHA are unchanged but the identity differs, and expects the collector to reject the pre-ack identity mismatch (`collector.test.mjs:34-61`). This is a meaningful check against same-content replacement, not merely a checksum mismatch.

The boundary tests cover frozen copied outputs and no returned buffers, all transcript prefixes, own-data/proxy/accessor validation, directory and protocol identity mismatch, bounds and sequence/path/receipt shape, forged hashes/sizes/identities, validation of the last entry before any read, first-error ordering, and noncanonical bytes with matching forged receipt/current identity (`collector-boundaries.test.mjs:98-368`). In particular, two missing checkpoint paths are parked and the test confirms the first requested `ENOENT` is retained, so the collector does not continue to the second path (`:318-334`).

## Fixture Safety And Saved Results

The test fixture creates a fresh empty `0700` directory, installs the existing mutation witness, and tracks actual writer mutations. Before cleanup it requires drained clients, zero open descriptors/file handles/pending operations, restored bindings, and an unchanged complete receipt. Removal is attempted only against the exact latest receipt; if those prerequisites fail, the fixture is preserved (`saved-menu-comparison-collector-fixture.mjs:46-139`).

The first expanded run `2ecaaa` exited 1 with 12 fixture-stage-filter setup errors; its postflight explicitly classifies it as not a genuine behavior RED. The next `f07578` run exited 1 with seven intended SUT failures and one noncanonical-byte fixture-assumption failure. The corrected `71737e` run exited 1 with 13 tests, six passes, seven SUT failures, and zero fixture setup failures. The final `b14691` run exited 0 with all 13 tests passing and no skip, cancellation, or todo. Its postflight `569284` exited 0, matched 21 source files and copies, and confirmed 13 fixture absences totaling 143,131 bytes. Earlier primary RED `9dd9b7` and GREEN `9471d9` remain separate proof of the original same-byte identity regression.

These are saved receipts reviewed as data; I did not rerun tests or import modules. The frozen source state binds Node 24.20.0, source head `38a078771a8940b945450782ab1c0a9cbf1322f2`, product commit `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, and ledger SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`.

## Remaining Limits

This proof is a tiny real-filesystem fixture with the real synchronous checkpoint writer and controlled in-process client/server. It does not authenticate the origin of the pre-ack identity or the externally supplied controls; later composition must bind those to the parent lifecycle and independently saved tool evidence. The specific simultaneous reader/close failure plus directory-guard failure path is verified by inspection of the error-preserving helper, not fault-injected in this collector suite. No actual IPC, child lifecycle, resource sample, benchmark clock, native addon, full-size fixture, or performance result is established. The broader `.3.7` comparison goal remains open.
