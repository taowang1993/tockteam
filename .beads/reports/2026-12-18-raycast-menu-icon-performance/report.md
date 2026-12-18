# Sharing the Menu Bar Icon Across 64 Buttons

**Keep a separate icon for each button.** Reuse made drawing faster offscreen, but only **one of four** live comparisons met both performance targets. Across eight signed launches on December 18, the median longest pause during restore was **328.1 ms** with separate icons and **324.8 ms** with a shared icon. The direction of the difference changed with launch order.

[Compare the 64 rendered buttons](drawing.png) · [Inspect the live timings](result.json) · [Inspect the drawing timings](drawing.json) · [Review the earlier live highlights](../2026-12-18-raycast-menu-icons/menu-icons.html)

## Live Results

Both versions restored all 64 saved menus. In each pair, sharing had to shorten the pause measured from the start of menu publication by **at least 10 ms** without increasing main thread CPU time in the following **500 ms**. The decision required all four pairs to pass. Positive savings favor sharing. All times are in milliseconds.

| Pair | Ran First | Pause Saved From Publication | Main CPU Saved | Full Restore Pause Saved | Met Both Targets |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | Separate | −1.2 | +16.8 | −2.4 | No |
| 2 | Shared | +37.5 | −112.5 | +29.9 | No |
| 3 | Separate | −18.7 | +17.0 | −18.5 | No |
| 4 | Shared | +35.1 | +7.6 | +31.7 | Yes |

Sharing shortened the pause in both pairs where it ran first. It lengthened the pause in both pairs where it ran second. Four pairs cannot tell us why the order mattered. In pair 2, the separate version used only 16.5 ms of CPU after its first callback. The other seven launches used 162.2–235.8 ms during that part of the window. All launches are included. The inconsistent pauses alone rule out a reliable win.

| Median Across Four Launches per Version (ms) | Separate | Shared |
| --- | ---: | ---: |
| Restore elapsed time | 828.2 | 828.8 |
| Longest pause during the full restore and observation window | 328.1 | 324.8 |
| Menu publication | 108.2 | 107.5 |
| Longest gap after publication | 149.8 | 148.5 |
| Longest pause measured from the start of publication | 259.0 | 256.0 |
| Main thread CPU in the observation window | 327.2 | 319.6 |

The full pause includes the final checks before AppKit creates the buttons. For the comparison, we used the longer of publication plus the wait for the first callback, or any later gap. We sampled every 8 ms for at least 500 ms after the last update. CPU sampling began just after that update. Restore elapsed time excludes app startup and sample data preparation.

## What the Screenshots Show

I inspected [all 256 offscreen button captures](drawing.png). Every light and dark pair matched exactly, including the circle, title and spacing. All 240 additional pixel and layout checks passed. The separate [live comparison](../2026-12-18-raycast-menu-icons/report.md) covers the open menu, highlight and return to rest on two items.

Drawing alone improved in **eight of eight** offscreen pairs. The median paired saving across 64 buttons was **6.53 ms (26.2%)** for drawing and **9.76 ms** including setup and the rest of the pass. That test drew into memory. It omitted catalog validation and the work macOS does to display real menu bar items. We captured images outside the live timing window.

## Finding

One existing finding remains open. There are no new confirmed product findings.

1. **P2 — Restoring 64 saved menus can delay input.** The main thread paused for 295–401 ms across these launches. The restore path runs through `src/user-raycast-desktop-menus.ts`, `src/user-raycast-mac-menu.ts` and `src/user-raycast-menu-native.mm`. Reusing the icon did not consistently reduce this delay. The shipping code is unchanged. The next useful measurement is how [AppKit drawing and menu setup](../2026-12-18-raycast-menu-rendering/report.md) divide the time before and after the first callback.

## Verification

One fresh, locally signed build of `9c766a03` ran in eight separate Desktop processes on the extended iPad display. Each used a new profile, the same 25,415-file sample catalog, the packaged reader and a single test-only native module compiled from that revision. The switch changed only whether newly created buttons reused the first circle. The app archive and packaged bridge matched the [earlier signed build](../2026-12-18-raycast-menu-discovery/signed.json).

Every launch created the same 64 titles and normalized menu contents in the same order. After the final checks, all 64 updates ran in one event-loop turn. After each observation window the test verified 64 distinct native controls, the disabled **Loading…** rows, and either 64 images or one shared image. All 512 menus closed once. No extension child, menu interaction, focus change at the checkpoints or app fault was detected. All processes exited normally. Signature checks passed after testing, the registered app links stayed unchanged and the temporary app, profiles, build and sample files were removed.

All 116 focused tests and three comparison tests passed. To recompute the results from the repository root, run the following commands.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-icon-performance/verify.py
python3 -I -B .beads/reports/2026-12-18-raycast-menu-icons/verify.py
```

To also check the original local records, run the same performance verifier with both evidence directories.

```sh
python3 -I -B .beads/reports/2026-12-18-raycast-menu-icon-performance/verify.py \
  --run '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-icon-64.noindex-y971du7k/run-dwj1avd6' \
  --drawing '/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/mac-icon-64.noindex-y971du7k/drawing-qmehkczk'
```
