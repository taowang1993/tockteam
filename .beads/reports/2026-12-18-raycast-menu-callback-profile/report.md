# Where the 64-Menu Restore Pauses

The longest pause spanned the end of validation, creation of all 64 buttons and the wait for the first callback in **all eight launches**. The four launches without Time Profiler had a median longest pause of **341.8 ms**. In those launches, button creation took **107.6–110.9 ms**. The following wait varied much more, from **63.8 to 246.8 ms**. In the recordings, macOS was still setting up menu bar copies and drawing buttons after the app had resumed processing events.

An early callback can hide a later stall. In launch 5, the first callback arrived after 63.8 ms, followed immediately by a 146.6 ms gap. Launch 8 took 246.8 ms to reach the first callback and its largest later gap was only 33.3 ms. The two used similar amounts of main-thread CPU over the whole observation window, 333.4 and 328.9 ms.

![Timeline of all eight launches relative to the final menu update. The table below gives the values.](timeline.svg)

## Timings

Times are in milliseconds. The first three timing columns show the parts of the full pause. Final checks include only the part of validation inside that pause and the transition to button creation. The observer recorded the end of the full pause about 0.1 ms after the first callback. The last two columns show the longest gap after the first callback and the main-thread CPU used over the full observation window. Neither should be added to the full pause.

| Launch | Recording | Final Checks | Create Buttons | Wait for Callback | Full Pause | Longest Later Gap | CPU in Window |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Plain | 71.2 | 107.6 | 223.6 | 402.5 | 68.3 | 325.0 |
| 2 | Profiled | 74.0 | 115.6 | 16.1 | 205.8 | 133.1 | 342.8 |
| 3 | Profiled | 110.0 | 110.4 | 198.3 | 418.8 | 57.0 | 340.2 |
| 4 | Plain | 72.4 | 107.9 | 100.8 | 281.2 | 113.1 | 324.9 |
| 5 | Plain | 86.6 | 110.3 | 63.8 | 260.8 | 146.6 | 333.4 |
| 6 | Profiled | 71.9 | 114.4 | 141.8 | 328.2 | 67.4 | 342.8 |
| 7 | Profiled | 73.0 | 112.9 | 133.9 | 319.9 | 58.9 | 351.5 |
| 8 | Plain | 66.0 | 110.9 | 246.8 | 423.8 | 33.3 | 328.9 |

Each adjacent pair contains a plain and a profiled launch. The order reversed between pairs. With Time Profiler attached, main-thread CPU over the window rose by **9.4–22.7 ms** in every pair. The full pause went up in two pairs and down in two. Use the plain runs to estimate the delay on this Mac. The profiles help identify where the work occurred.

## What the Main Thread Was Doing

The first three rows cover separate intervals in the four profiled launches. Each sample is a snapshot of a running main thread. The last row zooms in on the longest later gap in each launch and is already included in the row above.

| Interval | Button Drawing | Other Replica Redraw | Other Scene Setup | Other Status Item | Other Core Animation Commit | Other Work | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Creating buttons | 0 | 0 | 74 | 231 | 0 | 101 | 406 |
| Last update to first callback | 109 | 18 | 56 | 9 | 126 | 97 | 415 |
| Rest of the observation window | 239 | 90 | 160 | 45 | 190 | 234 | 958 |
| Longest later gaps only | 74 | 30 | 44 | 13 | 64 | 49 | 274 |

[The classifier](groups.js) assigns a sample to its first matching column from left to right. A button drawn while connecting a menu bar copy counts once under drawing. AppKit status-item work or Core Animation commits appeared in **318 of 415** samples before the first callback and **724 of 958** afterward. Excluding 5 ms at both ends of each interval gave **307 of 380** and **707 of 930**. In the longest later gaps the counts were **225 of 274**, or **206 of 244** with the same trim.

Of the 348 button drawing samples after creation, 159 included image drawing, 88 included title drawing and 101 included neither named operation. The callers included a Core Animation commit in 140 samples, connection of a new menu bar copy in 130, a timer update in 54 and a settings update in 24. Drawing alone accounted for about a quarter of the running samples after the final update. Samples cannot identify the cost of a single button, the number of redraws, or the savings from any change. A commit may include unrelated screen updates.

There was also file work immediately before button creation. Within the part of final validation that overlapped the full pause, **233 of 306** running samples included `__open` or `lstat`. Excluding 5 ms at both ends left **217 of 285**. These stacks identify file operations. They do not show that a particular check was redundant.

## Finding and Next Experiment

One existing finding remains open. There are no new confirmed product findings.

1. **P2 — Restoring 64 saved menus can delay input.** The main thread paused for 260.8–423.8 ms in the plain runs. The path spans `src/user-raycast-desktop-menus.ts`, `src/user-raycast-mac-menu.ts` and `src/user-raycast-menu-native.mm`. The delay is reproduced on `2a3effae`. No product change was made or timed.

For the next diagnostic, keep the same 64 validated entries and compare creating 8, 16, 32 and 64 native buttons in the test harness. Hold the displays, menu order, titles and icons fixed. Measure the full pause, longest later gap and main-thread CPU for each size. That will show how much of the delay grows with each additional button. Keep all checks and all 64 menus in the product. [The previous icon experiment](../2026-12-18-raycast-menu-icon-performance/report.md) found no consistent benefit from sharing the icon.

## Verification

The December 18 run used a fresh, locally signed macOS arm64 build with Electron 42.3.0. All 208 compiled files matched the prior build. Each launch used a fresh profile on the extended iPad display. All eight restored the same 64 menu payloads in order and closed each button once. No menu interactions or extension launches were observed. The test windows were nonfocusable, and both focus checks passed on every launch. The app signature passed again after the trials. All processes retired normally, link handlers were unchanged and the temporary build, installation, traces, test data and profiles were removed.

Both modes used the same six timing markers and the original menu bridge. An 8 ms timer followed the first callback until at least 500 ms after the last update. CPU timing began just after that update. Callback gaps measure responsiveness indirectly. They include scheduling delays and do not time a physical keystroke. No screenshots were taken during timing. The [live icon screenshots](../2026-12-18-raycast-menu-icons/menu-icons.html) cover a separate visual check.

Time Profiler attached only to the test app. Each interval required a matching process, main thread and marker pair. All 12 intervals aligned to the app clock within 0.07 ms. The separate clock control matched within 0.16 ms and rejected an incorrect marker image, location, process and interval length.

[Review the measurements](result.json) or run the offline checks from the repository root. All 116 focused menu tests and three classifier tests passed.

```sh
D=.beads/reports/2026-12-18-raycast-menu-callback-profile
.stage/node-runtime/bin/node --test --test-reporter=tap "$D/groups.test.mjs"
python3 -I -B "$D/verify.py"
```

To compare the summary with the 98 original local records, including the cleanup receipts, run the following from the same directory.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-callback-profile/verify.py \
  --run '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-profile-phases.noindex-0ppqgnfn/run-nazhhmiu'
```

The focused suite ran in the isolated source copy with this command.

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-build.test.ts
```
