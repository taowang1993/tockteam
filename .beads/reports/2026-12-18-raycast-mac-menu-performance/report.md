# Mac Menu Performance

Three fresh launches of the locally signed Mac app each restored and closed all **64 saved menus**. Median restore time was **1.160 seconds**. The longest interval between samples of the app’s main event loop was **370.8 ms**. Each launch had a pause of at least 346 ms. The functional checks passed. The performance concern remains open.

## Results

All times are in milliseconds. Restore ends when the last menu has been published and the controller has returned. The pause measurement continues through the next event-loop turn and a 500 ms observation window. The two columns overlap and should not be added.

| Launch | Restore | Longest Pause | During Final Validation | While Publishing | After Publication |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,750.6 | 346.5 | 64.0 | 106.3 | 175.8 |
| 2 | 1,159.9 | 353.7 | 62.5 | 103.9 | 186.9 |
| 3 | 1,153.7 | 370.8 | 61.8 | 103.4 | 205.1 |

The last three columns account for the measured pause except for 0.4 ms between validation and publication in each run. The observer sampled every 8 ms and recorded the first turn after publication. [Exact timings, build fingerprints and cleanup checks](result.json) include all three trials.

## Finding

One previously reported performance issue was reproduced. There were zero new product findings.

1. **P2 — Restoring 64 menus can delay input.** In `src/user-raycast-desktop-menus.ts` and the native menu path in `src/user-raycast-mac-menu.ts`, each longest pause spanned the end of validation, all 64 menu updates and the wait for the next event-loop turn. The largest part occurred after the last native update returned, accounting for 175.8–205.1 ms. This is an observed interval. Its cause is still unverified. The next useful measurement is a main-thread trace across that interval, with the same menu payloads and the full validation checks intact. No product code changed.

## Scope and Checks

- On December 18, 2026, a clean snapshot of `a15494cba44ea6c75e9ac97666acae2df5b7fe5a` produced a fresh arm64 build for macOS 26.6.2 with Electron 42.3.0. All 112 focused tests passed. The package used local ad hoc signing. The isolated copy had its own identifier and no URL registrations. Its application archive and native menu binary matched the package. Strict signature checks passed before and after the runs.
- The runner used the maximum-capacity data from `scripts/user-raycast-roster-benchmark.mjs`. A single verified 3,292,041,188-byte set of synthetic data was shared across three sequential launches, each with a new app profile. Preparation and app startup were excluded from the restore times.
- The isolated test app ran the instrumented restore code built from the same revision through `scripts/raycast-saved-menu-restore-proof-scene.mjs`. It used the packaged native menu bridge and real macOS status items. All 64 titles and payload hashes matched the reference on every run after excluding each new generation ID. Each controller closed once. There were no clicks, command launches, menu tracking callbacks or actions sent.
- Windows stayed on the extended Sidecar display at 1366 × 1024 points and 2× scale. No test window held focus at either checkpoint in any trial. All three processes exited normally. The temporary app, profiles, build output and synthetic data were removed. URL handlers were unchanged.
- An earlier preparation stopped before any launch when the runner tried to read two compiler-generated inputs as files. The runner now validates those values separately. Both builds produced identical checksums for all 208 compiled files. The earlier attempt and the offline rehearsals contributed no timings.

## Interpretation

This measures restore work inside an instrumented, locally signed app. It does not measure a click, visible repaint, normal startup or a notarized release. The [historical 735.324 ms observation](../2026-10-30-raycast-menu-full-io-diagnostic/report.md) used a different measurement method. The [December 18 reader comparison](../2026-12-18-raycast-menu-restore/report.md) used simulated menu controllers. Neither provides a paired baseline for these measurements. No relative speedup or release performance pass is claimed.
