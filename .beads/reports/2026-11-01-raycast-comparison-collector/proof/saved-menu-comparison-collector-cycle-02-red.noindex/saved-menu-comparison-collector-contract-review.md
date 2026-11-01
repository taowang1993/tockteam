# Saved-Menu Comparison Collector Contract Review

## Decision

Applied the code-simplification, security-and-hardening, and performance-optimization review references. **GO** for implementing the pure checkpoint collector and small, creator-owned checkpoint-file tests within the stated boundary. Current confirmed findings: **0**; product findings: **0**. This is not GO for an IPC worker, full fixture, native addon, resource or clock sampling, benchmark, or broader launch.

The narrow design reuses the strict codec and the existing no-follow checkpoint reader, captures each original file identity before its writer acknowledgement, and rechecks only those receipts later. It avoids a second schema validator, directory inventory, or new cleanup mechanism. The collector must remain read-only and must never infer ownership from a post-write scan.

## Source Basis

- `work/saved-menu-comparison-checkpoints.mjs` — SHA-256 `37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5`; the current pure codec validates the exact identity, controls, checkpoint sequence/stages, canonical rows, receipts, and assessment gate (`:83-143`).
- `work/saved-menu-snapshot-custody-collect.mjs` — SHA-256 `cacea59a3d3a457b7b0319c0b14bc5ac7736e3012b6bedfe24ba73249c463ac1`; its exported `readSnapshotCheckpoint` uses bounded no-follow reads and returns the seven-field identity plus bytes and SHA (`:12-42`). Its guarded CLI is separate; importing this export does not authorize or run the old collection flow.
- `work/saved-menu-snapshot-progress-writer.mjs` — SHA-256 `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`; the writer uses exclusive `0600` checkpoints, synchronizes/closes descriptors, checks the owner/root around writes, and returns the four-field receipt (`:41-80`).
- `work/saved-menu-worker-progress-regression-01.noindex/saved-menu-worker-progress-writer.test.mjs` — SHA-256 `8c830818373e2daebd2390a399e8a40ba04097c411a3cbf63e54d5e134a4fff0`; its real-writer wrapper reads and validates a checkpoint before returning the receipt to the server (`:153-185`). Extend that existing pre-ACK point to retain the original full identity.
- `work/saved-menu-snapshot-custody-prepare.mjs` — SHA-256 `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b`; `directoryPin` provides the current canonical path/device/inode/owner/mode check (`:68-75`).
- `work/saved-menu-snapshot-lifecycle.mjs` — SHA-256 `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb`; actor stop, fixture removal, and checkpoint failure ordering remain separately owned (`:56-79`).

## Required Collector Contract

1. Validate the exact six own-data inputs and all nested records before any filesystem access. Reject proxies/accessors, holes, extra keys, noncanonical paths, invalid identity fields, receipts outside the 19-request/512-KiB bounds, and file identities that are not bounded decimal strings. Copy and freeze values before using them.
2. Prevalidate identity, directory, button count, controls, and an empty checkpoint list through `assessComparisonWorkerCheckpoints`. Require the creator-supplied `directoryIdentity` to match the canonical directory and the worker root identity; require the private `0700` root. Compare numeric creator fields with the protocol’s string fields explicitly.
3. For each recorded entry only, require `receipt.path` to equal the exact padded checkpoint path for its sequence. Pin the directory before and after each read. Call the existing `readSnapshotCheckpoint` export; compare its full seven-field identity to the identity captured before acknowledgement, require exact `0600` file mode, owner UID, size, receipt byte count, and digest, and stop immediately on any mismatch. Do not list the directory or adopt an unrecorded file.
4. Parse the returned bytes and re-encode the checkpoint with the existing encoder; require byte-for-byte equality before constructing codec input. Then call the strict codec once with the validated receipts and the separately supplied controls. Return copied/frozen observations without retaining buffers. A valid incomplete prefix stays unevaluated; malformed input or a read mismatch must not reach assessment or trigger later reads.
5. Preserve reader, close, and directory-guard failures. If cleanup/guard errors coincide with the original read error, retain both with the original as cause; do not replace it with a later check failure. The collector has no write, retry, cleanup, PID-query, or actor-stop authority.

The key trust condition is temporal: the seven-field identity must be captured from the successful no-follow read inside the parent writer path **before that receipt is acknowledged**. A collector cannot prove that timing from an arbitrary caller-provided array. The later collector read detects same-byte replacement by comparing the original full identity, size, and digest; it does not authenticate the origin of the original capture or prove that a file was never transiently changed and restored. Keep those claims with the parent’s independently authenticated lifecycle and mutation-witness evidence.

## Focused Test Scope

Use only a fresh, small creator-owned `0700` directory, the existing writer, in-memory progress client/server with synthetic identities, and the existing mutation-witness/receipt cleanup helper. Capture each successful receipt and its original full identity before the test client acknowledges it. Include a valid partial transcript and a nine-button transcript that remains unevaluated. Add a same-bytes replacement after the pre-ACK capture and assert that the collector refuses it before assessment; also cover wrong mode/owner, symlink or path mismatch, digest/size mismatch, malformed later entries rejected before the first read, and no later reads after an actual read mismatch. On each failure, settle the controlled send callback and drain/restore the witness before removing only the exact receipted fixture. Preserve unreceipted or unknown entries.

Do not use the old custody collector’s main path, six lifecycle checkpoints, three-phase custody run, or old process handles. The tests should demonstrate only this new collector’s bounded read-and-validate seam. No actual child/IPC, native code, host resource, clock, full-size fixture, or performance claim is needed for this step.

## Remaining Gates

The collector’s `controls` must come from the separately validated parent lifecycle; worker-authored fields cannot certify source integrity, actor retirement, fixture removal, or result persistence. The collector and its tiny file tests do not close the worker/dispatcher/collector composition or the broader `.3.7` goal. Actual worker integration, lifecycle/cleanup proof, and any future native or timing work require their own review.

No implementation or test was executed for this architecture review.
