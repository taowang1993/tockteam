# What Slows Down Final Menu Validation?

**Keep the current folder checks and continue restoring eight buttons at a time.** Four workers saved 4.17 ms during validation and 5.44 ms before the first simulated button update. The whole restore took 10.57 ms less wall time and used 118.55 ms more CPU time. That small improvement leaves most of the pause in place. I would keep the simpler implementation. No production files changed.

## Where the Time Goes

Each 64-menu restore makes 257 folder checks during final validation. In [15 isolated measurements](screening.json), the checks took a median of 42.10 ms. Walking the parent directories alone took 32.93 ms. Resolving the path and reopening the final folder took 4.18 ms and 3.58 ms respectively. Those measurements came from separate loops and need not add up.

The [first experiment](relative.patch) kept each parent folder open while looking up its child. The [second](four.patch) inspected the path components in order, then split the open, identity check, second lookup and close among up to four workers. Both retained the final path resolution and folder identity check. Neither reused a result from an earlier walk.

Two preliminary sets of 24 comparisons tested the same 257 checks. Two workers took 1.36 ms longer than the current walk. Eight took 1.12 ms longer. Four saved about 4.7 ms in both sets, so I tested that version on the full catalog. This worker count is independent of the eight buttons the launcher updates at a time.

## Full Restore With 64 Menus

The [benchmark](measure.mjs) ran the real Mac folder and file readers, catalog and menu controllers in Node 24.20.0. It used 64 synthetic installations with 25,415 files in 329 directories, totalling 3,292,041,188 bytes. The catalog path was 227 bytes long and 13 folders deep. The three versions used the same catalog in each of 18 sets. Each possible order ran three times. One warm-up per version was excluded.

The first three columns are medians in milliseconds. Each change is the median of the 18 differences within sets, so it can differ from subtracting two column medians. Negative means less time. Process CPU time adds the time used by all threads.

| Measurement | Current | Open Parent | Four Workers | Open Parent Change | Four Workers Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Final validation | 63.92 | 63.60 | 59.75 | −0.56 | −4.17 |
| CPU during validation | 79.72 | 78.34 | 124.09 | −1.55 | +44.47 |
| Start of final preparation to first update | 241.84 | 241.53 | 235.99 | −1.19 | −5.52 |
| Start of restore to first update | 618.89 | 620.32 | 612.77 | +0.12 | −5.44 |
| Full restore | 753.65 | 755.64 | 743.86 | −1.57 | −10.57 |
| CPU during restore | 2350.80 | 2345.23 | 2455.76 | −0.69 | +118.55 |

Four workers shortened validation in 17 of 18 sets, brought forward the first update in 15 and finished the restore sooner in 16. The first update came 5.17 ms sooner when the current version ran first and 7.66 ms sooner when the trial ran first. Keeping the parent open brought forward the first update in only eight sets. Its full restore took 0.90 ms longer when current ran first and 2.16 ms less when the trial ran first.

## Limits

These are instrumented timings. The first update stops the clock when the controller calls a simulated button. The interval labelled `afterDiscovery` starts **before** final preparation and includes background reads, validation and button setup. The timing wrapper always awaits preparation, which can add a scheduling step when the production code would finish synchronously. All three variants shared that wrapper. Full restore ends before teardown.

This comparison cannot measure screen drawing, the longest pause in the live app or physical input latency. For those distinctions see the [signed Mac timings](../2026-12-19-raycast-menu-first-timer/report.md) and [earlier screen captures](../2026-12-18-raycast-menu-live/menu-restore.html). The examples below do not establish identical behavior under every possible file change. No new product defects were confirmed. The [remaining installed checks](../2026-12-19-raycast-checks/report.md) stay open.

## Verification

- All 57 restores including warm-ups returned the same ordered button contents after excluding generation IDs. Each joined all 16 read groups, performed 129 folder walks in preparation, 257 in validation and 280 during later updates, and closed 64 of 64 controllers.
- All 143 focused tests and nine native tests passed with no skips. The native tests checked Unicode, the 64-component boundary, links, missing paths, plain files and a replaced folder. Six additional two-menu restores used independently rebuilt binaries with the same hashes as the measured ones.
- The comparison tests reject missing reads, unclosed handles, skipped walks, mismatched output and changed receipts. The analysis excludes warm-ups. Replaying the original log and recomputing from [the saved samples](result.json) both reproduced the same result byte for byte.
- I discarded preliminary runs with incomplete build or module setup and duplicate native class registrations. The final comparison loaded the current bridge once and used isolated reader modules for the alternatives. All 37 supervised commands exited and all 18 temporary work areas were verified idle and removed, including the unsuccessful attempts. Only the scripts, logs and measurement records were retained.

Run from the repository root on the measurement Mac. The native check builds the two alternatives in a private temporary folder. The patch checks leave the working tree untouched.

```sh
D=.beads/reports/2026-12-19-raycast-menu-paths
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --experimental-strip-types --test-concurrency=3 --test --test-reporter=tap \
  "$D/compare.test.mjs" "$D/verify.test.mjs" \
  tests/user-raycast-owned-directory.test.ts \
  tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts \
  tests/user-raycast-menu-comparison-observer.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts \
  tests/user-raycast-roster-saved-state.test.ts
"$NODE" "$D/check-native.mjs" --smoke-saved-menus
"$NODE" "$D/verify.mjs" | cmp - "$D/result.json"
git apply --check "$D/relative.patch"
git apply --check "$D/four.patch"
```

The original run also retained the separate log, input hashes, process exit records and removal receipts. This command checks those local records.

```sh
R="/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-path.noindex-sp2zk99b/capacity-------------"
"$NODE" "$D/verify.mjs" "$R" | cmp - "$D/result.json"
```
