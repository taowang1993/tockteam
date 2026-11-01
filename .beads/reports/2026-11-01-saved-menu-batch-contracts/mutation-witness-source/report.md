# Saved-Menu Fixture Observer: Source Stage

The private observer now records a small source create/remove/replace lifecycle. The unchanged lifecycle test went from the genuine stub RED **0/1** to **1/1**; the final focused gate passed **5/5**, with zero failures, skips, cancellations, or todos. This is the synchronous source stage. The complete setup observer, 735.324 ms restoration issue, and full 37-group / 131-clause goal remain open.

## Implemented Behavior

Installation requires the caller-created empty, canonical 0700 root and its exact creator identity. The observer records successful exclusive creates, expected bytes and hashes, full file identities, and exact child sets. Later captures compare the original receipt against existing records; a scan cannot grant creation ownership.

The test uses both a UTF-8 string write at 0600 and a Buffer write at 0700. The pinned Node implementation routes Buffer path writes through JavaScript open/close while its string fast path bypasses them. The observer handles both without counting a created file twice. It records v1 before capture, verifies and removes the issued source receipt, and recreates v2 with new content.

Read descriptors are tracked without granting creation ownership. Known closes remain possible after failure. Final sealing requires the latest complete root receipt, zero open resources, and exact hook ownership; it restores all selected bindings before subsequent reads. The final boundary test independently checks all 16 default-object and live ESM bindings.

The source-stage module bounds entries at 100,000, mutation events at 1,000,000, open descriptors at 128, individual files at 16 MiB, live file bytes at 5 GiB, paths at 4,096 characters, and depth at 24. The large limits were reviewed statically; this tiny test does not exercise them.

## Actual Verification

The exact selectors used staged Node 24.20.0, arm64, ABI 137, V8 13.6.233.17-node.53, a clean environment with HOME preserved and no preloads, and `--test --test-concurrency=4`.

- RED 302adb: 0/1. The stub reported zero live source files before capture.
- GREEN 325a3f: 1/1 using the same lifecycle test, SHA-256 51edfbf6.
- Final 25f9a5: 5/5 using that unchanged test plus three boundary subtests and their parent. The boundaries preserve a literal thrown zero, close an actual tracked directory descriptor after refusal, and reject a new mutation when an unobserved entry exists.

The unknown-entry test creates its own empty directory through a previously captured native function and seals the complete two-directory test receipt before triggering refusal. The observer never adopts or removes it. Test cleanup occurs only after exact restoration and comparison with that prior receipt.

These are separate histories, totaling seven test results: six passed and one intended failure. External checksum preflights passed 8, 10, and 11 pins. All six fixture roots were removed: three 48-byte lifecycle trees and three zero-byte boundary trees.

The independent inventory contains **29 files / 203,908 bytes** across three frozen proof roots and six preserved extras. Root's read-only verifier 811efb checked full identities, exact root sets, hashes, original freeze links, byte equality with all nine original tool returns, and all six path absences. The origin record preserves that verifier source and its actual result.

## Review and Remaining Work

Current findings: **0**. Product findings: **0**. Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. Four private draft findings were fixed before execution: missing aggregate-byte bounds; treating a missing known path as an ordinary read; truthy error checks that could lose zero; and raw descriptor-close fallbacks that bypassed accounting. Original drafts and the earlier static review remain preserved.

The module deliberately refuses fchmod, fsync, rename, rm, asynchronous filesystem operations, and FileHandle operations until their next small contracts are implemented and proved. An unsupported rename is exercised only as a pre-native refusal. The current drain has no asynchronous filesystem work to await. This checkpoint does not prove the complete fixture builder, public install/catalog/state setup, process custody, large fixtures, actual host resources, native addon work, or performance.

Next, implement descriptor writes and metadata/flush operations, rotations and deletes, then native promises/FileHandles and actual small keyed plus legacy public setup. The observer must be removed before parity or benchmark work. A separate concrete launch review remains required for the large comparison.

Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. Ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 remains 277 entries / 1,057 pins, with full completion flags false.
