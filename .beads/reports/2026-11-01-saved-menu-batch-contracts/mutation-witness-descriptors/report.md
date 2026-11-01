# Saved-Menu Fixture Observer: Descriptor Stage

The private observer now handles the synchronous descriptor operations needed by directory normalization and file publication: exclusive file opens, mode normalization, bounded Buffer/UTF-8 writes, flushes, and closes. The unchanged descriptor test went from the expected **0/1** refusal to **1/1**; the final source-plus-descriptor gate passed **7/7**, with no failures, skips, cancellations, or todos. The complete setup observer, 735.324 ms restoration issue, and full 37-group / 131-clause goal remain open.

## Behavior and Ownership

A read-only-open directory descriptor can change metadata, so fchmod requires an already witnessed path and inode. For every descriptor mutation the observer checks the creator-owned path, known ancestors, device/inode cookie, and complete node/fstat identity. A fresh exclusive file open is recorded as an empty owned file before its one permitted bounded write. Readback verifies bytes, SHA-256, mode, ownership, and identity before the observer updates its records.

fchmod admits the existing 0700 directory and 0600/0700 file contracts. fsync verifies the known file and descriptor before and after the native call. The write overload preserves the original arguments and return value. Failed post-open checks retain the descriptor record; uncertain resources prevent restoration. Existing path writes and their nested Buffer open/close calls retain their original creation counts.

The foreign-descriptor test opens a separately test-owned 0600 control file outside the observer root. fchmod is refused before that file changes; the descriptor remains tracked and can close after failure. The test reads through that already-open descriptor, confirms EBADF after close, restores all 16 selected bindings, and removes both roots using complete receipts sealed before installation. That independent test cleanup grants no ownership to the observer.

## Actual Verification

All exact selectors used staged Node 24.20.0, arm64, ABI 137, V8 13.6.233.17-node.53, a clean environment with HOME preserved, no preloads, and `--test --test-concurrency=4`.

- RED a75d20: 0/1. The previous source-only implementation refused fchmod on the opened root directory before creating a file. The descriptor closed and the unchanged empty root was removed from its earlier receipt.
- GREEN 074b48: 1/1 using the same descriptor test, bfd08028. One directory and two file descriptors completed the sequence; both files totaled 51 bytes and were removed.
- Final e34f82: 7/7 using that test, the unchanged source lifecycle and three source-boundary cases with their parent, and the new foreign-descriptor test. The 25-byte control file remained at 0600 with its original owner and bytes. Source counters, event hashes, hook restoration, zero resources, and quiet post-restoration reads passed.

These separate histories total nine test results: eight passed and one intended failure. External checksum preflights passed 10, 10, and 13 pins. All nine fixture roots were removed, totaling 175 file bytes across the histories.

The independent inventory contains **30 files / 243,092 bytes**, comprising 27 proof-root leaves and three preserved extras. Root verifier 940748 checked every full identity, exact root set, source/frozen pin, all nine original tool-return byte joins, and all nine fixture path absences. Its source and actual result are preserved in the origin record. Saved evidence does not authenticate its own execution origin.

## Review and Limits

Current findings: **0**. Product findings: **0**. Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. Four private test-draft defects were corrected before execution: stale final restoration state; marking a descriptor closed before EBADF confirmation; omitting the captured control-file writer; and opening a new path read after the failure latch. Both original test drafts remain preserved. Registering an fd before validation and checking the five promise bindings also strengthened the test harness; no promise filesystem operation was executed.

This stage still refuses path chmod, rename, rm, asynchronous filesystem mutations, and FileHandle operations. It does not establish public install/catalog/state setup, a complete fixture builder, process custody, native addons, large fixtures, host resources, or performance. The earlier source checkpoint 945d8356 remains a separate history. No product source, build, staged app, installed app, account, or user profile changed.

Next, implement and prove known directory rotations, replacement of an owned published file, path mode normalization, and receipt-checked recursive/force cleanup. Promise and FileHandle operations and small keyed/legacy public setup follow afterward. A separate concrete launch review remains required before the large comparison.

Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f. Ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 remains 277 entries / 1,057 pins, with full completion flags false.
