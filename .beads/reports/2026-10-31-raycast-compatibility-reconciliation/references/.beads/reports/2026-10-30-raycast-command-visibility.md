# Installed Command Visibility

The selected installation's management view now offers **Command Visibility**,
with a **Show in Launcher** checkbox for each launchable command. The controls
remain editable while the installation is disabled. A visibility choice writes
the existing `searchEngine.excludedItems` setting without enabling, approving,
selecting or executing an extension. No runtime setting key was added.

The exact current installation, approved digest, command and prior visibility
are checked before admission. The existing settings operation queue compares
the complete exclusion snapshot before writing, preserving a newer import or
another provider's keys. Both IPC and preload check the same saved target/value
before confirming a reply. Storage diagnostics remain in the Host; the renderer
receives a fixed message. A lost confirmation is described as uncertain and
offers **Reload Details**, rather than promising that no save happened.

Hiding now preserves favorite membership/order, nicknames and ranking. Showing
the command again restores its original action and favorite slot. Visibility
changes update search presentation without rescanning providers or granting
execution authority. Nickname metadata and ordinary management remain available
if visibility metadata cannot be read, and visibility is independent of nickname
metadata errors.

Total confirmed source/documentation findings: **5**, all fixed.

1. **P2 — Hiding discarded saved favorite membership and order.** Path:
   `src/launcher-core-search.ts`. This contradicted the newly approved behavior
   of retaining saved choices. The public RED showed an unwanted favorites
   write. Exclusion now persists only visibility, and the regression confirms
   hidden search results, restored slot/nickname and retained usage history.
2. **P2 — A management refresh reset a pending checkbox.** Path:
   `src/launcher-user-raycast-command-visibility.ts`. The parent-prescribed DOM
   RED showed the clicked value reverting during the same confirmed metadata's
   blocked repaint. A pending row now retains its requested value until fresh
   confirmation changes it or the write fails.
3. **P2 — A save error survived an installation/version switch.** Path:
   `src/launcher-user-raycast-command-visibility.ts`. The DOM RED displayed the
   previous installation's error in the new one. Identity changes now retire
   that error; late callbacks cannot alter a different row or owner.
4. **P2 — The old written exclusion contract contradicted the new behavior.**
   Path: `.agents/references/tocklauncher.md:330`. Independent review caught the
   stale instruction to delete favorite membership/order. It now explicitly
   documents retained choices, and independent reinspection confirmed the fix.
5. **P3 — Reload appeared without an error and was not gated by pending rows.**
   Path: `src/launcher-user-raycast-command-visibility.ts`. A DOM RED reproduced
   the incorrect state. Reload is now hidden without a metadata/save error and
   disabled/guarded while a row is pending. The failure copy also handles lost
   confirmation without asserting that persistence failed.

The finite source/schema, store, disabled-installation, IPC and renderer checks
pass. Parent's real first-party chain uses the management view, production
preload, registered IPC, selection controller, settings queue/repository, an
inert installed-command catalog and both search engines. Hide/show preserves
other exclusions, favorites, nicknames and ranking, keeps focus, performs no
provider rescan and retains the exact action. Its command-import marker remains
absent and enablement/selection/close state does not change. Tests also cover
cancelled/retired owners, stale digests/commands/prior values, queued snapshot
conflicts, storage errors and lost confirmations, strict bounded metadata,
detached/deferred callbacks and temporarily hidden metadata lists.

The status-schema RED rejected a new valid visibility field after validating its
base state. The first full-chain RED proved valid backend metadata but no mounted
checkbox. Both passed after their corresponding changes. The three DOM issues
above each had a meaningful failing regression before their fixes. Independent
review freshly passed 28 focused checks and applied all three references:
simplification, security and performance. Final review has zero remaining
confirmed findings; source hashes stayed unchanged during documentation repair.

Parent final combined verification passed **199/199**, with no skips, failures
or cancellations. TypeScript and whitespace checks exited 0. Raw final output is
`2026-10-30-raycast-command-visibility-final.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

The original broad run (194 passes / 5 fixture failures) is preserved in
`2026-10-30-raycast-command-visibility-initial.tap`. The preload allowlist fixture
needed the new finite method. Four older Background Refresh tests selected the
first button named **Reload Details**, reaching the new hidden visibility
section's correctly guarded button. Their selectors now address their own
**Background Refresh** section. Those 17 focused checks passed before the same
full 199-check selection was rerun. No product source was changed for these
fixture corrections.

This is per-command source slice `tockteam-qwzg.10.2.2`. Whole-extension/global
visibility and explicit retirement of retained visibility/favorite references
remain separate work under `.10.2`. Icon choices, custom command shortcuts and
recoverable build storage also remain open. This source has not been built or
packaged; the last CPU build is the nickname checkpoint `d229959e`.

The required extended-display tool is absent, so actual guarded Desktop,
screenshot and installed acceptance remain unverified. No GUI, native/third-party
command, stage refresh, installed-app change, package, worktree or push occurred.
Tests used private first-party fixtures; each runtime test's own process/fixture
cleanup is recorded without a new global process-census claim. The original
37 groups, 131 clauses and three exclusions, the 735.324 ms restoration pause and
remaining native/fidelity/provider/installed/release/human gates are incomplete.
