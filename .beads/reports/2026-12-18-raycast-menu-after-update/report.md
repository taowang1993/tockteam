# What Delays the Last Menu Update?

**Keep the native folder checks and the eight-button groups.** The [earlier comparison](../2026-12-18-raycast-menu-directory-walk/report.md) found a 16.21 ms increase in the longest pause in the half-second after the last update. In a fresh signed build, the same measure fell by 6.01 ms. Across both runs the narrow measure was still 3.27 ms higher, with nine of 16 pairs slower. These data leave room for a smaller slowdown in that interval.

The longest gap over the entire observation fell by **4.90 ms** at the median and improved in 14 of 16 pairs. In 24 of the 32 unprofiled launches, that gap covered the end of validation and the first eight updates. Only four peaks crossed the last update. The next place to look is the [synchronous validation and first group](../../../src/user-raycast-desktop-menus.ts#L162), where the main thread still spends about 60 ms on validation alone.

![Paired changes in the longest pause. The half-second result changes direction between experiments. The overall peak falls in both.](comparison.svg)

## What the Mac Was Doing

In four separate Time Profiler recordings, **131 of 154 running main-thread samples** inside the four longest post-update gaps showed AppKit status item work or a Core Animation commit. The stacks included connecting menu bar items, drawing buttons and updating copies of the buttons for display. Both versions showed this pattern. Removing 5 ms from each end of each gap left 107 of 119 such samples.

| Launch | Folder Checks | Gap Start After Last Update | Gap Duration | Menu or Graphics Samples |
| --- | --- | ---: | ---: | ---: |
| 17 | TypeScript | 254.72 ms | 25.00 ms | 17 of 20 |
| 18 | Native | 76.25 ms | 17.65 ms | 11 of 13 |
| 19 | Native | 0.00 ms | 87.92 ms | 67 of 81 |
| 20 | TypeScript | 0.00 ms | 49.89 ms | 36 of 40 |

The native folder helper had finished all 280 deferred checks before the last eight buttons began updating in each native recording. Its last call ended 15.11 and 15.34 ms before the last update finished. Across all four recordings, 66 of 263 samples inside the uninterrupted gaps spanning the final update contained the native menu module. After the final update, none of 769 samples contained it. The folder checks can still affect when macOS gets time to draw.

The profiler sampled the test app's main thread. It cannot establish how long the screen took to repaint, the latency of a physical keypress, or the cause of every unsampled interval. The four recordings are excluded from all timing comparisons.

## How the Timer Changes the Result

A gap is the elapsed time between two observations on the app's main thread. The original half-second timer starts at the end of the last native update. If a pause is already underway, it only measures the remainder. In launch 19, the previous callback was 26.38 ms before the update ended and the next was 87.92 ms afterward. Together they form one 114.30 ms gap.

The additional measurements merge the two observers' callback timestamps. They discard synchronous clock reads, preserve real callbacks on either side of the last update, and include the actual timer callback that reaches each deadline. The first row below preserves the original timer unchanged. The remaining gap rows give different views of the same launches.

| Measurement | Earlier 8 Pairs | New 8 Pairs | All 16 Pairs | Pairs Shorter |
| --- | ---: | ---: | ---: | ---: |
| First 500 ms after the last update, original timer | +16.21 | −6.01 | +3.27 | 7 |
| Single gap spanning the last update | −0.18 | −1.52 | −0.64 | 9 |
| Later gaps in the first 500 ms, excluding that spanning gap | +3.60 | +3.73 | +3.60 | 7 |
| First 500 ms including the whole spanning gap | −0.19 | −2.88 | −1.88 | 10 |
| Same window plus the next second | −0.40 | −4.32 | −2.88 | 10 |
| Entire observation from restore through both timers | −3.84 | −5.59 | −4.90 | 14 |
| Main-thread CPU over both post-update timers | −2.52 | −3.11 | −2.52 | 9 |
| Synchronous final validation | −4.84 | −5.06 | −5.00 | 14 |
| Restore time through the last update | −34.00 | −10.58 | −25.27 | 11 |

Values are median changes in milliseconds. Each difference is native minus TypeScript within neighboring launches. A negative value means a shorter pause or less time. Each run reversed which version went first in successive pairs. The pooled column uses all 16 differences. These are repeated measurements on one Mac.

## Verification

The repeat used revision `8fe39d43` and Electron 42.3.0 on macOS arm64 with an extended iPad display. All 208 compiled files, the app archive and the native menu module matched the earlier build. Both versions restored the same 64 saved menus in groups of eight from a 25,415-file catalog. The test supplied the directory helper for the native version only. No production code changed in this investigation.

All 20 fresh launches restored the 64 menus in order and updated and closed each button exactly once. The app exited normally every time. Neither focus checkpoint found a focused test window. No menu interaction, extension process or screenshot capture occurred during timing. The signature passed before and after the trials. URL handlers stayed unchanged. The supervisor verified process exit and removed the build, test installation, catalog, profiles and raw Instruments traces.

The profiler marked publication, the first 500 ms and the next second in the test app. Each marker interval agreed with its JavaScript duration to within 0.023 ms. The [sample classifier](../2026-12-18-raycast-menu-callback-profile/groups.js) flags status items and commits anywhere in the stack. The verifier counts their union once per sample. All sample counts use half-open intervals anchored to the final update.

The build passed 139 focused tests and six observer checks. The five new checks failed against empty implementations before passing. From the repository root, run the boundary tests and replay the [saved measurements](result.json) with Node 24.

```sh
D=.beads/reports/2026-12-18-raycast-menu-after-update
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/post.test.mjs"
"$NODE" "$D/verify.mjs"
```

On the measurement Mac the [verifier](verify.mjs) also reconstructs the saved data from the two sets of private launch logs, including the decoded samples and cleanup receipts.

```sh
"$NODE" "$D/verify.mjs" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/directory-pair-run.noindex-gykaom5p/run-9kg1yu27" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-callback-tail.noindex-cvhp1cd4/run-08aeja_g"
```
