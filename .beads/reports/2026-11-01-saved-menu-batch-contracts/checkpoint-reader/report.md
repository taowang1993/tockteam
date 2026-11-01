# Saved-Menu Snapshot Checkpoint Reader

The private collector now reads checkpoints up to the writer's existing **512 KiB** limit. A real writer-produced **82,467-byte** checkpoint failed before the fix and passes afterward. The final focused gate passed **5/5**, with zero failures, skips, cancellations, or todos. The 735.324 ms saved-menu restoration issue and the full 37-group / 131-clause objective remain open.

## Change and Scope

The collector previously called the general evidence reader with a 65,536-byte maximum. The writer and encoder already allowed checkpoint records up to 512 KiB. This mismatch rejected valid durable evidence.

The collector-specific `readSnapshotCheckpoint` first uses the existing bounded streaming validator with retention disabled. It then reopens the same file with no-follow and nonblocking flags, verifies all seven identity fields and canonical path, reads at most the selected size plus one byte, compares its digest, and rechecks descriptor and path identity. Every opened descriptor is closed, with read and close failures preserved together.

The general evidence reader retains its 64 KiB cap. The writer, encoder, six stage names, sequence/owner checks, and collector schema are unchanged. Only the import-safe exported reader was exercised; the historical head-pinned collector main was not invoked.

## Verification

All runs used staged Node 24.20.0, arm64, ABI 137, V8 13.6.233.17-node.53, with a clean environment, preserved HOME, no preload hooks, and `--test --test-concurrency=4`. The final selectors were the exact `saved-menu-snapshot-checkpoint-reader-boundaries.test.mjs` and `saved-menu-snapshot-checkpoint-reader.test.mjs` copies under `saved-menu-comparison-checkpoint-reader-boundaries-01.noindex`.

- RED e7026c: 0/1 passed. The behavior-preserving reader extraction still used 64 KiB and rejected the valid 82,467-byte writer record.
- GREEN 51ef89: 1/1 passed using the same positive test after the reader fix.
- Final 5c402c: 5/5 passed. This includes three boundary subtests, their parent, and the positive test: exactly 512 KiB is accepted with matching bytes, digest, and identity; 512 KiB plus one byte and a group-writable 0o620 file are refused unchanged.

These are separate histories: seven test results, six passed and one intended failed result. External checksum preflights passed 11, 11, and 12 pins. The original collector and the unexecuted positive-test draft with its corrected title are preserved.

Each fixture had its expected names, bytes, modes, and ownership checked and a complete removal receipt sealed before the reader operation. All six fixture roots were removed, totaling 1,296,172 file bytes across the three runs. No failure-time scan was used to adopt an unknown partial fixture.

The independent inventory contains **39 files / 212,670 bytes**: 37 leaves across three frozen proof roots and two preserved extras. Root's read-only verifier bb39e5 checked their complete identities, hashes, exact root sets, frozen-manifest links, and byte equality with all nine original tool returns. It independently confirmed all six fixture paths absent. Origin authentication is explicitly separate from these saved evidence checks.

## Review and Limits

Current findings: **0**. Product findings: **0**. One historical private-tooling P2 is fixed: the collector's 64 KiB limit disagreed with the writer's 512 KiB contract. Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. The independent review is preserved at `reviews/checkpoint-reader-review.md`; the progress-plane analysis that identified the mismatch is preserved separately.

This checkpoint validates the raw bounded reader, not collector-main schema acceptance, process custody, progress IPC, a complete mutation witness, the full builder, a large fixture, actual host resources, native addon execution, benchmark clocks, or performance. The two-pass read adds a bounded I/O and hash pass; no latency claim is made.

Next, finish the creator-owned fixture observer and its actual small source/setup lifecycle checks. The separate concrete launch review remains required before the large comparison. Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. Ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 remains 277 entries / 1,057 pins, with full completion flags false.
