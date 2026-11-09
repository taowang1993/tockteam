# Saved-Menu Approval Revision

November 9, 2026. Source commit `c99eb1f71bffef3904138639e47a4fcbe879bb05`.

## Confirmed Finding

One finding, fixed and verified.

1. **P2 — A changed approval could still restore the old roster.** The trusted file reader compared identity and size after reading `trust.json`. An in-place write could disable the installation and preserve those fields, so the restore accepted the enabled decision it had already read. The reader now compares device, inode, mode, size and both modification and change timestamps at its existing open and closing checks. It rejects an in-place revision before consuming bytes or returning a stale result. The change adds no filesystem calls. [Trusted File Reader](/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts:28)

## Source Verification

Both new regressions failed against the previous reader. The descriptor test got no exception after an in-place edit during open. The two-menu restore returned true after an enabled decision changed to disabled between the final read and the closing path check. Both passed after the fix. The descriptor closes without consuming bytes and the restore allocates zero menu handles. All 199 tests across the following 10 files passed without failures or skips. TypeScript passed.

Run from the repository with the staged Node v24.20.0 runtime, `umask 022` and a fresh, owned `TMPDIR` in the local staff group.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/launcher-file-custody.test.ts \
  tests/trusted-raycast-artifact-admission.test.ts \
  tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-desktop-menu.test.ts \
  tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-catalog.test.ts \
  tests/user-raycast-install.test.ts \
  tests/user-raycast-helper-modes.test.ts \
  tests/user-raycast-installed-inventory.test.ts \
  tests/user-raycast-preference-store.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

## 64-Menu Control

The source controller used the native ABI 6 batch reader from signed `a0d20d61` and a synthetic 64-installation fixture with 127 native frames per installation. The probe used stand-in status items to count and compare published button records. Each of the four runs started, joined and rechecked eight native groups before any publication.

- Both clean runs published 64 matching button records before the first queued microtask. Each handle closed once. The final read made 5,724 opens, 19,898 path stat calls, 5,724 descriptor stat calls and 450 reads in each run.
- With the edit injected during the final approval read, the previous source still published 64 and the fixed source published zero. The edit retained device, inode, mode, size and modification time. Its change timestamp moved.
- After restoring the synthetic approval, all 8,643 fixture files matched the initial contents and identities. Only the target approval's change timestamp differed. The runner verified and removed the fixture. The signed package receipt and native reader matched their original hashes. Both source test roots were empty and removed.

The native reader ran in Node with no extension commands or AppKit status items. This establishes same-turn publication and late approval integrity. A new signed build with the source fix and the AppKit responsiveness gate remain open. [64-Menu Receipt](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-trust-revision/verification.json) · [Prior Signed Timing](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-signed-full-comparison/report.md)

The test log and one-off probe are retained in the private workspace. The probe checks the original baseline and candidate state before execution. [Focused Test Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-restore-file-revision.noindex-cqbmRa/focused.tap) · [Probe](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-restore-file-revision.noindex-cqbmRa/probe.mjs)
