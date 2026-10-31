# Command Nickname Removal

Explicit extension removal now retires all nickname records for that exact
installation after existing command cleanup and fresh target admission. Other
installations' choices remain unchanged. The existing settings operation queue
serializes preference retirement and removal with import/reset. Preference-write
failure prevents deletion. If deletion or ownership revalidation fails, recovery
restores the prior nickname snapshot only while the stored snapshot still matches
this operation's own retirement. A changed snapshot is preserved.

This is bounded coordinated recovery, not a cross-file crash-atomic transaction.
A crash after retiring preferences and before completing the explicitly requested
uninstall can leave a partial removal. If recovery storage itself fails, the
original and recovery failures remain together in the Host diagnostic, and the
renderer receives a fixed explanation that nicknames could not be restored.
Underlying storage/removal messages and paths do not cross IPC.

Total confirmed source/development findings: **2**, both fixed.

1. **P2 — Explicit removal retained the new nickname references.** Paths:
   `src/user-raycast-install-selection.ts` and
   `src/launcher-command-alias-store.ts`. The public removal regression retained
   the installation's First/Second nicknames before implementation. It now keeps
   only the unrelated installation's record, after existing command cleanup.
2. **P2 — Generic mutation errors hid failed nickname recovery.** Paths:
   `src/launcher-command-alias-store.ts` and `src/user-raycast-ipc.ts`. Independent
   review found the missing public signal. A real store/IPC regression failed on
   the old generic message. The typed recovery error now maps to a fixed public
   message, with owner revalidation and no private diagnostic content.

Parent final source selection passed **152/152**, without skips, failures or
cancellations; raw output is
`2026-10-30-raycast-command-nicknames-removal.tap`. The exact selection is the
editor report's command, rerun after the final removal and recovery-message
changes. TypeScript and whitespace checks exited 0. A preceding combined catalog,
selection, nickname-store and actual first-party roundtrip selection passed
**66/66**, including the catalog's loose-file/namespace custody checks.

New failure cases cover cancelled owners before deletion, uninstall failure with
restoration, preserving a newer settings snapshot, ordinary storage failure and
combined deletion/recovery errors. Tests use private first-party fixtures and do
not import extension commands. Existing runtime tests record their own stopped
children and fixture removal; no additional global process-census claim follows
from these direct test runs.

Parent and independent reviews applied all three review references. Final
independent review found zero remaining confirmed issues and freshly passed
**14 nickname checks plus 4 existing IPC checks** using its default Node. It did
not independently build, typecheck or run GUI checks.

`tockteam-qwzg.10.1.3` covers this finite removal slice. The nickname source path is
now implemented, but `tockteam-qwzg.10.1` remains open for build and actual guarded
Desktop/installed acceptance. A fresh read-only preflight found the existing
205 compiled files / 223 entries byte-and-mode identical to the October 30 saved
build inventory, and the current staged Node matches its pinned SHA-256. That is
build preparation, not a new build result. No app was launched or installed.

The approved extra controls remain tracked under `tockteam-qwzg.10`; visibility,
ordering, icons, custom shortcuts and recoverable build storage are still open.
The original macOS 37 groups, 131 clauses, three exclusions, 735.324 ms menu pause,
outer Desktop integration and native/provider/fidelity/release/human gates remain
incomplete. The required extended-display tool remains unavailable in this chat.
