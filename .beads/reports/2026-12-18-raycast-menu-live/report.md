# TockLauncher Live Menu Restore

**Ten of ten launches restored and closed all 64 Mac menu buttons.** With groups of eight, the median longest pause fell from **255.7 to 99.8 ms** compared with the earlier all-at-once benchmark. The median time to send the last button update rose from **838.4 to 1,228.0 ms**. The app ran a callback in every one of the 70 breaks.

[Open the screenshot review](menu-restore.html) · [View the full-size comparison](menu-restore.png) · [Inspect the measurements](result.json)

## Timing

Each row gives medians for ten separate signed app launches. Timings are in milliseconds. Both studies used the same menu content, native bridge, 25,415 files, Electron 42.3.0 and extended iPad display. The [earlier study](../2026-12-18-raycast-menu-button-count/report.md) used a test adapter to send updates. The new build uses the scheduling and rechecks in TockLauncher itself. This comparison uses historical controls. The two studies did not run side by side.

| Update Schedule | Longest Pause | Range | Full Restore | Update Span | Main Thread CPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| Earlier, All at Once | 255.7 | 191.1–379.1 | 838.4 | 104.1 | 490.4 |
| Earlier, Groups of Eight | 94.6 | 92.4–103.3 | 1,011.6 | 281.9 | 492.1 |
| Current, Groups of Eight | 99.8 | 86.9–117.2 | 1,228.0 | 466.9 | 620.3 |

**Longest Pause** is the largest gap between callbacks on the app’s main thread through 500 ms after the last update. This measures how long work may wait for the app. Actual keystroke latency and the moment macOS finishes painting were outside this test. **Full Restore** covers discovery and validation through the last button update. **Update Span** starts when TockLauncher hands the buttons to the menu controllers and includes the breaks. **Main Thread CPU** starts at the same handoff and continues for 1.5 seconds after the last update. The columns overlap.

## Performance Finding

One confirmed performance issue remains. This test found no new product defects.

1. **P2 — A restore can still delay input.** The change in `src/user-raycast-desktop-menus.ts` and `src/user-raycast-desktop-menu.ts` reduced the median peak pause by 61%. Restoring all menus took 390 ms longer and used about 130 ms more main-thread CPU over the measured interval. In nine launches the longest pause included the end of validation and the first eight updates. In launch ten it included the seventh group. The median overlap with validation across the ten launches was 70.8 ms. The next place to measure is final validation in `src/user-raycast-catalog.ts` and `src/user-raycast-bundle-files.ts`.

The delay requested between groups is 8 ms. Total elapsed time between groups had a median of 344.3 ms per restore. That includes scheduling, macOS work and checks of pending data. The recordings do not isolate the cost of each.

| Launch | Longest Pause | Full Restore | Validation Within Pause | Group Within Pause | Breaks With a Callback |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 98.1 | 1,262.0 | 70.2 | 1 | 7 |
| 2 | 111.8 | 1,237.9 | 90.2 | 1 | 7 |
| 3 | 86.9 | 1,194.6 | 65.8 | 1 | 7 |
| 4 | 91.5 | 1,203.4 | 71.2 | 1 | 7 |
| 5 | 112.1 | 1,277.6 | 87.5 | 1 | 7 |
| 6 | 97.0 | 1,045.4 | 72.4 | 1 | 7 |
| 7 | 101.4 | 1,052.1 | 66.9 | 1 | 7 |
| 8 | 112.0 | 1,324.6 | 94.6 | 1 | 7 |
| 9 | 96.9 | 1,218.0 | 70.4 | 1 | 7 |
| 10 | 117.2 | 1,243.5 | 0.0 | 7 | 7 |

## Menu Changes and Shutdown

- A live update took over the ninth pending button. Its title stayed **Updated Menu**. All 64 buttons updated once.
- Cancelling or closing after eight updates prevented the remaining 56. Each operation released all 64 menu handles exactly once.
- A replacement started from the eighth update. The first restore stopped and the new one finished all 64 in order. Both sets of handles closed exactly once.
- A shutdown request reached the signed app after update eight in a separate restore on the tenth launch. The test listener cancelled the restore and called the production menu close method. All 64 handles closed and the process exited normally. This used the app’s shutdown message, without a physical keyboard shortcut.

## Native Screenshots

Nine original PNGs show the portion of the macOS menu bar occupied by test items on OpenDisplay — iPad at 2×. The full restore showed two test titles in the available space. Each group then ran by itself. The readings below are left to right. In total 16 distinct titles were visible in the screenshots. The native records verify the full set of 64. The test items disappeared after closing.

| Capture | Visible Items |
| --- | --- |
| All 64 | [Saved benchmark-027, Saved benchmark-005](menu-full-0.png) |
| Group 1 | [Saved benchmark-027, Saved benchmark-005](menu-eight-0.png) |
| Group 2 | [Saved benchmark-003, Saved benchmark-047](menu-batch-2-0.png) |
| Group 3 | [Saved benchmark-018, Saved benchmark-046](menu-batch-3-0.png) |
| Group 4 | [Saved benchmark-058, Saved benchmark-012](menu-batch-4-0.png) |
| Group 5 | [Saved benchmark-038, Saved benchmark-045](menu-batch-5-0.png) |
| Group 6 | [Saved benchmark-050, Saved benchmark-029](menu-batch-6-0.png) |
| Group 7 | [Saved benchmark-042, Saved benchmark-061](menu-batch-7-0.png) |
| Group 8 | [Saved benchmark-013, Saved benchmark-053](menu-batch-8-0.png) |

Each pair showed two circles and two complete titles. The text was faint on the extended display. I checked the numbers in the screenshots against the titles for each group. In every capture the third menu appeared on the left and the first on the right. The full restore and Group 1 produced identical images from different menu windows. The review page prints the numbers separately for readability and links to the original unmodified captures. The other 48 titles were verified in the app logs only.

My capture script used a width variable that shadowed the window library. That error prevented the first attempt from saving any images. The timed observations had already finished for that launch. I corrected the script and checked nine layouts. Two setup attempts stopped before opening the app. One still expected ten launches and another detected SecurityAgent during setup. I checked the process groups and cleanup before retrying. A fresh signed build with the same 208 compiled file hashes provided the screenshots in a separate launch. The timing figures exclude that launch.

## Recheck the Evidence

The test used the production restore controllers and packaged native bridge in a locally signed copy of TockTeam Desktop from `fb0a50d52a1735b298b8db9943fcc28412c5d880`. It used synthetic installations, a fresh profile for each launch and a private observer in the app’s main process. No test menu was clicked and no extension command ran. No test window took focus at either checkpoint. Both builds passed 131 focused tests and six measurement checks each. The build outputs, installations, profiles and synthetic data were removed. The app’s registered link handlers stayed unchanged.

Run from the repository root. The second command also verifies the original local logs, including the separate screenshot session.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-live/verify.py
python3 -I -B .beads/reports/2026-12-18-raycast-menu-live/verify.py --run \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-final-groups.noindex-539rn9hr/run-45pnjoqg" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-final-groups.noindex-k6_wpf_r/run-0u4888bz"
```

The focused checks ran in each clean build directory. The timing command used a temporary copy of the repository’s benchmark script with the signed app observer attached.

```sh
NODE="/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node"
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-build.test.ts
"$NODE" --experimental-strip-types scripts/measure-menu.mjs --max-capacity-saved-menus
```
