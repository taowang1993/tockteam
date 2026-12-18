# TockLauncher Menu Restore Performance

**Final validation for 64 saved menus took 4.8 ms less per pair at the median (7.4%).** The new Mac code finished this step sooner in seven of eight live comparisons. The full restore finished 34 ms sooner at the median, with more variation between launches.

**The improvement came with a later delay.** In the half-second after the last button update, the longest gap between app callbacks grew by 16.2 ms at the median. This happened in six of eight pairs. The longest gap across the entire check still decreased in seven pairs.

## Live Results

The test launched the same signed app 16 times with fresh profiles. In each pair, one launch used the original TypeScript folder checks and one used the new Mac helper. The order reversed each pair. Both used the same background reader, 64 saved menus, 25,415 files and eight buttons per group. The timing code counted calls to the helper. It left the app source unchanged.

All times are in milliseconds. The first two columns of numbers are separate medians. The change column uses the difference within each pair, which keeps neighboring launches together.

| Measurement | Original | New | Median Change | Pairs Faster |
| --- | ---: | ---: | ---: | ---: |
| Final validation | 65.20 | 60.34 | 4.84 shorter | 7 of 8 |
| Main-thread CPU during final validation | 64.93 | 60.23 | 4.59 less | 7 of 8 |
| Callback gap around the first eight updates | 94.91 | 90.81 | 3.84 shorter | 5 of 8 |
| Full restore through the last update | 1,152.82 | 1,118.75 | 34.00 shorter | 6 of 8 |
| Main-thread CPU during validation and button updates | 499.57 | 465.23 | 22.17 less | 6 of 8 |
| Longest callback gap through the next 500 ms | 97.44 | 92.41 | 3.84 shorter | 7 of 8 |
| Longest gap in those last 500 ms alone | 30.73 | 45.64 | 16.21 longer | 2 of 8 |

The [earlier profile](../2026-12-18-raycast-menu-validation/report.md) identified the folder checks as a major cost. The final check still takes about 60 ms before the first buttons can update. The test measures when the app can run another callback. It does not measure screen painting or a physical keypress.

## How to Interpret the Later Delay

In 11 of 16 launches, the longest pause included final validation and the first eight updates. In three launches the longest pause began before the last update and ended afterward. A timer started at the last update captures only part of such a pause. Including one more second after the 500 ms window reduced the median increase in the later peak from 16.2 ms to 7.7 ms. The later peak was still longer in five pairs. That sensitivity to the observation window makes it hard to tell whether work moved between intervals or became more expensive.

The main thread used less CPU time in the first 500 ms after the update in seven pairs, even as the longest gap in that interval grew in six. The next useful step is to trace which callbacks run across the last update and which work waits for macOS.

## Full Catalog Validation

The [background benchmark](capacity.mjs) used all 64 installations, with current and previous versions, in a catalog of 25,415 files (3.29 GB). It ran under Node 24.20.0 on the Mac. The catalog was thirteen folders deep. Both variants read the same files in groups of eight and returned identical menu records. The test compared the catalog’s full contents and identities before and after measurement.

After one warm-up per version, eight pairs alternated which version ran first. The timer started after the background reads returned and stopped when all 64 saved menus passed validation. Times below are in milliseconds. The last column subtracts each pair’s unrounded times.

| Pair | Original | New | Saved |
| ---: | ---: | ---: | ---: |
| 1 | 71.51 | 68.06 | 3.45 |
| 2 | 69.13 | 64.59 | 4.54 |
| 3 | 71.66 | 65.47 | 6.20 |
| 4 | 71.75 | 64.87 | 6.89 |
| 5 | 68.47 | 64.58 | 3.89 |
| 6 | 71.07 | 72.22 | −1.15 |
| 7 | 69.36 | 65.04 | 4.32 |
| 8 | 89.81 | 64.38 | 25.42 |

The separate medians were **71.29 ms** and **64.95 ms**. The median of the eight paired savings was **4.43 ms**. The main thread used **4.47 ms** less CPU time per pair at the median. One pair was slower and one had an unusually slow original run. A median gives less weight to either extreme.

## What Changed

The [Mac helper](../../../src/user-raycast-menu-bundle-native.h#L127) now walks a folder’s parent chain in one call. It opens each folder without following symbolic links and compares its identity before, during and after opening it. [TockLauncher](../../../src/user-raycast-owned-directory.ts#L22) still resolves the path and opens the last folder again. It keeps no results between reads. The existing code handles older helpers, the Mac aliases `/tmp` and `/var`, and paths beyond the helper’s size limit. If the new helper refuses a path, the app stops that check.

The [restore loop](../../../src/user-raycast-desktop-menus.ts#L160) uses the helper for more than one installation. Discovery and the eight-button schedule stayed the same. Each 64-item launch with the change checked 129 paths before the final background reads, 257 at final validation and another 280 before the seven later groups. These are counts of complete walks, including repeated checks of the same folders.

## Independent Checks

The [small benchmark](compare.mjs) moved the same 8,516-file catalog between two paths of 227 bytes each. It timed only the final check after all background reads had finished. Both versions used the same Mac reader. All 64 adjacent pairs finished sooner with the new code.

| Installations | Median Saved at Seven Levels | Median Saved at Thirteen Levels |
| ---: | ---: | ---: |
| 8 | 0.25 ms | 0.60 ms |
| 16 | 0.52 ms | 0.97 ms |
| 32 | 1.72 ms | 2.22 ms |
| 64 | 3.21 ms | 4.78 ms |

In a separate test with real file reads and simulated menu buttons, both versions restored the same 64 titles in order. On cancellation or close after the first eight, both stopped at eight. Replacing the ninth menu’s state folder with a symbolic link during the break also stopped both at eight. All 64 handles closed exactly once in every case. The test verified file contents and folder identities after putting the folder back. Only the two expected directory change times differed.

## Verification

The first attempt stopped before any app launch because one test still expected the previous 12-launch schedule. Its temporary files were removed. The corrected schedule passed six observer tests. The Mac locked during the next attempt, before the first timing. That test process exited cleanly. The retry completed the full background comparison before SecurityAgent appeared during the wait for an unlocked Mac. The safety check stopped the waiting process and removed the temporary files before another app could start. The final run used a fresh, locally signed copy of `099348e7` with Electron 42.3.0 on an extended iPad display. All 208 compiled files matched the first build. The same bridge binary ran in the standalone tests and the app.

The app used separate temporary profiles and never took focus. Each of 16 launches updated and released all 64 native buttons once, in the expected order, with callbacks in all 112 breaks. No command ran. All 16 processes quit normally. The signature passed verification again after the run. All attempts left the app’s URL handlers unchanged. The temporary builds, apps, profiles and catalogs were removed.

The two suites below passed 139 and 87 tests respectively. In a separate run with the compiled helper connected, all 76 desktop menu tests passed and a counter verified 942 calls. These 76 tests also appear in the first suite. Run these commands from the repository root to check the code and replay the [saved timings](result.json).

```sh
D=".beads/reports/2026-12-18-raycast-menu-directory-walk"
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" node_modules/typescript/bin/tsc --noEmit
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts \
  tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts \
  tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts \
  tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-owned-directory.test.ts
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-catalog.test.ts \
  tests/user-raycast-install-selection.test.ts \
  tests/user-raycast-install.test.ts \
  tests/user-raycast-menu-refresh-state.test.ts \
  tests/user-raycast-command-shortcut-state.test.ts \
  tests/user-raycast-refresh-now-state.test.ts
python3 -I -B "$D/verify.py"
```

On the measurement Mac, the [verifier](verify.py) also checks the original launch logs, observer scripts and cleanup records.

```sh
python3 -I -B "$D/verify.py" --run \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/directory-pair-run.noindex-gykaom5p/run-9kg1yu27" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/directory-pair-run.noindex-_w9e97n_/run-lm8mef9a" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-directory.noindex-_k8_4fy4"
```
