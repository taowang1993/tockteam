# Mac Menu Discovery and Compatibility

December 18, 2026 · TockLauncher · Code `51aabf64` · Signed Retest `0ab11d0b`

**The signed Mac app restored 64 menus in a median of 921 ms, down 21.2% from 1,169 ms.** All three launches restored and closed every menu exactly once. The median of each launch’s longest pause rose from 358 to 405 ms. The longer pauses remain an open issue.

[Signed Retest](signed.json) · [Baseline and Controlled Comparison](result.json) · [Test Results](checks.json) · [Comparison Code](paired.txt)

## Controlled Comparison

The Mac now reads saved menus in groups of up to eight, one group at a time. In the controlled comparison, median discovery time fell 58.4%. Each column shows the median in milliseconds across four runs after one warmup per method. Each pair used the same synthetic data and alternated which method ran first. Both ran on the new revision with the same final checks. The sequential arm omitted the new reader during discovery.

| Measurement | Sequential | Grouped | Pairs Faster With Grouping |
| --- | ---: | ---: | ---: |
| Discover Saved Menus | 647.0 | 268.9 | 4 of 4 |
| Prepare and Wait for Final Reads | 143.7 | 143.6 | 1 of 4 |
| Perform Final Checks | 43.2 | 43.1 | 2 of 4 |
| Restore With Simulated Buttons | 837.1 | 458.3 | 4 of 4 |
| Longest Event Loop Pause | 48.1 | 47.2 | 2 of 4 |

Both arms used the same compiled Mac reader for final validation. Its digest matched the native binary in both signed packages. The paired runs used Node and simulated menu buttons. They exclude AppKit drawing, keyboard input and startup. Other compatibility tests ran during part of the preparation. The report retains the warmups and all observations.

Every run restored 64 buttons in the same order, delivered equivalent contents apart from unique generation identifiers, and closed each button once. No extension ran. Each grouped run read eight batches of eight during discovery. Both methods rechecked all eight batches before publishing any buttons. The two-menu comparison also passed.

## Signed Mac App

The baseline (`e98d25b8`) and updated build (`0ab11d0b`) each ran three times with real macOS menu bar items. The baseline ran first, followed by the updated build in a separate session. These small samples describe the observed runs. They cannot establish whether the code change caused the difference in pauses.

| Build | Launch | Restore (ms) | Longest Pause (ms) | Part of Pause After Publication (ms) | Main Thread CPU Time in 500 ms Window (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 1 | 1,912.3 | 452.8 | 256.7 | 321.7 |
| Baseline | 2 | 1,163.6 | 347.0 | 174.9 | 312.5 |
| Baseline | 3 | 1,168.6 | 358.1 | 190.0 | 287.7 |
| Updated | 1 | 986.1 | 432.8 | 270.3 | 333.4 |
| Updated | 2 | 920.7 | 389.7 | 210.1 | 337.2 |
| Updated | 3 | 813.3 | 404.6 | 236.6 | 304.8 |

Restore time covers the work to publish all 64 menus and return from the controller. It excludes app startup and test data preparation. We sampled the main event loop every 8 ms and kept measuring through the next callback and a 500 ms window after publication. The intervals overlap. The pauses measure gaps between callbacks. Actual keystroke latency and repaint time were outside the test.

Each launch used a fresh profile. The 1,280 × 840 window opened without taking focus on the extended iPad display at 1,366 × 1,024 points and 2× scale. All 64 titles and normalized payloads matched on every launch. The updated reader processed eight groups of eight and verified all 64 before publication. Every item closed exactly once. The app recorded no clicks, tracking events or extension calls.

The first attempt on `51aabf64` stopped at a locked desktop before launch. The retest on `0ab11d0b` used a fresh build after a report-only commit. Its packaged app archive and all 208 compiled files matched the earlier candidate byte for byte. All 116 focused tests passed. The temporary app passed local signature checks before and after the trials. All three app processes exited normally. The runner removed the app, profiles, sample data and disposable build, and verified that URL handlers were unchanged.

An independent rebuild with the same folder layout also matched all 208 compiled files. In a different temporary layout, 187 files were identical. Relative dependency paths and the resulting shifts in 25 source map columns accounted for the other 21. All original source positions matched.

## Finding

One previously observed performance issue remains open. There were no new confirmed product findings.

1. **P2 — Restoring 64 menus can delay input.** In `src/user-raycast-desktop-menus.ts` and `src/user-raycast-mac-menu.ts`, the longest pause per updated launch ranged from 389.7 to 432.8 ms. Of that interval, 210.1–270.3 ms elapsed after the final menu update returned. The median time spent publishing the menus was nearly unchanged at 99.5 ms, compared with 102.1 ms in the baseline. Faster reading shortened restoration overall. The next investigation should focus on the work after publication, where the [earlier profile](../2026-12-18-raycast-mac-menu-trace/report.md) recorded AppKit and Core Animation activity.

## Automated Compatibility Checks

On `51aabf64`, **7,334 current-code cases passed**. The [check records](checks.json) reference the [overnight test commands](../2026-12-18-raycast-overnight/checks.json) by run name. Only the desktop menu test file changed in the 949-file selection.

- **7,224 broad cases.** The first run passed 7,177 and skipped 47. Separate Mac configurations covered 39 of those skips. The other eight passed in an isolated Linux arm64 guest without network, shared directories, or persistent storage. The guest powered off and its temporary files were removed.
- **110 additional cases.** These comprised 17 offline native effects checks, two native menu build checks, 86 settings, keyboard, packaging and related checks, and five archived tests against the current implementation. The keyboard checks simulated input.
- **No double counting.** The totals exclude repeat runs, 26 cases that exercise an older test helper, and the baseline. All 250 named review cases matched a passing test. Neither audible live speech playback nor the separate TockTutor graph contrast check is in this selection.
- **Traceability.** All 510 source and test references still match the [earlier index](../2026-12-18-raycast-overnight/compatibility.json). Nineteen moved to a different line and 491 stayed put. All 104 historical record hashes matched. The existing ratings for the 131 requirements remain unchanged, including two partial artwork requirements, three exclusions and five requirements supported only by acceptance criteria.
- **Release status.** The release checker passed all 48 of its tests. Both checks of actual installed evidence stopped as expected. All 27 records across macOS, Windows and Linux refer to `a6326d27`, which predates runtime changes. No app was published.

The first broad attempt and idle check stopped at a conservative free-memory threshold. The reruns checked normal macOS memory pressure and counted reclaimable inactive pages for background tests. The signed trials kept their original memory checks. A reporting error after the first translation run was corrected and the test and type check ran again. The live translation case used only the fixed test phrase. Temporary installations, working copies, profiles and build outputs were removed.

## Reproduction

The focused regression cases initially failed because the desktop could not process the scheduled callback during discovery. A ten-installation case also exposed an unnecessary worker slot for the absent legacy installation. It now uses groups of eight and two. The tests cover cancellation, replacement, a disabled installation, updated button data and a rejected final read that publishes nothing.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test --test-reporter=tap --test-name-pattern='cooperative discovery' tests/user-raycast-desktop-menus.test.ts
.stage/node-runtime/bin/node --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap tests/{user-raycast-menu-comparison-observer,user-raycast-desktop-menus,user-raycast-menu-prepared-controller,user-raycast-roster-saved-state,user-raycast-menu-state,user-raycast-menu-discovery,user-raycast-menu-lifetime,user-raycast-menu-build}.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Use a disposable source copy of `51aabf64` with dependencies available for the comparison. Build the native reader into its `native` directory using the build expression in [the measurement record](result.json). In `scripts/user-raycast-roster-benchmark.mjs`, after the fixture snapshot, replace the block starting at `const search = createUserRaycastLauncherSearch(() => catalog)` up to the loop that checks `sourceSha256` with [the measured block](paired.txt). Keep the indentation and one blank line after the block. Verify the file digest against `comparison.inputs.comparison`. The two recorded Node commands run the small and full comparisons. Both retain the stock fixture validation and cleanup.

## Offline Gallery

The two older export links now reach the [gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) through a small forwarding page in the original export directory. The forwarding page preserves the section and query. The original report files were left intact. Offline browser checks covered 153 states in 16 groups, all three layouts, 594 screenshots and the preview image. The [archive verifier](../2026-12-18-raycast-overnight/verify.py) checks the original and relocated layouts.
