# Saved-Menu Fixture Observer: Directory Reuse

The private observer now preserves native EEXIST for a previously witnessed directory without latching failure. Setup can catch that expected error and continue opening, normalizing, and closing the directory. The unchanged focused test went from **0/1** to **1/1**; the final combined gate passed **10/10**, without failures, skips, cancellations, or todos. Full public setup and the broader goal remain open.

## Change and Verification

The prior creation-only wrapper refused even its own existing root. The new branch admits only an already recorded directory, verifies its exact node and children, calls the captured native mkdirSync, catches only EEXIST, and verifies the directory is unchanged. It then rethrows the original native Error outside the common failure-latching wrapper. Unexpected errors and post-check failures remain sticky; a prior failure cannot be cleared this way. New targets still require absent paths and witnessed parents. Recursive mkdir remains unsupported.

Staged Node 24.20.0 / arm64 / ABI 137 ran the exact selectors with a clean environment, HOME preserved, no preloads, and `--test --test-concurrency=4`:

- RED 53ba82: 0/1 at the old root guard, before entry creation; the unchanged empty root was removed from its earlier receipt.
- GREEN 15911f: 1/1 using the unchanged test 5ad2bf74. Native EEXIST is observed twice, one fresh child is created, and both directories complete real read-only-open/fchmod/close sequences.
- Final bfcb13: 10/10, including all earlier source, descriptor, rotation and removal-boundary cases.

The test checks native error name/code/syscall/path and absence of a wrapper-added cause, an unfailed observer after EEXIST, unchanged ownership/counts, five normal undefined return values, actual descriptor closure, all 16 selected default/namespace/named bindings and descriptors, final receipt reference identity, and quiet reads after restoration.

These separate histories total twelve results: eleven passed and one intended failure. External checksum preflights passed 10, 10, and 16 pins. All twelve fixture roots were removed, totaling 163 bytes at cleanup across the histories. Empty directory fixtures still performed real metadata work.

Inventory 94679631 contains 31 files / 297,043 bytes. Root verifier e43604 checked complete identities, exact root sets, source/frozen pins, byte equality with nine original tool returns, and all twelve fixture path absences. The origin document preserves its source and actual result; execution origin requires separate authentication.

## Review and Limits

Current findings: **0**. Product findings: **0**. Root and independent review applied Code Simplification, Security and Hardening, and Performance Optimization. The test was accepted unchanged; no artificial test failure or product finding was created from this planned feature gap.

This proves nonrecursive reuse of empty owned directories and the surrounding synchronous regression cases. Recursive or populated-directory reuse, asynchronous filesystem APIs, FileHandles, public setup, full fixtures, actor custody, native addons, host resources, and performance remain unverified. The prior rotation checkpoint is separate. Product source e78fb59dd37f3c8fab007af59a57cff6dcfd633f and ledger 09957d93 (277 entries / 1,057 pins; full flags false) remain unchanged.

Next, add bounded native-promise and FileHandle observation, then exercise the actual small keyed and legacy setup graph before any large comparison launch review.
