# Overnight Menu Restore Check

**All 960 cases passed twice.** The first pass took 9 h 7 min 57 s. The second repeated the same cases about a second apart. Across both passes, every interrupted or changed menu recovered on the next clean restore. The separate 301-test launcher suite also passed.

**Keep the current eight-at-a-time schedule.** The [36 signed Mac launches](../2026-12-19-raycast-menu-first-timer/report.md) showed that a 1 ms break shortened the longest pause by a median of 9.15 ms but delayed the first button after validation by 12.52 ms. Using the Mac folder checker earlier [saved less than 1 ms on the scan](../2026-12-19-raycast-menu-discovery-walk/report.md) at the paired median and gave no reliable improvement to the first update. The experiments left the production code and installed launcher unchanged.

## What Ran

The [exercise](exercise.mjs) used 64 temporary, inert installations, the real catalog, the Mac file reader and folder checker, and the launcher’s menu controllers. Simulated menu handles recorded every update, close and open request. This tested how the controller responds to changes, cancellation and shutdown signals. It did not draw macOS menus, run extension commands, send keystrokes, or quit the user’s app.

Each pass covered all 56 buttons that wait on the current schedule and all 64 buttons that wait on the 1 ms trial. The first eight buttons are immediate on the current schedule. The [case list](cases.mjs) tried eight changes at every position that could be affected during a pause.

- **Edit and remove** checked the updated title, omitted the removed neighbor and opened only the edited entry.
- **Change the launch arguments** and **disable the installation** each stopped the affected group before its first update.
- **Retire the restore** and **close all menus** each discarded the unfinished work.
- **Replace the restore** gave the new generation all 64 buttons.
- **Transfer a handle to a live session** preserved that session when an unrelated session closed.
- **Fail one close** left one inactive handle for a successful retry.

After every case, a clean restore produced all 64 original buttons in order. The exercise checked that unpublished and closed handles were inert, opening an item selected its own saved arguments, and closing before launch cancelled the request.

## Counts and Resources

Each pass made **2,040 restore attempts**. This includes 960 initial attempts, 120 replacements and 960 clean recoveries. It reserved and closed 130,560 handles. All 32,640 groups of background reads were collected. The [independent count checks](evidence.mjs) matched the actual reads, folder walks and updates for every case.

| Measurement | Overnight | Rapid Repeat |
| --- | ---: | ---: |
| Duration | 9 h 7 min 57 s | 16 min 39 s |
| Target time between cases | 34.28 s | 1.04 s |
| Handles closed | 130,560 | 130,560 |
| Button updates | 101,888 | 101,888 |
| Folder walks | 1,263,960 | 1,263,960 |
| Open file descriptors | 12 | 12 |
| JavaScript heap after collection | 9.52–10.06 MiB | 9.60–9.84 MiB |
| Resident memory | 131.30–135.95 MiB | 245.80–254.19 MiB |

Each pass included an initial sample and 32 checkpoints, one after each 30 cases. The table shows the range across the 32 checkpoints. No timer or immediate callback remained pending at a checkpoint. Memory was sampled between cases after explicit garbage collection. The rapid repeat held more resident memory, reaching 254.19 MiB. Its JavaScript heap stayed below 10 MiB across the 32 checkpoints. These readings do not establish a leak or measure peak demand during a restore or memory retained by AppKit.

## Verification

The [verifier](verify.mjs) checks the [saved counts and resource samples](result.json) against the independent predictions. With access to the original logs, it also checks every case, source hashes, the reader build, process exits, and removal of both temporary catalogs and reader builds. Both passes used the same product sources and native reader digest.

The first two rehearsals exposed assumptions in the harness about the legacy directory and the default launch type. The corrected rehearsal passed 24 cases. The seven case checks and five evidence checks failed against empty implementations and passed with the completed checks. The 301 related tests had zero failures, skips or cancellations.

From the repository root with Node 24, use the following commands.

```sh
D=.beads/reports/2026-12-19-raycast-menu-recovery
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/cases.test.mjs" "$D/evidence.test.mjs"
"$NODE" "$D/verify.mjs"
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-action-keys.test.ts tests/user-raycast-menu-artwork.test.ts \
  tests/user-raycast-menu-build.test.ts tests/user-raycast-menu-comparison-observer.test.ts \
  tests/user-raycast-menu-discovery.test.ts tests/user-raycast-menu-event.test.ts \
  tests/user-raycast-menu-image-contract.test.ts tests/user-raycast-menu-image-data.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-prepared-controller.test.ts \
  tests/user-raycast-menu-projection.test.ts tests/user-raycast-menu-raster.test.ts \
  tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu.test.ts \
  tests/user-raycast-catalog.test.ts tests/user-raycast-install-selection.test.ts \
  tests/user-raycast-install.test.ts tests/user-raycast-owned-directory.test.ts \
  tests/user-raycast-roster-saved-state.test.ts tests/user-raycast-command-shortcut-state.test.ts \
  tests/user-raycast-refresh-now-state.test.ts
```

The following command also checks the original receipts on the measurement Mac.

```sh
"$NODE" "$D/verify.mjs" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-recovery.noindex-d87qgjn9" | cmp - "$D/result.json"
```
