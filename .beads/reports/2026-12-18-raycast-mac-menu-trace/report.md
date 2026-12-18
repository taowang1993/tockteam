# Mac Menu Restoration on the Main Thread

All three launches restored and closed **64 saved menus**. After the final menu update, **783 of 990 running main-thread samples (79.1%)** contained an AppKit status-item frame, a Core Animation transaction commit, or both. Much of this work can occur after the app first gets control back. A test that ends at the first callback can miss a substantial pause.

## Timing

Times are in milliseconds. Restore ends at publication. The longest pause spans part of that work and can extend into the 500 ms observation window. The columns overlap.

| Launch | Restore | Longest Pause | Publish 64 Menus | Wait for First Callback | Longest Later Gap | Main Thread CPU in Observation Window |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,771.7 | 381.0 | 109.2 | 202.3 | 23.3 | 320.3 |
| 2 | 1,382.9 | 219.0 | 104.4 | 13.6 | 163.8 | 334.5 |
| 3 | 1,347.6 | 393.6 | 108.9 | 191.3 | 49.1 | 339.6 |

Launch 2 reached the first callback in 13.6 ms. The following gap lasted 163.8 ms. In that launch, all 174 post-publication samples with AppKit status-item frames fell **after** the first callback. In launches 1 and 3, the longest delay after publication came before that callback.

## Stack Samples

The counts below show samples with a status-item frame or transaction commit divided by all running main-thread samples in each interval. Each sample has a weight of 1 ms. A sample with both counts once.

| Launch | During Publication | Until First Callback | Rest of Observation Window | Whole Observation Window |
| --- | ---: | ---: | ---: | ---: |
| 1 | 79 / 99 | 141 / 167 | 121 / 155 | 262 / 322 |
| 2 | 73 / 100 | 5 / 13 | 251 / 316 | 256 / 329 |
| 3 | 74 / 103 | 136 / 160 | 129 / 179 | 265 / 339 |

Across the three observation windows, 542 samples contained AppKit status-item frames and 328 contained Core Animation commits. The groups overlapped in 87 samples. AppKit work included connecting menu bar items to their scenes (297 samples), redrawing replicas (214) and drawing buttons (228). These counts overlap. A stack shows what was running at the sample time. It cannot assign all elapsed time to a single function.

For an additional check, we aligned the longest gap after publication in each launch to the corresponding trace interval by elapsed time. Excluding 5 ms at both edges gave 140 of 162, 115 of 133 and 133 of 151 samples with a status-item frame or transaction commit. In the second launch, this specifically covers the later gap. The [measurements](result.json) include the same calculation with 0 and 10 ms removed from each edge.

## Finding

One previously reported performance issue was reproduced. There were zero new product findings.

1. **P2 — Restoring many saved menus can delay input.** The longest observed gap in each launch spanned final checks in `src/user-raycast-desktop-menus.ts`, native publication through `src/user-raycast-mac-menu.ts` and `src/user-raycast-menu-native.mm`, and the wait for the first callback. AppKit and Core Animation continued working after publication. The issue remains open. No product code changed. Future comparisons should preserve final validation and the same 64 visible menu contents, and measure the longest gap and CPU use through the entire observation window. Launch 2 illustrates why an earlier first callback alone cannot establish an improvement.

## Verification and Limits

- On December 18, 2026, revision `731dd71914b0f2e2fd13755791ba0b1ac07ab6b2` produced a locally signed arm64 app on macOS 26.6.2 with Electron 42.3.0. All 208 compiled files, the native bridge and 64 normalized menu payloads matched the [previous signed run](../2026-12-18-raycast-mac-menu-performance/report.md). The isolated app used a new profile on each launch and one verified synthetic data set. No test window held focus at either checkpoint on the extended Sidecar display. The process monitor observed no extension child, and no menu action fired.
- Time Profiler recorded only the verified test process. Six native markers per launch bounded publication, the first callback and the remainder of the observation window. The decoder checked the marker binary, event locations, process and main thread. All nine measured intervals agreed with the app clock within 0.060 ms. Two independent control recordings supplied six valid intervals. Four altered controls were rejected.
- All 112 focused menu tests passed. Separately, 255 shortcut tests passed across 44 files. These automated tests provide no new evidence of physical keyboard behavior.
- An earlier preparation stopped before launch because the isolation check expected the previous revision. The corrected check verified the intended revision. Both preparations were cleaned up. All three app processes and their recorders exited normally, signature checks passed before and after measurement, URL handlers stayed unchanged, and the temporary installations, profiles, synthetic data, raw traces and builds were removed.
- The profiler adds overhead. This diagnostic measures event-loop gaps and sampled CPU activity inside an instrumented restore. Actual input latency, visible repaint time, relative speedup and release performance remain unverified.
