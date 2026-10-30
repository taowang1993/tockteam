# Manage Saved Text Actions Outside Search

**Saved Text Actions** now appears in extension management beside **Launcher
Visibility**. Each saved action shows its command and extension names, an
**Unavailable** label when necessary, and **Remove**. Missing installations use
the saved command name and **Unavailable Extension**. The list remains usable
with no installations, with disabled commands, and while their search results
are hidden. Removal changes only the explicitly chosen saved action; it neither
enables nor runs extension code.

The list uses the existing `searchEngine.commandFallbacks` setting, capped at
32 ordered installation/command selectors. No new setting, filesystem picker or
execution authority is introduced. Main projects names from the inventories
already read for management state, avoiding another bundle-authentication pass.
Invalid saved metadata produces a fixed error without hiding other installation
controls. Presentation snapshots are bounded, exact own-data records, immutable
and independent of the selected installation or its current digest.

The owned removal request contains exactly the requested installation/command
and complete ordered prior choices. IPC, the queued store and preload check
that snapshot. The returned list must equal the prior choices minus the one
target; retained, added and reordered selectors cannot confirm success. The
store takes immutable snapshots before queue admission, rechecks the current
owner and cancellation, preserves newer values on conflict, and synchronizes
presentation after a write even when its confirmation fails. Existing root
search actions now pass their original choice snapshot to this same store.
Main retains its existing invalidation/rescan behavior for text-action changes;
ordinary visibility toggles remain independent presentation changes.

Total confirmed source findings: **1**, fixed.

1. **P2 — A queued search action could restore a newer removed saved choice.**
   Paths: `src/main.ts` and `src/user-raycast-launcher-search.ts`. Previously
   the provider constructed a new complete choice list before waiting for the
   shared settings queue and Main wrote it without checking the prior value.
   The new shared `src/launcher-command-fallback-store.ts` compares that full
   prior snapshot inside the queue. A public test extracts both the actual
   Main store and provider initializers without importing Electron, delays
   queue admission, removes a saved choice through a newer repository update
   and confirms the older write rejects while preserving the new value.
   The regression failed with **Missing expected rejection** before the fix
   and passed afterward. Accepted action admission and callback ordering are
   unchanged.

The management view's original public RED reached valid no-install state but
found no **Saved Text Actions** section. It now removes one of two saved
unavailable choices, keeps the other and moves focus to its removal button.
Component checks cover duplicate clicks, pending saves, names refreshed under
the same selectors, changes before deferred dispatch, metadata unavailable
before/after dispatch, newer confirmations, blocked/detached/disposed controls,
fixed failure text, **Reload Details**, focus through the list and no focus
stealing from another control. Parent review also removed test fixture sharing
and an unrelated placeholder assertion; a narrow literal type in the new test
helper initially caused TS2345 and was corrected to the public action type.

The real private first-party chain exercises management, production preload,
registered IPC, controller, queue/store/repository, installed catalog and both
search engines. While globally hidden, available and missing saved actions can
be removed, other choices remain, and showing commands restores only the
remaining saved action. Favorites, nicknames, ranking, visibility and extension
enablement remain intact; the command-import marker stays absent. Separate
controller checks cover no installations, disabled named commands, malformed
metadata, stale lists and retired owners. Store checks include cold reopen,
caller mutation, imported conflicts, failed persistence and lost confirmation.

Parent's final combined selection passed **320/320**, with no failures, skips or
cancellations. Fresh TypeScript, proof-helper syntax and source whitespace
checks exited 0. Exact raw output is `2026-10-30-raycast-saved-text-actions.tap`.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/launcher-command-alias*.test.ts tests/launcher-command-settings-retirement.test.ts tests/launcher-command-removal-display.test.ts tests/user-raycast-command-settings-diagnostics.test.ts tests/launcher-user-raycast-command-alias-renderer.test.ts tests/user-raycast-command-alias*.test.ts tests/launcher-command-visibility*.test.ts tests/launcher-user-raycast-command-visibility-renderer.test.ts tests/user-raycast-command-visibility*.test.ts tests/launcher-user-raycast-extension-visibility-renderer.test.ts tests/user-raycast-extension-visibility*.test.ts tests/launcher-installed-command-visibility*.test.ts tests/launcher-user-raycast-launcher-visibility-renderer.test.ts tests/user-raycast-launcher-visibility*.test.ts tests/launcher-command-fallback*.test.ts tests/launcher-user-raycast-saved-text-actions-renderer.test.ts tests/user-raycast-saved-text-actions*.test.ts tests/launcher-favorite-order*.test.ts tests/launcher-core-search.test.ts tests/launcher-favorite-search.test.ts tests/launcher-fallback-*.test.ts tests/launcher-settings-contract.test.ts tests/launcher-settings-i18n.test.ts tests/launcher-preload-bridge.test.ts tests/user-raycast-root-search.test.ts tests/user-raycast-fallback-*.test.ts tests/user-raycast-selection-runtime.test.ts tests/user-raycast-selection-api.test.ts tests/user-raycast-ipc.test.ts tests/user-raycast-refresh-settings*.test.ts tests/user-raycast-action-panel-build.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node --check scripts/user-raycast-root-search-proof.mjs
git diff --check
```

Parent and independent reviews applied all three references: simplification,
security and performance. Final independent review found zero remaining
findings and freshly passed 26 focused tests. Reviewed store SHA-256:
`0cbd969f9d6f87d521e8b11324dea07966f6e667a2a340c005312c7401d69e5d`.
Reviewed widget SHA-256:
`e34afe5ca9eb3b894a1bb800bfd540d7ef42f7a826e1d44873bd82a1f4a876bc`.
Reviewed Main SHA-256:
`753233e11633c37f45add6079fae3102c365509546e56fafde8cdc699de21f4b`.

This is finite source slice `tockteam-qwzg.10.2.4.3`, not full product acceptance.
The last product CPU build remains nickname-only `d229959e`. These later
controls have no product build, actual guarded Desktop/installed run or visual
acceptance. The required extended-display tool is unavailable; no screenshot
is claimed. No GUI/native fallback, third-party command, user-data change,
package, stage refresh, worktree or push was used. Private fixtures use existing
cleanup; no global process census is claimed. Icon choices, custom shortcuts,
storage recovery, the original 735.324 ms menu-restoration pause and the whole
37-group / 131-clause / three-exclusion goal remain incomplete.
