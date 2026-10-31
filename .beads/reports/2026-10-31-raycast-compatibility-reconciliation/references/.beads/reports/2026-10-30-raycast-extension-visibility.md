# Extension Command Visibility

**Show Extension in Launcher** now appears inside the selected installation's
existing **Command Visibility** section. It reads on while any launchable command
is shown and can show or hide the entire current roster in one write, including
while extension execution is disabled. Individual command checkboxes remain
available beside it.

The finite request contains the selected installation/digest, desired visibility
and every command's ordered prior visibility. The controller validates that exact
launchable roster before queue admission, inside the queued currentness check and
after persistence. The store compare-and-swaps the existing complete exclusion
snapshot and writes only `searchEngine.excludedItems`. Other installation/provider
keys, unavailable choices, favorites, nicknames and ranking remain intact. No
persisted setting key, enablement, execution approval or new native authority is
added. Both IPC and preload require the exact same saved target/roster/value.

Total confirmed source findings: **1**, fixed.

1. **P3 — A deferred bulk callback could outlive its confirmed metadata.** Path:
   `src/launcher-user-raycast-extension-visibility.ts`. Parent review found that
   a changed same-identity roster or a metadata error before the dispatch
   microtask could still start the old callback. Both public DOM regressions
   failed before the fix. Dispatch now requires the retained token, a current
   visible control and the same confirmation revision. The existing Host checks
   still reject stale requests independently; already-started saves may settle
   safely while their metadata is temporarily hidden.

The original management-view RED proved that valid per-command metadata was
visible but no whole-extension checkbox existed. It passed after integration.
Focused coverage includes checked-while-any-visible behavior, disabled installs,
one-key batch writes, malformed/incomplete/extra/reordered/prior-value snapshots,
queued selection changes, owner retirement during asynchronous work, failed
persistence and exact response validation. The widget preserves focus and pending
choices, refuses detached/disposed/duplicate callbacks, protects newer confirmed
state and isolates installation identities. Failure text treats a lost reply as
uncertain and offers **Reload Details**.

Parent's real first-party chain now contains two inert installed commands. It
exercises management, production preload, registered IPC, controller, settings
queue/repository, catalog and both core search engines. Per-command and extension
hide/show preserve other exclusions and stored favorite/nickname/ranking choices,
restore both command rows and the same action, perform no provider rescan, and
leave selection, enablement and close counters unchanged. The command-import
marker remains absent.

Parent final combined verification passed **238/238**, no failures, skips or
cancellations. A fresh post-drafting TypeScript run and source whitespace check
exited 0. An earlier compiler invocation overlapped new test drafting and observed
TS2339 from the test's array narrowing; the finished test uses an explicit length
assertion and the fresh run passed. Raw final output is
`2026-10-30-raycast-extension-visibility.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/user-raycast-command-settings-diagnostics.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-user-raycast-extension-visibility-renderer.test.ts tests/user-raycast-extension-visibility*.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining findings
and freshly passed 54 focused tests. Reviewed widget SHA-256:
`5d0e33cd749aa32926568c720221e2f9eb106b0f6e10d7b461f95194fcbc2948`.
Reviewed visibility-store SHA-256:
`f6724d96be28c2f417278f569143700d5bd0da242672a8378d98f8145db9630c`.

This is finite source slice `tockteam-qwzg.10.2.4.1`. Global launcher visibility
remains under `.10.2.4`; icons, custom command shortcuts and recoverable build
storage remain open. This source has not received a product build or actual
guarded Desktop/installed check. The last CPU build is still nickname-only
`d229959e`, and the user's installed app is unchanged.

The supplied extended-display tool remains absent. No GUI, native or third-party
command, stage refresh, package, worktree or push was used. Tests use private
first-party fixtures and their existing cleanup; no global process census is
claimed. The original 37 groups, 131 clauses and three exclusions, the 735.324 ms
menu-restoration pause and native/fidelity/provider/installed/release/human gates
remain incomplete.
