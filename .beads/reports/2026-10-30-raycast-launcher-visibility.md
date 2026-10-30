# Installed Command Visibility

The management view now includes **Launcher Visibility** and **Show Installed
Extension Commands**, including when no extension is installed or execution is
disabled. Hiding the category suppresses ordinary installed command results and
their saved **Use Search Text With** rows, including unavailable saved choices.
This implements the user's explicit **Hide Them From Search Too** decision.
Individual and whole-extension visibility choices, saved text actions, favorites,
nicknames, ranking, command admission and extension enablement are preserved.

The main-owned boolean `searchEngine.showInstalledCommands` defaults to true.
The runtime manifest now contains 105 keys: the unchanged 100-key settings catalog
and five internal keys. Import/export validates the boolean; the generic renderer
setter cannot write it. The finite owned request contains exactly the new and
previous visibility. Its queued store checks ownership, cancellation and the
previous value, writes only this key, then synchronizes presentation even when a
write's confirmation is lost. IPC and preload validate the exact returned value.
No selected installation or digest is required for this global display choice.

Core filtering handles indexed, instant and fallback command rows in both search
engines. Changes retire stale searches and move handles while letting an active
provider inventory scan finish. The flag neither unloads inventory nor requests
a rescan. The widget retains pending choices and focus, blocks duplicate,
detached, disposed and superseded callbacks, and offers **Reload Details** after
an uncertain save. It remains independent of installation selection.

Total confirmed review findings: **1**, fixed.

1. **P2 — Hidden saved text actions still caused bundle authentication on each
   search.** Paths: `src/main.ts`, `src/launcher-core-search.ts` and
   `src/user-raycast-launcher-search.ts`. The core filtered rows after invoking
   its provider. Main now skips its installed-command fallback provider while
   the global choice is off. A test extracts the actual production Main search
   initializer without importing Electron: the original code returned one row
   instead of zero; after the fix it performs zero provider calls while hidden
   and resumes the same provider when shown. The generic core retains support
   for other providers' fallback rows. This is source and call-count evidence,
   not a measured performance benchmark.

Public RED checks also reproduced the ignored global flag, visible hidden saved
text rows, missing boolean setting and missing no-install management checkbox.
Focused coverage includes strict snapshots, queue-time prior-value conflicts,
owner retirement, cancellation, failed persistence, response validation and
deferred UI saves. The private first-party management/preload/IPC/controller/
repository/catalog/core chain uses two inert installed commands and one missing
saved text action. It verifies hide/show with both search engines, preservation
of saved choices, individual edits while globally hidden, one inventory scan,
zero command closes and no command import.

Parent's final combined selection passed **270/270**, with no failures, skips or
cancellations. A fresh TypeScript check and source whitespace check exited 0.
The pre-review 269-test pass and final 270-test output are retained separately;
the later regression was added for the numbered finding above.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/user-raycast-command-settings-diagnostics.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-user-raycast-extension-visibility-renderer.test.ts tests/user-raycast-extension-visibility*.test.ts tests/launcher-installed-command-visibility*.test.ts tests/launcher-user-raycast-launcher-visibility-renderer.test.ts tests/user-raycast-launcher-visibility*.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-persistence.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

Parent and independent review apply all three references: simplification,
security and performance. Final independent review found zero remaining
findings and freshly passed six focused tests. Reviewed Main SHA-256:
`b156b9c6efb42c907c9a0e0d632cd04284b68c561f9ffaf3da093b8fcccca77f`.
Reviewed core SHA-256:
`bb0ee66930938b5a7503b2b21fdbebe615430318dec3e3d27d2c69f9a3e8cd2e`.
Saved text-action management outside search remains
the next finite source slice, `tockteam-qwzg.10.2.4.3`; this change retains those
choices without yet adding that list. Icons, custom shortcuts, storage recovery,
the original 735.324 ms restoration pause and full acceptance remain open.

This is source slice `tockteam-qwzg.10.2.4.2`, with component and private fixture
proof. The last product CPU build is still nickname-only `d229959e`; this source
has not received a product build, guarded Desktop or installed check. The required
extended-display tool remains unavailable. No screenshot or visual acceptance is
claimed, and no GUI/native fallback, third-party execution, package, stage
refresh, user-data change, worktree or push was used. The original 37 groups,
131 clauses and three exclusions remain intact and the whole goal is incomplete.
