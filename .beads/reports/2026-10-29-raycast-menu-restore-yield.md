# Responsive Saved-Menu Restoration

Source checkpoint cc180a2dec423c0c5165fd9bfdcd8e7b21d1fbbc lets Desktop handle other work between installations while it restores saved menus. It still authenticates the complete roster, stages buttons privately, and validates current namespace, enabled state, digest, command, launch and button records before any native publication. Newer restoration, close, controller replacement and quit cancel stale work; an accepted live menu keeps its rows. The batch stays bounded at64. No authorization cache or second runtime was added.

Total confirmed findings: **2** across the saved-roster paths.

1. **P2 — Saved-menu restoration blocked on existing private state.** Path: src/user-raycast-desktop-menus.ts. Fixed at this finite source scope. With65near-capacity current/previous installations and empty private state folders, the same tool measured largest event-loop gap 2723.9→54.4ms. Median total time was 2452.8→2541.8ms: this is a scheduling improvement, not faster completion.
2. **P2 — Main refresh discovery remains synchronous.** Path: src/main.ts:2826. Unfixed and separately tracked by tockteam-qwzg.8.13.8.1.7. After this restoration fix its largest measured gap is 2764.7ms. The scheduler’s actual-start acknowledgement, phases, backoff, ownership and cancellation were not changed. Combined startup responsiveness is not proved.

## Verification

The initial public yield test failed because a native button appeared before control returned. Main ordering failed because refresh ran while restoration was pending. A later held-approval rescan test caught an overbroad candidate busy-state fence; it failed with current=false and passed after the new fence was removed. Cold restoration imports no command code, while CommandOwner retains the existing execution locks. Final Main completion captures menu/refresh/catalog identity and quitting, observes rejected promises, and orders refresh after current restoration.

The final13-file suite passes190/190 and TypeScript checking exits0. Public cases cover close/all/session/caller retirement, newer restore, live accepted rows, activation removal, fresh captions, digest/launch/disable changes, early and later namespace changes with zero partial native publication, owner-object replacement, observed rejections, and approval-time rescan. First-party Main fixtures now await the genuine completion promise. Final independent review confirmed zero findings.

Both before and after use the same benchmark tool. Only Main and the restoration module differ among its21source inputs. All four3.287GB fixture roots were identity/no-symlink checked and removed; all four observed benchmark actors stopped. The after supervisor checked 4791 protected files unchanged during both runs. Native/runtime/error counters stayed zero.

## Limits and App Status

These are three warm same-Mac plain-Node samples percase, over the real restoration controller and extracted Main refresh supplier with a real scheduler. They do not prove native painting, active64menu final-commit performance, cold/private-metadata maximums, installed or human acceptance. Product outputs have not been rebuilt/repackaged after this source fix. Restart Electron after a coordinated build to use the change; the installed app has not been updated. Earlier user menu interaction evidence remains unchanged. The goal remains unfinished.

[Machine-Readable Proof](./2026-10-29-raycast-menu-restore-yield.json), SHA-256 4fb69bb4389c29791ae6626aa41961d69da619ac14e86c946b5051a4b3c73652.

Final verification commands:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-desktop-menus.test.ts tests/user-raycast-installation-main.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity-existing-state
```
