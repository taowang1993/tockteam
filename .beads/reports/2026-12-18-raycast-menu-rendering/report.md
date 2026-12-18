# Mac Menu Drawing After Restore

The app’s main thread was busy for **78–88% of the wait for its first callback** on the latest signed build. Older profiles point to both drawing the buttons and setting up their macOS menu bar copies. The data do not isolate a single slow setter. Keep the titles, icons and menu behavior intact.

## Latest Signed Build

The [three signed launches](../2026-12-18-raycast-menu-discovery/signed.json) of `0ab11d0b` restored the maximum 64 saved menus. Times in milliseconds start when the last update returned. The CPU clock starts just after that boundary. The residual includes scheduling, waiting and measurement differences. It does not identify a particular wait.

| Launch | First Callback | Main CPU Before Callback | Residual | Main CPU After Callback | Longest Later Gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 270.1 | 221.9 | 48.3 | 111.6 | 50.4 |
| 2 | 210.0 | 184.4 | 25.6 | 152.8 | 66.8 |
| 3 | 236.5 | 184.3 | 52.2 | 120.5 | 30.2 |

An 8 ms timer and a 500 ms observation window captured the later work. The full pause, including final validation and publication, lasted 389.7–432.8 ms. The first callback used here precedes the outer observer’s final sample by about 0.1 ms. No physical keystroke was timed.

## Where the Time Goes

The [December 18 profile](../2026-12-18-raycast-mac-menu-trace/result.json) preceded the discovery change. Across its three longest post-publication gaps, **388 of 446** running samples included an AppKit status item or a Core Animation commit after trimming 5 ms from each end. Using the recorded first matching frame group, 76 fell under replica redraw, 92 under scene connection, 58 under button drawing, 19 under other status item calls and 143 under remaining commits. A replica or scene sample can itself contain drawing work. The same union was 401/470 without trimming and 369/420 with 10 ms trimmed per edge. The second launch’s longest gap began **after** its 13.6 ms first callback.

I decoded the [November 10 comparison](../launcher-saved-menu-scene-attribution/assessment.json) separately to identify callers of the drawing function. Its two full-content passes contained 129 button drawing samples out of 595 running main-thread samples. Each drawing sample contributes to exactly one column in its row below.

| Observation | Core Animation Commit | New Menu Bar Copy | Settings Update | Timer Update | Total Draw Samples |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before first callback | 36 | 14 | 0 | 7 | 57 |
| After first callback | 19 | 30 | 13 | 10 | 72 |

The last three paths all ran through AppKit’s replica redraw. They account for **53 of 72** later drawing samples. Of the 129 drawing samples, 58 included image drawing, 32 included title drawing and 39 contained neither named operation. Each sample describes a stack at one instant. The counts cannot establish how often an individual button was drawn or how much time a change would save. No individual menu can be identified from the samples.

## What Changes With the Button Content

I recomputed each gap **starting after publication**, taking the larger of the first interval and every subsequent interval in the 500 ms window. Earlier comparisons included publication in the first gap. The compact tests kept the same 64 item widths, menu rows and tooltips and varied the displayed title and icon. They omitted full catalog authentication.

| Earlier Signed Session | Normal and Blank Pairs | Median Extra Gap With Both Title and Icon | Median Extra Main CPU in Window |
| --- | ---: | ---: | ---: |
| [Content control](../launcher-saved-menu-button-content-control/report.md) | 4 | 89.5 ms | 71.5 ms |
| [Four variants](../launcher-saved-menu-button-four-arm/report.md) | 4 | 96.8 ms | 51.9 ms |
| [Recorded stacks](../launcher-saved-menu-scene-attribution/report.md) | 2 | 71.7 ms | 45.1 ms |

All 10 normal passes had a longer post-publication gap than the corresponding blank pass. The paired difference ranged from 15.4 to 144.2 ms with a median of 89.5 ms. Nine used more CPU. The median gap difference was **42.3 ms** in the five normal-first comparisons and **123.7 ms** in the five blank-first comparisons. Run order, session conditions and the small sample limit interpretation. Even blank passes had gaps of 37.6–156.9 ms. Removing content was a diagnostic control and gives no reliable estimate of savings from a product change.

In the four blocks that separated content, adding an icon to an existing title increased the gap in three blocks. Adding a title to an existing icon increased it in two. A title alone used 17.5–28.7 ms more main-thread CPU than a blank button in all four blocks. No single content change consistently explains the pause.

## Finding and Decision

There is **one confirmed finding**, previously reported. There are no new product findings.

1. **P2 — Restoring 64 menus can delay input.** The final restore in `src/user-raycast-desktop-menus.ts` publishes through `src/user-raycast-mac-menu.ts` and `src/user-raycast-menu-native.mm`. The main thread remains busy after the update returns, delaying other callbacks. The issue remains open. The latest timing records contain no function-level profiles. This investigation changed no application code.

The next useful test is a visible highlight comparison of the original and [shared system icon](../launcher-saved-menu-symbol-reuse/report.md) on a live menu bar item. The [earlier source-view capture](../launcher-live-shared-symbol-pixels/report.md) missed the highlight even on the reference button. Verify a visible change on the reference first. If appearance and tracking match, test the candidate in both orders on the same Mac, retaining all 64 titles, icons, final checks and same-turn publication. Measure the longest gap and CPU over the entire window. Compare the results for each order separately.

## Verification

The [replay](replay.py) checks [12 signed launches](result.json) from the [original timings](../2026-12-18-raycast-mac-menu-performance/result.json), December profile, [baseline](../2026-12-18-raycast-menu-discovery/result.json) and latest build. All four sessions used the same native bridge and the same 64 normalized menu payloads. I also verified all 24 original launch and native receipt hashes, all three phase receipt hashes and the 768 title-to-payload matches. The native drawing code from `symbol` through the code before module registration is identical at `f1d14a12` and `0ab11d0b`. The builds and test setups differ.

The first command uses only repository evidence. The second includes the original archived XML, checks the file hashes against the existing export record, and verifies all 1,118 running samples against the eight earlier phase totals. Run from the repository root with Python 3.10 or newer.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-rendering/replay.py --check
python3 -I -B .beads/reports/2026-12-18-raycast-menu-rendering/replay.py --archive '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-scene-attribution.noindex-iwE8EL/accepted' --check
```

This offline replay launched no application and created no temporary installation, profile or build.
