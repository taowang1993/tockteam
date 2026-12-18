# Why Restoring Mac Menus Can Delay Input

**Try updating eight buttons at a time.** With all 64 saved menus restored, this reduced the median longest pause from **255.7 to 94.6 ms** (63%). All ten paired trials improved. Median time to finish the restore increased from **838.4 to 1,011.6 ms**. This was an experiment with synthetic menus. The shipping app is unchanged.

## Confirmed Finding

One confirmed finding remains open in `tockteam-qwzg.8.14.2`.

1. **P2 — Restoring 64 saved menus can delay input.** The main thread that handles input also checks saved menus and creates macOS buttons. With 64 active menus, the longest gap between callbacks ranged from 220.6 to 399.7 ms. Reproduced on `0cd2d72731a8a187eb5b6ee5c1cfe0547c019d86`. The affected path runs through `src/user-raycast-desktop-menus.ts`, `src/user-raycast-mac-menu.ts` and `src/user-raycast-menu-native.mm`. A diagnostic adapter reduced the delay. A production fix still needs implementation and verification.

![The dots show all 150 launches. With eight buttons per group, all ten longest pauses were between 92.4 and 103.3 milliseconds.](counts.svg)

## What Slows Down Restore

Two separate experiments isolate the cost of validating saved menus and the cost of updating the menu bar. Both used the same collection of 64 synthetic installations plus an inactive legacy fixture. Every launch ran discovery across the collection.

- **Keep validation fixed.** Validate all 64 and hand off all 64 menu descriptions. Only the first N create real macOS buttons. With zero buttons the peak was already 72.6 ms. The final part of validation overlapped the largest gap through the first callback by 70.9 ms.
- **Change the active set.** Keep the saved data and change which installations are active before each launch. Validate the active set and create a button for each active menu. A single active menu uses the in-process reader. Larger sets use batches of eight.
- **Compare the two eight-button rows.** Button setup was similar at 17.0 and 16.2 ms. The overlap with final validation fell from 71.7 to 9.0 ms when only eight menus were active. The median peak fell from 93.4 to 32.0 ms. Optimizing button creation alone leaves the cost of checking all 64.

Times are in milliseconds. Each row gives the medians of ten launches and the minimum and maximum of the longest pause. Setup spans controller handoff through the last update. Later gap is the longest interval after the first callback in the following 500 ms. CPU is main-thread CPU time in that window. Restore measures elapsed work through the final update, excluding the observation windows. These intervals overlap.

### Validate All 64 Saved Menus

| Native Buttons | Longest Pause | Range | Setup | Later Gap | CPU | Restore |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 | 72.6 | 67.9–96.5 | 1.1 | 10.2 | 4.8 | 734.0 |
| 8 | 93.4 | 91.1–98.5 | 17.0 | 20.0 | 58.0 | 751.6 |
| 16 | 116.5 | 109.3–144.0 | 28.0 | 41.5 | 94.8 | 756.1 |
| 32 | 221.5 | 160.3–274.7 | 55.0 | 48.5 | 174.5 | 785.4 |
| 64 | 241.5 | 207.6–429.8 | 109.0 | 132.0 | 333.6 | 877.2 |

### Validate the Active Menus

| Active Menus | Longest Pause | Range | Setup | Later Gap | CPU | Restore |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 20.7 | 19.5–22.3 | 4.0 | 10.3 | 15.8 | 441.7 |
| 8 | 32.0 | 28.2–35.4 | 16.2 | 20.1 | 57.2 | 486.6 |
| 16 | 67.7 | 58.0–86.5 | 29.5 | 46.8 | 93.9 | 536.6 |
| 32 | 180.5 | 111.8–207.8 | 54.3 | 60.0 | 175.7 | 636.3 |
| 64 | 296.1 | 220.6–399.7 | 107.8 | 97.2 | 333.0 | 837.0 |

The [earlier profile](../2026-12-18-raycast-menu-callback-profile/report.md) showed macOS continuing to draw buttons after control returned to the app. In trial 39 of the fixed experiment, the first callback came after 18.8 ms, immediately followed by a **238.0 ms** gap. Stopping at the first callback would have missed the largest pause.

## Can the App Process Events Between Updates?

The third experiment retained all 64 controllers and completed their checks and handoff in the original turn of the event loop. A [test adapter](scale.mjs) checked the content and order of all 64 synthetic menu descriptions, then sent the original updates to the native bridge in groups. It requested an 8 ms timer between groups. At least one observer callback ran in **260 of 260** breaks. The control used the same adapter with one group and no timer.

The update span includes waits between groups. CPU starts at controller handoff and runs through 500 ms after the last update. The last column includes a further second of observation.

| Buttons per Group | Groups | Longest Pause | Range | Update Span | Restore | CPU | CPU With Extra Second |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 64 | 1 | 255.7 | 191.1–379.1 | 104.1 | 838.4 | 430.8 | 490.4 |
| 32 | 2 | 178.6 | 168.0–225.5 | 159.5 | 912.2 | 435.6 | 473.8 |
| 16 | 4 | 117.8 | 111.9–139.2 | 205.6 | 933.8 | 439.8 | 473.2 |
| 8 | 8 | 94.6 | 92.4–103.3 | 281.9 | 1,011.6 | 477.3 | 492.1 |
| 4 | 16 | 87.3 | 81.3–103.4 | 353.5 | 1,099.6 | 445.8 | 490.1 |

Within each five-launch block, groups of eight reduced the peak by a median **161.9 ms** and added **173.2 ms** to restore compared with one group of 64. Paired differences are calculated before taking the median. Groups of four saved a further 8.1 ms of peak time but finished 89.0 ms later in the median pair. Eight finished sooner than four in nine of ten blocks. The worst observed pauses were nearly identical at 103.3 and 103.4 ms.

Grouping spreads the work over time. Including the extra second, median CPU was 492.1 ms for groups of eight and 490.4 ms for one group. Four launches had a gap above 50 ms during that extra second. The largest was 91.9 ms in the single-group control. None occurred with groups of eight. No follow-up gap exceeded its launch’s earlier peak.

## Limits and Next Experiment

The longest pause measures the biggest gap between main-thread callbacks from the start of restore through the first 500 ms after the last button update. It estimates how long input could wait. Physical keystroke latency, pixel visibility and interaction with partially restored menus remain unmeasured. No profiler, screenshots or menu interactions ran during these timings. [Earlier icon screenshots](../2026-12-18-raycast-menu-icons/menu-icons.html) cover the separate highlight and icon reuse check.

The three studies ran sequentially on one Mac. Their 64-button baselines varied. Use the control within each study for comparisons. In particular, the third study also changed when the bridge received updates.

Prototype groups of eight behind a test switch. Preserve the existing checks before handing off controllers. Before each delayed update, confirm that the same installation still owns the menu. Test disabling, editing, replacing, starting a newer restore and quitting between groups. Stale updates must never revive a menu or leave a button behind. Compare against an unmodified build and check both the longest pause and the time to the last update. Separately capture partial, complete and closed states.

## Verification

Each study ran ten blocks of five fresh launches. Each size appeared once per block, twice at each position and twice after every other size within blocks. All 150 measured launches exited normally. The tests checked 5,610 native buttons for a single update and close, and recorded no menu actions or extension child processes.

The three ad hoc signed builds matched across 208 compiled files, application archive and native bridge. Signatures passed before and after measurement. Each arm64 Electron 42.3.0 session ran on the extended OpenDisplay — iPad at 1366 × 1024 with a fresh profile, preserved home directory and `--use-mock-keychain`. Test windows were nonfocusable and neither focus checkpoint saw a focused app window. All disposable installations, profiles, fixtures and build outputs were removed after exit.

Two incomplete attempts are outside these results. A revision mismatch stopped one before launch. An observer assumption stopped the first grouping attempt on its second launch. A timer could run after the elapsed-time reading and before the final callback. The revised observer identifies the reading when the callback is scheduled, retains intervening timer samples and has a regression test. Both attempts have cleanup receipts. The corrected grouping experiment started again from trial one and retained all 50 launches.

[Trial data and paired summaries](result.json) include the original record digests. From the repository root, run the six grouping tests, seven offline regression tests and summary verification with these commands.

```sh
D=.beads/reports/2026-12-18-raycast-menu-button-count
.stage/node-runtime/bin/node --test --test-reporter=tap "$D/scale.test.mjs"
python3 -I -B "$D/test_verify.py"
python3 -I -B "$D/verify.py"
```

To check all 746 original local records, including build, placement, timing and cleanup receipts, use the same directory variable.

```sh
python3 -I -B "$D/verify.py" \
  --run '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-button-count.noindex-5fiksz9d/run-ujguxfhc' \
  --run '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-saved-count.noindex-fyxqmzfx/run-0kder29y' \
  --run '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-draw-turns.noindex-wo1ww7qt/run-ivkkilea'
```

Each isolated build passed 116 focused tests. The first two studies each passed four measurement tests and the grouping study passed six. The focused command ran in each isolated source directory.

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-build.test.ts
```
