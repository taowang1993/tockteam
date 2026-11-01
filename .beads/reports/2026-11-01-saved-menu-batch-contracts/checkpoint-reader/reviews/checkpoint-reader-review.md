# Saved Menu Snapshot Checkpoint Reader Review

## Verdict

**Current findings: 0. Product findings: 0.** The focused checkpoint-reader change is sound for its bounded private collector use. The historical tooling finding below is fixed and verified. This review does not establish collector-main, process-custody, host-resource, full-fixture, native-addon, performance, or launch acceptance.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Historical Finding — Fixed

1. **[P2] Collector rejected checkpoints the writer was allowed to persist — fixed.** The old collector passed a 65,536-byte limit for each progress file, while the encoder and writer allowed 512 KiB. A writer-produced 82,467-byte checkpoint therefore failed collection after it had been durably written. The original focused test reproduced this at `work/saved-menu-comparison-checkpoint-reader-cycle-01-red.noindex/exec-result.json` (exit 1); the same test passed after the reader was fixed at `...cycle-01-green.noindex/exec-result.json` (exit 0). The fixture was receipt-checked and removed in both runs. This was a private tooling contract mismatch, not a product-source finding.

## Current Implementation and Evidence

`work/saved-menu-snapshot-custody-collect.mjs` (SHA-256 `cacea59a3d3a457b7b0319c0b14bc5ac7736e3012b6bedfe24ba73249c463ac1`) adds `readSnapshotCheckpoint` at lines 12–41 and uses it for the six fixed checkpoint stages at lines 180–185. It delegates the first bounded streaming read and ownership/mode/canonical-path checks to the existing `checkedFile(path, maximum, false)`, with a checkpoint-specific 512 KiB maximum. It then opens with `O_NOFOLLOW | O_NONBLOCK`, verifies the descriptor identity, reads at most the selected size plus one byte, compares the second-pass digest, and rechecks descriptor/path identity and canonical path before returning the bytes. The descriptor is closed on both success and failure; if both reading and closing fail, the returned `AggregateError` preserves both failures.

This local reader keeps the general evidence reader’s 64 KiB retained-content limit intact while allowing only checkpoint content to use the writer’s existing 512 KiB bound. The bounded extra byte detects growth without an unbounded allocation. The stage names, sequence checks, owner digest, and checkpoint schema remain unchanged. No simplification change is warranted: reusing the existing streaming validator and keeping the larger retained read checkpoint-specific avoids broadening all evidence reads.

The saved focused execution `work/saved-menu-comparison-checkpoint-reader-boundaries-01.noindex/exec-result.json` records exit 0 and 5/5 checks: the writer-produced 82,467-byte checkpoint is read successfully; exactly 512 KiB is accepted with matching bytes, digest, and identity; 512 KiB plus one byte and a group-writable 0o620 file are refused without mutation. All four receipt-sealed fixtures (82,522-byte tree, 524,288-byte file, 524,289-byte file, and 29-byte file) have explicit cleanup records. The frozen manifest pins the collector, both test files, supporting modules, fixture helper, and staged Node runtime; external preflight and freeze receipts are saved alongside it.

## Limits

The reader was verified through its exported function and small, receipt-owned files. The collector’s guarded `main()` was not run. These checks do not validate a complete parent/child custody phase, prove global process absence, sample host resources, execute the full fixture builder, load a native addon, or measure performance. The two-pass bounded read adds an extra small-file I/O and hash pass; no latency claim is made.
