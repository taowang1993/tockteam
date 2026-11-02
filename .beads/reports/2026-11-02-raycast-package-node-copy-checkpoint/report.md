# Private Tree Copy Checkpoint

The filesystem copy adapter now works with the authenticated tree verifier. All **32 focused checks across four exact files passed**, including a real private Mac filesystem fixture. This checkpoint prepares packaging; Task `tockteam-qwzg.10.5.12.11` and the full macOS compatibility objective remain incomplete.

The adapter creates new working directories with mode 0700, keeps at most 64 active directory cursors, and applies each authenticated final mode after its children finish. It reuses the accepted 64 KiB bounded file-copy routine and the bounded literal-link resolver. It checks source and destination ownership and identities, creates outputs exclusively, closes descriptors, syncs completed directories and their base, and stops permanently after any failure. It preserves partial output and performs no retries or removal.

The adapter also seals creation-time destination metadata using bounded per-directory hash accumulators. The independent destination verifier must hash every copied file and match that seal, then complete its name, mode, link and post-read checks. The seal detects a same-content inode replacement between creation and verification. All adapter results remain provisional; the seal itself does not claim destination file bytes were read.

## Verification

The final actual run was tool `9bfbf6`, at clean main `c4f7195923203d2669f7c521b9ac797b0a8aa8c1`. Its complete command, clean environment, pinned inputs, stdout, stderr and actual exit 0 are in `launcher-package-node-copy-aggregate-01.json`. Staged Node 24.20.0 ran with `--test --test-reporter=tap --test-concurrency=4 --test-timeout=30000` and these exact selectors:

- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-copy-01.test.mjs`
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-copy-boundaries-01.test.mjs`
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-copy-protocol-01.test.mjs`
- `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-copy-real-io-01.test.mjs`

There were zero failures, skips or cancellations. The real fixture had eight source and eight destination entries: three files totaling 65,542 bytes, three directories including read-only modes, and two literal links. It exercised an actual 65,539-byte file, an empty executable-mode file, `lchmodSync`, both post-read checks, and full destination hashing. The creation and independently measured metadata digests matched. Source identities remained unchanged. All 19 known private nodes were authenticated before cleanup and removed; zero open file or directory handles remained. The retired fixture is not queried again.

The fixture's copy took **35.43 ms**. That number covers eight entries only and does not predict the 292,383-entry stage's cost.

Five meaningful red/green cycles preserve identical test bytes and full identities within each pair: missing directory copy (1 check), missing file copy (2), missing link copy (3), four failure/durability corrections (30), and missing creation metadata seal (31). Frozen implementations, tests and all 12 original run records are adjacent. The initial 30-check boundary run had four real implementation failures plus a test diagnostic that did not traverse `AggregateError.errors`. That diagnostic was corrected; the next unchanged-implementation run reproduced exactly the four real failures. The original failure and test bytes are preserved.

## Confirmed Findings

**Four pre-final adapter findings were confirmed and fixed; zero remain.** No product-source defect is claimed.

1. **P2 — Special directory permission bits reached output creation before rejection.** Affected `launcher-package-node-copy-01.mjs`: the full mode policy now rejects special bits before creation. Corrected RED `red-05` and GREEN `green-04` verify the behavior.
2. **P2 — A created root could be reported as absent after a close failure.** The adapter now records successful root creation immediately after `mkdir`. The same RED/GREEN pair proves truthful preservation receipts.
3. **P2 — An unknown parent could finalize an active private directory before rejection.** The adapter now requires a known active true-directory parent before advancing. The same RED/GREEN pair proves no early mode change.
4. **P2 — Completion omitted syncing the base containing the new root entry.** The adapter now opens, verifies, syncs and closes that pinned base before completion. The same RED/GREEN pair and actual filesystem fixture pass.

Root and an independent strong review applied the simplification, security and performance references to the actual source, tests and run records. Final review found zero current issues. This change contains verification-tool artifacts only; no product TypeScript, UI or build changed, so no product typecheck, build or visual rerun was needed.

## Remaining Gates

Actual packaging still needs full-stage copy cost admission, complete offline dependency/toolchain integrity, and the concrete receipt-chained phase protocol. The original saved graph audit proves bounded containment and absence of cycles; neither it nor this copy adapter proves arbitrary target existence or usability. A complete authenticated namespace is required for link lookup.

This tooling guards ordinary drift and is not an atomic filesystem or a same-user sandbox. Actual package execution requires the separately pinned Root and strong-review GO specified by Task 11. No shared source or stage mutation, package owner/GO, dependency acquisition, builder, signing, app, native or installed run occurred here. The original 37 requirement groups, 131 clauses, three explicit exclusions and approved extras remain the objective.
