# TockLauncher Saved Menu Restore

December 18, 2026 · Desktop source `fb0a50d5`

TockLauncher now sends up to eight saved menu buttons to macOS at a time. The catalog and lifecycle tests passed. A final measurement of macOS drawing time is still open.

## Findings

The investigation confirmed two issues. The replacement fix passed its regression test. Measuring the remaining delay on the Mac still requires a live run.

1. **P2 · Long pauses when restoring 64 menus.** In `src/user-raycast-desktop-menus.ts` and `src/user-raycast-desktop-menu.ts` all buttons used to reach macOS in one uninterrupted pass. The [earlier experiment](../2026-12-18-raycast-menu-button-count/report.md) measured shorter pauses with groups of eight, at the cost of a later final button. The new implementation separates preparation from display. The tests verify the schedule and behavior. The earlier timing figures apply only to the experiment.
2. **P2 · A replacement could finish with no buttons.** In the first implementation, a replacement requested during the eighth update could see the previous restore’s reserved slots and skip all of them. The old restore now checks ownership before it waits. The regression test reproduced the missing buttons and passed after the change in `src/user-raycast-desktop-menus.ts`.

## What Changed

TockLauncher checks the saved installations and prepares their controllers together. It shows up to eight native buttons, then requests an 8 ms timer if more remain. Before each subsequent group, it checks every waiting member of that group against the original installation, current files, enablement, saved command and launch data. A new title is read from the latest saved button. A removed button is skipped. If the installation or launch is no longer valid, restoration stops and releases its own unfinished work.

A live menu can take over an existing or pending button. Its updates survive cancellation of the old restore. A later restore or a close wakes a sleeping restore. The old restore checks ownership before starting its timer and again after waking. Main skips refresh work when the restore returns false or Main has started quitting.

## Verification

- The 15 new focused tests cover the first eight updates, the 8 ms delay, edits, removal, disablement, changed files and launch details, a new catalog, replacement during the eighth update, cancellation, quitting, live menus and retry after a close error.
- The [64-menu interruption test](boundaries.test.mjs) exercises all seven breaks. At each break it tries to open one waiting button and one visible button, then tests normal completion, a replacement catalog, a close and quitting. Across all 28 cases, the waiting button stayed inert and only successful restoration started refresh. Interruptions aborted the pending opening. All handles closed exactly once.

- The [full-capacity check](capacity.json) used 64 saved menus and 3.29 GB of synthetic files. Across three passes it restored and closed 192 simulated buttons. No command ran and no errors were recorded. On each pass, Main’s refresh scheduler read all 64 records, armed one timer and released it on shutdown without firing.

The full-capacity check uses Node’s synchronous file reader and simulated buttons. The longest gap between callbacks ranged from 687 to 711 ms across the three passes. This includes file validation. Desktop uses a separate native batch reader, so these numbers cannot establish the delay seen in the Mac menu bar.

## Mac Verification Limit

The first signed test on `443b6815` stopped because the test observer incremented its close count twice for one call. I corrected the observer and excluded that attempt. A fresh, locally signed build of `fb0a50d5` passed signature and display checks. The Mac then locked while the 64 installations were being prepared. The final test app did not launch. No final measurements, menu screenshots or live quit result are claimed. Both attempts removed the test apps, builds, fixtures and profiles and preserved URL handlers.

## Repeat the Checks

Run from the repository root with the staged Node runtime. The interruption test uses temporary, synthetic installations and fake native handles. It extracts the restore function from `src/main.ts` and runs the real catalog and desktop menu controllers. It does not require macOS input or a connected display.

```sh
NODE="$PWD/.stage/node-runtime/bin/node"
D=".beads/reports/2026-12-18-raycast-menu-groups"
"$NODE" node_modules/typescript/bin/tsc --noEmit
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap tests/user-raycast-{menu-comparison-observer,desktop-menu,desktop-menus,menu-prepared-controller,roster-saved-state,menu-state,menu-discovery,menu-lifetime,menu-build,installation-main,menu-refresh-scheduler,menu-prepared-main,desktop-menu-main,menu-idle-main,menu-open-queue-main,menu-refresh-main,menu-refresh-owner,menu-refresh-queue,menu-refresh-state,build-shutdown}.test.ts
"$NODE" --experimental-strip-types --test --test-reporter=tap "$D/boundaries.test.mjs"
"$NODE" --experimental-strip-types scripts/user-raycast-roster-benchmark.mjs --max-capacity-saved-menus
```

The focused suite passed 259 tests with no skips. The clean build passed a 131-test subset and six tests of the measurement tools. The following commands reproduce the checks that originally failed during implementation.

```sh
"$NODE" --experimental-strip-types --test --test-reporter=tap --test-name-pattern="cold restore gives Desktop" tests/user-raycast-desktop-menus.test.ts
"$NODE" --experimental-strip-types --test --test-reporter=tap --test-name-pattern="cold restore discards an unfinished group on quit|cold restore preserves live" tests/user-raycast-desktop-menus.test.ts
"$NODE" --experimental-strip-types --test --test-reporter=tap --test-name-pattern="cold restore uses fresh|cold restore refuses" tests/user-raycast-desktop-menus.test.ts
"$NODE" --experimental-strip-types --test --test-reporter=tap --test-name-pattern="cold restore checks the whole|cold restore keeps a live" tests/user-raycast-desktop-menus.test.ts
"$NODE" --experimental-strip-types --test --test-reporter=tap --test-name-pattern="a replacement started by the last native update" tests/user-raycast-desktop-menus.test.ts
```
