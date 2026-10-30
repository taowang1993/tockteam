# Deep Build Removal Profile

A private first-party profile at source cb484c94137bcdc8c4a1154a0eb812ba000ae363 tested 100,000 entries at depth 64 under the 30-second worker limit. These values satisfy the individual entry and depth caps. Removal stopped after **30104.037 ms** with an unknown outcome; the original source path was gone and the holding folder remained. Of 99,935 generated data files, **64,222 remained** at the deepest level, so 35,713 had been removed. No success reply was accepted.

Confirmed findings: **1**, unresolved at this baseline.

1. **P2 — Work complexity was checked too late for a deep permitted tree.** The full-chain checks in src/user-raycast-build-removal.ts scale with both depth and leaf count. This fixture hit the time limit after moving and partly deleting the tree. A later app restart cannot adopt that uncertain folder under the existing custody policy. The corrective work is an early read-only complexity check before holding-directory creation or any mutation, plus a correlated preserved/limited outcome; it must retain full custody checks during actual deletion. No claim is made that every tree under the separate count limits can finish within a deadline.

The actual owned Node worker closed with exit code 1, the stopped actor receipt was present, all input bytes stayed unchanged, and the entire newly created private fixture was removed after closure. The Parent presence callback recorded zero queries; the released fixture had no recorded build tools. No user root, extension command, native/addon/app/GUI/account/clipboard/Keychain or installed app was exercised. No retired PID was re-probed. The nine exact runtime input pins and worker hash are in result.json.

The wrapper completed with exit zero because it recorded and cleaned up the failed profile; that is not a removal success. The script, original log and result are copied unchanged. This is a new removal-performance check, separate from the still-open 735.324 ms saved-menu restoration pause. Full 37-group / 131-clause compatibility plus approved extras remains incomplete.
