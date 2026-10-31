# Command Display Choice Retirement

Explicit removal now retires the exact installation's nickname, favorite and
visibility references through one existing settings operation queue. Its commands
are stopped first, and current selection/digest are revalidated before preference
writes and again before deletion. Keys for unrelated or unavailable installations,
other providers and lookalike prefixes remain unchanged.

The new `createLauncherCommandSettingsRetirement()` replaces the narrower
nickname-only retirement. It snapshots three bounded settings fields and writes
only fields that change. Rejected preference persistence prevents deletion. If
removal or ownership checks fail, recovery restores each changed field only
while it still equals this operation's retired value; a newer field is preserved.
This is coordinated recovery, not a cross-file crash-atomic transaction. A crash
between preference retirement and installation removal can leave a partial result.

Original write, notification, removal and recovery failures remain together.
Recovery failure reaches a main-owned diagnostic sink before IPC sanitizes its
reply, including when the renderer owner has retired. Main uses the existing
Desktop log with a bounded formatter: up to eight error records, three nesting
levels, 384 characters per message and 4,096 characters in the final line. It reads
own data descriptors and never formats stacks, getters or custom inspection hooks.
The renderer receives the fixed recovery-failure message without private paths.
A diagnostic-sink failure cannot replace that reply. Callback delivery/formatting
and source wiring were checked; an actual running Desktop log was not exercised.

Total confirmed findings: **4**, all fixed.

1. **P2 — Explicit removal left owned favorite and exclusion references.** Paths:
   `src/launcher-command-alias-store.ts` and
   `src/user-raycast-install-selection.ts`. The public RED removed the installed
   bundle but retained its favorite slot. The shared coordinator now retires all
   three display fields together. The unchanged public assertion passes and
   preserves other installation slots and a lookalike-prefix key.
2. **P2 — A selection change while removal waited could publish stale cleanup.**
   Path: `src/user-raycast-install-selection.ts`. The gated public RED selected
   another installed package before queue admission; the old removal published
   cleanup and restoration before rejecting. The current-removal predicate now
   checks exact selection/digest before any preference write. The unchanged
   regression observes zero settings-change notifications and preserves both
   installations and every saved choice.
3. **P2 — Recovery details were discarded at the IPC boundary.** Path:
   `src/user-raycast-ipc.ts`. Independent review found that the typed aggregate
   reached no log before its message was replaced. The public IPC RED observed
   zero diagnostic deliveries. The new narrow main-owned sink receives the
   original aggregate before owner revalidation and sanitized reply; its bounded
   Host formatter retains nested causes. Normal/retired-owner/failed-sink tests
   verify that private details cannot reach the renderer.
4. **P3 — An unreadable descriptor could exceed the eight-record diagnostic cap.**
   Path: `src/launcher-command-settings-retirement.ts`. A final parent RED showed
   the catch path appending a ninth marker after the eighth message. The catch
   now shares the same record bound; the unchanged public regression passes.

Parent and independent final reviews applied simplification, security and
performance references. Final independent review found zero remaining confirmed
issues and freshly passed 18 focused checks, followed by 6/6 diagnostic checks
after the cap correction. Its final reviewed coordinator SHA-256 is
`ce2957f31cb7550e8cb175f7d7efcee7b42de8c40c140b9a7aaa4e5ab1540017`.

The existing retirement regressions were moved out of the nickname-write-only
tests into the shared owner tests; their behavior remains covered. Additional
checks cover partial recovery with newer fields, read/write/notification failures,
an aborted owner, unreadable settings, no matching references, exact-prefix
ownership, bounded/cyclic/unreadable diagnostics and handler disposal. Private
first-party command import markers remain absent.

Parent final combined source verification passed **215/215**, without failures,
skips or cancellations. TypeScript and source whitespace checks exited 0. Raw
output is `2026-10-30-raycast-command-display-retirement-final-215.tap`. The earlier
209/209 combined pass before the diagnostic-sink fix remains saved as
`2026-10-30-raycast-command-display-retirement-before-diagnostics.tap`. The 214/214
pass before the final cap correction remains in
`2026-10-30-raycast-command-display-retirement-final.tap`; it is an intermediate
checkpoint rather than the final current-source result.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/user-raycast-command-settings-diagnostics.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

This is finite source slice `tockteam-qwzg.10.2.3`. It does not grant deletion of
user data outside an explicitly selected removal, change runtime authority, weaken
fresh bundle validation or supply actual Desktop/installed acceptance. No app,
native or third-party command was launched; no stage refresh, product build,
package, installed-app update, worktree or push occurred. Tests used owned private
fixtures and their existing process/fixture cleanup; no global process-census
claim follows from direct Node checks.

Whole-extension/global visibility remains under `.10.2.4`; icons, custom command
shortcuts and recoverable build storage remain open. The last CPU build remains
the nickname-only checkpoint `d229959e`. All 37 original groups, 131 clauses and
three exclusions, the 735.324 ms restoration pause and remaining native/fidelity/
provider/installed/release/human gates remain incomplete. The required supplied
extended-display tool is absent; no native action replay or screenshot was used.
