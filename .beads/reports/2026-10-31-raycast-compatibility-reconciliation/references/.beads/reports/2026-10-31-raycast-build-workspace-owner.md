# Own Recoverable Extension Build Workspaces

October 31, 2026. Base: `11c99033885d677746c4d305e77cc069741d41bd`. Beads `tockteam-qwzg.10.5.1`. This checkpoint adds an unused Host-only ownership foundation for new extension build folders. Existing Main builds still use their previous temporary-folder path. Actor tracking, recovery inventory, removal, IPC, and Storage UI remain unfinished in parent `.10.5`.

## Ownership Contract

The store exclusively creates new private folders in the configured temporary directory and matching records in a separate private registry. It does not scan or adopt legacy temporary folders. Each new folder has an immutable marker paired byte-for-byte with its private registry entry, with reviewed source metadata, opaque IDs, creation time, owner PID, and captured directory identities.

Creation and reopening check canonical parent identity, device/inode/birth/owner/mode, 0700 owner-only private directories, 0600 single-link regular files, and bounded canonical JSON. Metadata reads bind bytes, ownership, mode, size, and timestamp checks to a no-follow descriptor. Metadata writes use exclusive creation and sync the same written descriptor and the relevant directories before publishing a lease. The store pins the namespace record during its lifetime and refuses to recreate or adopt a replaced or missing captured registry.

The lease exposes a Host-only workspace path and a retained currentness check. Every public read or lease check uses the same bounded generic failure. No process is probed, signaled, spawned, or adopted; no folder is recursively removed. These records establish consistency for same-user recovery and do not change the accepted trusted-build-code model.

## Confirmed Findings

Total: **2 confirmed correctness findings, fixed; 0 remaining in the reviewed foundation**.

1. **P2 — A shared system temporary directory was incorrectly refused.** Affected path: `src/user-raycast-build-workspaces.ts`. Initial validation required the configured parent to have the current user's UID. The public `/tmp` case failed even though a new exclusive 0700 child can be owned correctly there. Private leaves still require the current owner and exact private mode; parent owner and mode are now captured as identity rather than required to match the caller. The unchanged shared-parent case passes.
2. **P3 — A retained lease bypassed the public failure boundary.** Affected path: `src/user-raycast-build-workspaces.ts`. `assertCurrent()` called the internal reader directly, returning raw ENOENT and a private fixture path when a marker disappeared. The public lease regression failed. A common `readOwned` boundary now normalizes public reads, creation's final proof, and retained lease checks. The current Host-only slice has no renderer caller, so no existing UI disclosure is claimed.

Parent and independent reviewers applied simplification, security and hardening, and performance. The initial test's incorrect `realpathSync` import was a setup failure; the corrected missing-behavior RED is separate. Raw receipts remain unchanged.

## Verification

Parent and independent runs passed **9/9 across two explicit private-filesystem test files**, with zero failures, skips, or cancellations. Staged TypeScript `--noEmit --pretty false` and scoped whitespace checks passed. Exact Node arguments are in `verification.json`. Parent TAP SHA-256: `b900b358925049cfaa221d820a4fbeadb4653c63ef03fdbec600660e8e759cf0`.

The checks cover creation and reopening, private permissions, a shared system temp parent, unknown registry data, cached registry removal/replacement, entry/workspace replacement, symlink redirection, marker/entry tampering or absence, links, oversized metadata, mode changes, malformed IDs and source fields, accessors, invalid clocks and IDs, and retained lease errors. Protected canaries remain unchanged; all temporary fixtures were removed. No user build directories or old process IDs were scanned.

A separate small private-filesystem probe observed that `/dev/fd/<directory-fd>` traversal returns `ENOTDIR` on this staged Node/macOS runtime. Its own canary was unchanged and fixture removed. This is a design input for future removal, not recovery acceptance or evidence for a destructive implementation; no such implementation was added.

Evidence contains **15 unchanged verification files**, three source/test pins, a receipt index, and verification metadata. The previous recorder checkpoint's 966-test result remains historical; it was not rerun for this unused module.

## Integration Still Open

Main must bind the owner PID to its own process, and build tools must durably record spawn intent before launch, record IDs immediately afterward, and mark stopped only after the existing owned-group cleanup confirms absence. Recovery must list valid records and preserve partial creation as unknown. There is no current inventory or cleanup method.

The agreed future recovery rule never signals or adopts saved processes. Unreleased orphan cleanup requires absence of every saved owner PID, actor PID, and process-group ID; live/reused IDs, inconclusive probes, and incomplete spawn intent preserve the folder. This concerns recorded owners/groups and does not claim a sandbox. Bounded measurement/removal, cancellation, the outer Main build transaction through import/finalization, and the visible Storage flow still need implementation and verification.

No app/browser/native/GUI/screenshot/build/installed check or fallback occurred. The extended-display tool remains unavailable. Build outputs, installed software, user profiles, accounts, clipboard, and Keychain were not changed. The earlier recorder UX still needs a fresh build and Electron restart.

The full 37 groups / 131 clauses / 3 exclusions plus approved extras remain incomplete. The 735.324 ms saved-menu restoration pause and native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and final authenticated native publication were not changed.
