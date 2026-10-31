# Saved Menu Snapshot Progress Foundation Review

## Result

**Confirmed findings: 0.** The frozen encoder and synchronous checkpoint writer are internally consistent with the bounded private-progress role described in the plan. This is a source and saved-receipt review, not launch approval for the larger fixture, addon, or timing run.

## Reviewed files and pins

- `saved-menu-snapshot-progress.mjs` — `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`
- `saved-menu-snapshot-progress-writer.mjs` — `ea1d4b3f6301a11b3e21cbae5425a7e072ca9eb84fe84e78b09668851d8a3a12`
- `saved-menu-snapshot-progress.test.mjs` — `901d38615234a4ef288255fc736c8ce410a8afbf9e7a9789fb01f4fb59139d1a`
- `saved-menu-snapshot-progress-encoding-boundaries.test.mjs` — `df13ee34ff9aeb2ab83280adcfa7b16a92fe681eeebd93fdb4efe72e6ebb86e4`
- `saved-menu-snapshot-progress-writer.test.mjs` — `64ce2347ca7785cf590d976703ca1e8e433c711799ab5ff5f0d3773f738f5d85`
- `saved-menu-snapshot-progress-writer-errors.test.mjs` — `a478584fb953b13e589e4a0212f2819c7568fa95cb87cb9c6f77d2e80f4e9ce3`
- `saved-menu-snapshot-progress-writer-boundaries.test.mjs` — `d29edbc9b1c26423033426b3d9bbebe4919e7104f48401e435633461ff54b7fe`

## Source review

The encoder copies only own data properties from non-proxy plain records into null-prototype records before JSON serialization. It rejects accessors, symbols, proxies, nested/non-scalar values, malformed outer fields, UTF-8 byte-length, key, stage, digest, and range bounds, and caps metadata at 48 fields, strings at 4096 UTF-8 bytes, keys at 64 characters, stages at 80 characters, sequences at 0–127, and encoded output at 512 KiB. Serialization is pure and returns copied `Buffer` bytes; no file or process authority is introduced.

The writer binds to a caller-supplied canonical absolute directory, its device/inode/uid, owner uid/mode, and the exact `owner.json` identity and bytes. It rechecks the private directory and owner before and after each write, uses fixed zero-padded names with exclusive creation and mode 0600, writes and fsyncs before closing, then returns a frozen receipt. It has no cleanup operation. Once an I/O or ownership guard fails, it latches and refuses later I/O; validation failures before I/O leave it usable. If write/fsync and close both fail, both errors are preserved in order with `AggregateError`.

## Saved verification reviewed

- Encoder boundary receipt `work/saved-menu-progress-encoding-coverage-01.noindex/exec-result.json`: 8/8 passed; separate initial binary-argument test also passed.
- Writer failure latch: preserved RED `9b33e3` (exit 1), then GREEN `7e3db4` (exit 0).
- Error retention: preserved RED `27da3c` (exit 1), then GREEN `a3e631` (exit 0), including actual descriptor close before the injected close error.
- Current combined writer/encoder receipt `work/saved-menu-progress-coverage-01.noindex/exec-result.json`: 13/13 passed, with no failures, skips, or cancellations. Its five private-fixture cleanup diagnostics report removal success. The new boundary coverage exercises 128 exclusive successful records and refusal at 129, preserves an existing sequence-000 file after `EEXIST`, and refuses a changed `owner.json` without writing.

These are preserved receipts; I did not execute tests or source modules during this review.

## Remaining coverage and launch limits

- `rootGuard()` and `readOwner()` are source-reviewed, but the current suite does not exercise replacement of the checkpoint directory itself, a symlinked/replaced owner path, or altered root mode/device/inode. The owner rewrite case covers changed owner bytes/identity, not every root-identity failure branch.
- The close-failure case closes the real descriptor before throwing; it does not characterize an operating-system close error that leaves descriptor state uncertain. The writer correctly latches and reports the injected error, but that mock is not a general proof of descriptor behavior under every OS error.
- The writer fsyncs each checkpoint file, but the tests do not cover machine/power-loss durability or parent-directory fsync. The present proof supports bounded process-progress writes and refusal semantics, not a broader filesystem crash-consistency claim.
- The writer is synchronous and calls `fsyncSync`; any later benchmark integration must apply equivalent checkpoint work to all comparators and include it in end-to-end wall timing as required by the plan.
- No experiment driver, actual child custody, interruption during public catalog/state setup, large fixture, native addon load, or performance sample was reviewed or run here. The associated launch and custody reviews remain separate gates.

## Review references applied

- **Code simplification:** the split keeps encoding pure and puts bounded filesystem ownership in a small writer; the separate concepts are justified by their different authority. No broader refactor is recommended from these files.
- **Security and hardening:** input records are getter/proxy-free, scalar and size bounded; writes are exclusive and tied to the creator's directory and owner file; cleanup remains outside the writer. Abuse by a concurrently mutating same-uid process was not tested and is not claimed impossible.
- **Performance optimization:** synchronous fsync can block the event loop, so progress writes must remain outside individual hash-call timings and equivalent checkpoint overhead must be included in end-to-end comparisons. No performance claim is made by these unit receipts.
