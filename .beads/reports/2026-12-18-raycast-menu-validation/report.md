# TockLauncher Menu Restore Validation

**Checking the folders that hold saved menus accounts for about two-thirds of the final validation work.** TockLauncher already reads the extension bundles in the background. It then checks all 64 installations in one uninterrupted stretch before it shows the first eight buttons. The app cannot respond to input during that stretch.

## What Delays the First Menus

The six launches with basic timing had a median **90.8 ms gap between main-thread callbacks** around the first group. Final validation occupied **65.4 ms** of that gap, with 65.0 ms of main-thread CPU. This is a measure of how long an input might wait. We did not simulate keystrokes or measure screen painting.

| Interval | Median | What Happened |
| --- | ---: | --- |
| Full validation | 243.6 ms | Includes background work. The main thread ran 16–17 callbacks before the final check. |
| Last reader handoff | 0.17 ms | Time spent collecting the last completed result. All eight collection calls totaled 1.17 ms. |
| Synchronous final check | 65.4 ms | Checked each installation, its saved state and its catalog entry. |
| Preparing the buttons | 2.6 ms | Time from the end of the check to the first native update. |
| First eight updates | 14.5 ms | Sent the first group before giving the main thread a break. |
| Full restore | 1,137.6 ms | From discovery to sending the last button update. |

Intervals overlap. Each median is computed independently. The [restore loop](../../../src/user-raycast-desktop-menus.ts#L160) calls `finish(visit)` once for all installations. Its first scheduled break comes **after** the first eight updates. Making those groups smaller would leave the upfront check intact.

## Where Validation Spends Time

Six more launches timed nested operations inside the final check. The [observer](probe.mjs) assigned elapsed time to the innermost measured operation, so child work was counted once.

| Work During the Final Check | Median |
| --- | ---: |
| Walking folder paths and checking identities, including path resolution | 45.0 ms |
| Reading catalog, member, trust, selection and saved-state files | 6.5 ms |
| Verifying bundle file revisions in native code | 5.6 ms |
| Other work, including parsing and matching the saved commands | 10.2 ms |
| Complete final check with detailed timing | 67.3 ms |

Every detailed run made **257 full path checks**. Each [saved state](../../../src/user-raycast-command-state.ts#L15) needed a check before and after reading, for 128 checks. The [catalog](../../../src/user-raycast-catalog.ts#L74) checked 64 member folders. It checked its own root once at the start and once for each member, for another 65 checks.

The [directory walk](../../../src/user-raycast-owned-directory.ts#L23) opens every parent folder and checks the final folder again. The walks used 4,175 directory opens. Matching the catalog and member folders to their saved identities added 129, for **4,304 opens across 142 distinct path names**. Several checks intentionally revisit the same folders. The count alone cannot establish which checks could safely be shared.

## Launch Results

The order alternated between basic and detailed timing within six pairs. Both modes used the production schedule of eight buttons per group. The final check took a median 1.9 ms longer with detailed timing in the paired comparison. Two detailed launches took over 90 ms in that check. Use basic timing to estimate the pause and detailed timing to understand its composition. The median share spent checking folder paths was 67.1% across those six runs.

All times below are milliseconds. First Group Gap spans the callback before the final check through the next callback. Later Peak is the longest gap measured in the first 500 ms after the last update, including a callback that arrives after that window.

| Launch | Timing | Final Check | Folder Checks | First Group Gap | Later Peak | Full Restore |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Basic | 65.2 | — | 91.5 | 29.6 | 1321.7 |
| 2 | Detailed | 67.3 | 44.8 | 97.3 | 47.9 | 1137.9 |
| 3 | Detailed | 95.4 | 65.8 | 120.9 | 526.2 | 1212.0 |
| 4 | Basic | 65.8 | — | 95.4 | 47.7 | 1125.3 |
| 5 | Basic | 65.6 | — | 87.7 | 50.5 | 1131.2 |
| 6 | Detailed | 67.3 | 45.0 | 100.8 | 14.6 | 1161.2 |
| 7 | Detailed | 66.9 | 44.9 | 99.9 | 24.1 | 1030.8 |
| 8 | Basic | 65.1 | — | 86.1 | 41.4 | 1232.5 |
| 9 | Basic | 65.6 | — | 91.1 | 42.7 | 1144.0 |
| 10 | Detailed | 66.8 | 44.9 | 93.4 | 38.5 | 1121.7 |
| 11 | Detailed | 90.6 | 60.8 | 112.7 | 40.5 | 1252.5 |
| 12 | Basic | 65.0 | — | 90.4 | 31.5 | 1110.6 |

In **11 of 12** launches the first group gap was the longest pause. On launch 3, a separate **526.2 ms** gap began 417.9 ms after the final update. Only 1.42 ms of main-thread CPU elapsed during it. This later delay remains unexplained. It is included in the peak measurements and falls outside validation.

## Folder Depth

An independent test moved **the same synthetic catalog** back and forth between seven and thirteen directory levels. The catalog paths were both 227 bytes long. This kept the catalog, file contents, names below the catalog, native reader and path length constant. It changed how many parent folders the app needed to check. All 24 comparisons took longer at the deeper location.

| Installations | Seven Levels | Thirteen Levels | Median Paired Increase |
| ---: | ---: | ---: | ---: |
| 8 | 6.1 ms | 8.2 ms | 2.1 ms |
| 16 | 11.8 ms | 16.4 ms | 4.7 ms |
| 32 | 23.3 ms | 33.2 ms | 9.3 ms |
| 64 | 47.6 ms | 64.0 ms | 17.0 ms |

Each row covers six pairs after warm-up, reversing both order and size sequence on alternate rounds. The last column takes the median of the six individual differences. The [depth test](scale-depth.mjs) ran the production TypeScript catalog and the same native reader under Node with 8,516 small files. It timed only the synchronous finish with a visitor that collected each result. It verified the digests, commands, saved arguments and button titles afterward. The complete file inventory matched before and after the moves.

The [packaged data path](../../../src/main.ts#L5870) typically puts the [catalog](../../../src/main.ts#L2728) seven levels down in a standard Mac home folder. The live benchmark stored it thirteen levels down. The smaller test demonstrates sensitivity to folder depth. It cannot predict an exact saving for a real Mac profile.

## Next Experiment

Benchmark a faster implementation of the directory walk in isolation, first at seven levels and then at thirteen. A native implementation could do the same operations in a single call per walk. Compare it against the current code with unchanged checks for links, replacements, file revisions and ownership. Reject an optimization if it accepts a change the current implementation catches. The [earlier directory test](../launcher-saved-menu-directory-admission/report.md) shows why the first observation and the open must agree.

Keep fresh checks on both sides of each saved-state read and on each catalog member. Reusing earlier answers across a pause could accept a replaced installation. Measure the pause, full restore and CPU again with 64 menus before deciding whether to ship a change.

## Reproduction and Cleanup

The test used Electron 42.3.0, a freshly built, ad hoc signed copy of product revision `fb0a50d5` and an extended iPad display. All 208 compiled output hashes matched the [previous live test](../2026-12-18-raycast-menu-live/report.md). Both modes used the same native reader, menu content, 25,415 files and 3,292,041,188 bytes. The [timing code](probe.mjs) ran in the measurement bundle. No production files changed.

The focused suite passed 131 tests. Six observer checks and four additional timing and path tests passed. Every launch updated all 64 native buttons in the expected order and released each once. No extension ran. Each of the 84 gaps between groups included an application callback. All 12 app processes exited normally. The test verified the signature again and removed the temporary app, build, profiles and both catalogs. The original logs remain separate.

From the repository root, run these checks against the [recorded measurements](result.json).

```sh
D=".beads/reports/2026-12-18-raycast-menu-validation"
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/probe.test.mjs" "$D/paths.test.mjs"
python3 -I -B "$D/verify.py"
```

On the measurement Mac, the [verifier](verify.py) can also reconstruct the results from the original logs.

```sh
python3 -I -B "$D/verify.py" --run \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/validation-profile.noindex-vy4xrj8m/run-n71ta23n" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/validation-profile.noindex-vy4xrj8m/depth-proof.noindex-x6n3unu4"
```
