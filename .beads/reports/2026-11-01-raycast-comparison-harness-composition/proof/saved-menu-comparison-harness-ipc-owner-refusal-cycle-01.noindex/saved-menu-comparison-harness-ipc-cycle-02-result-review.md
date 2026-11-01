# Saved Menu Comparison Harness IPC Cycle 02 Result Review

## Scope and Conclusion

This is a read-only review of the one completed positive public-harness IPC attempt. I inspected the exact 42-file proof root `work/saved-menu-comparison-harness-ipc-cycle-02-green.noindex`, its frozen manifest (31,992 bytes, SHA-256 `593781723693a16e71ce85925d00721e4c158a1117d328689c125b7089800664`), the four saved native tool returns, and the postflight result. I applied the code-simplification, security-and-hardening, and performance-optimization review references. I did not rerun any producer, test, freezer, package, or postflight program and did not query any actor.

**Current confirmed findings: 0. Product findings: 0.** This run provides finite positive evidence for the pinned child, Node runtime, public fixture, and nineteen-checkpoint protocol. It does not complete .3.7 or the larger comparison goal.

## Frozen Files and Terminal Results

The root contains 35 frozen source/contract/review inputs, `frozen.json`, two checksum manifests, and four separate original result objects. Its local manifest has 36 entries (35 inputs plus the frozen manifest); the external manifest has 178 entries. The saved external checksum result reports all 214 combined entries passing. Each of the four saved native result objects has `exit_code: 0` and no session field: freezer `freeze-exec-result.json` (SHA-256 `3b013325d2fcf33d869230999bc8918405776241fe34786d86baf168b3746a4a`), checksum `external-preflight-exec-result.json` (`761fad38b29cf2e0a9962ba1e1d5525b59a8371d1929fe2e82d9c10bde114167`), test `exec-result.json` (`1840d8c4a5637f8254a47dc2d219acdb5785ce98936f1ba2c0f0ce5fcfb87812`), and postflight `source-postflight-exec-result.json` (`8039ee1f4216c861013271aea019a01123042813dbd2bb94368f687796dd5c55`). The frozen snapshot's `executionStateAtFreeze: "Not yet invoked"` is correctly separate from the later actual test return.

The test return is one test passed, with zero failures, skips, cancellations, todos, warnings, or stderr. Its child-output record reports success, nineteen acknowledged checkpoints ending at sequence 18, nineteen progress callbacks, two control callbacks, settled drain, no failure report, and no cleanup-failure reports. The parent cleanup record reports actual child close with exit 0 and no signal, no forced stop, retired callbacks, fulfilled parent drain, removed owned listeners, and empty private TMP removed. The child fixture was removed against its prior complete receipt (115,356 bytes); the separate parent fixture was removed against its prior receipt (11,054 bytes). The child witness reports no failure, restored bindings, and zero open descriptors, file handles, or pending operations. The postflight records all 35 source originals/copies and dependency pins matching, the pinned runtime/ledger/clean source head unchanged, and the expected parent-fixture, child-fixture, and TMP absences.

## Public Harness and Assessment Scope

The actual ESM loader and public setup succeeded in this specific pinned Node v24.20.0 run, resolving the earlier URL-shaped read boundary for this runtime and fixture. The public factory completed three parity cases and nine cases, twelve restores, and 108 simulated controller closes. The test also records 96 sample events, 48 manual clock reads, and eight fake native-hash calls. The reported seven parent assessment controls remain false and the collector returns an unevaluated assessment with `materialGain: null`.

This verifies the actual public setup and IPC path for this one pinned run. It does not establish general URL-realm compatibility, complete runtime dependency closure, package-origin authentication, or protection against arbitrary same-UID activity. The clock values and native-hash observations are simulated; no actual addon, host-resource sampling, elapsed-time comparison, or performance gain was measured. The actual positive case also does not exercise the owner-refusal mode; that proof remains required before .3.7 can close.

## Historical Result Classification

1. **Private tooling P2 — Fixed before this run.** A superseded child drain catch could replace the earlier owner-refusal exit code with 9. The current child preserves an already-recorded failure code; the issue was not run as a behavioral RED.
2. **Earlier setup failure — Not a product behavior RED.** Attempt `7c0b14` stopped during Node's ESM source read when the witness received a file URL. It produced no public rows or ACKs and had its own completed cleanup. The separate controlled URL-helper RED/GREEN used fake ports. The present successful run reaches public setup on its pinned runtime; the older attempt remains separately classified.
3. **Synthetic baseline — Not a public-harness result.** `904c28` used the generic child and failed the later 7/9 row oracle after checkpoint ACKs. It is not the result of the current public adapter and is not a product failure.

## Review Perspectives and Limits

The positive path reuses the existing worker, progress protocol, checkpoint reader, and assessment modules; the evidence matches the stated narrow contract without adding another validation path. The security evidence is grounded in source pins, pre-ACK readback, complete known receipts, actual close/callback/drain observations, and conservative cleanup. Saved result bytes and checksums do not independently prove tool origin or create live custody authority; those remain separate audit concerns. Test duration is not a performance measurement. The full 64-item fixture, native addon, host-resource/benchmark gates, owner-refusal composition, parent driver, .3.7 closure, and full comparison goal remain open.
