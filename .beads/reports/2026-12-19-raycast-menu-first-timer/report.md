# Does a Shorter First Break Help Menu Restore?

**The 1 ms timer gave the app a turn before the first button in all 12 trials.** With 64 saved menus, the longest pause fell in 10 of 12 comparisons. The median improvement across all 12 was **9.15 ms**. The first button finished updating **12.52 ms later** after validation. The time to restore all 64 buttons was mixed.

I would keep the current schedule while testing ways to reduce the time spent checking saved menus. The 1 ms timer separates two pieces of work. It leaves the roughly 60 ms validation step intact, and waiting means the first eight buttons need another check. The longer 8 ms break reduced the peak more in this sample but delayed the first button further.

![Twelve sets of three launches. Both breaks delayed the first update after validation in every set. The longest pause improved in ten sets with 1 ms and eleven with 8 ms.](comparison.svg)

## What Changed

The [current launcher](../../../src/user-raycast-desktop-menus.ts#L162) checks all the saved menus together and prepares their controllers. It immediately updates up to eight buttons, then requests an 8 ms break between groups of eight.

The [two trials](first.mjs) inserted one timer immediately after preparation, only when more than eight buttons were pending. One requested 1 ms and one requested 8 ms. Both checked the first eight saved records again before showing any of them. This added 40 folder walks. Later groups used the same 8 ms breaks as the current launcher. The trials ran in memory. The production source and installed app stayed unchanged.

## Results

Each of 12 sets included all three schedules. Each of the six possible orders ran twice. Every schedule ran first, second and third four times each. Times are in milliseconds. The first three columns show medians for each schedule. The last two show the median of the 12 differences from the current version in the same set. Those can differ from subtracting the column medians. A negative change means less time.

| Measurement | Current | 1 ms | 8 ms | 1 ms Change | 8 ms Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| Longest pause overall | 91.41 | 83.68 | 80.12 | −9.15 | −17.53 |
| Pause containing validation | 88.66 | 69.85 | 69.63 | −19.83 | −18.23 |
| Final validation itself | 60.73 | 60.31 | 60.58 | −0.35 | +0.02 |
| First eight native updates | 15.25 | 15.13 | 15.39 | −0.35 | +0.07 |
| End of validation to first button | 6.33 | 18.88 | 25.58 | +12.52 | +19.07 |
| Start of restore to first button | 723.06 | 737.69 | 742.51 | +13.07 | +15.73 |
| End of validation to last button | 396.70 | 418.94 | 411.68 | +3.97 | +6.34 |
| Full restore | 1122.82 | 1138.81 | 1129.55 | +4.20 | +22.10 |
| Main-thread CPU in measured phases | 690.05 | 696.25 | 695.69 | −4.44 | +1.10 |

Comparing the two timers directly, the 1 ms break got to the first button a median of **6.37 ms sooner** after validation. It won that comparison in every set. It had a shorter peak than the 8 ms break in five sets.

The longest pause included validation and the first group in seven of the 12 current launches. With the shorter break, the peak fell during validation three times and during later groups nine times. In set 6, the third group drove the longer pause. In set 8, final validation itself took about 99 ms. The [earlier profiles](../2026-12-18-raycast-menu-first-group/report.md) found that folder checks accounted for about two thirds of validation time.

The 1 ms improvement in peak pause was 3.29 ms when the current version ran first in the pair and 16.35 ms when the trial ran first. It was 11.31 ms in the first half and 8.37 ms in the second. Full restore was faster in five sets and slower in seven, with differences from −239 to +274 ms. The result supports a shorter pause around validation. It gives little confidence in a change to total restore time.

## Verification

The locally signed build came from `4cc9293a`. The [verifier](verify.mjs) checks the archive, native helper, schedule changes, catalog, launch order and [36 measurements](result.json). Each launch used a fresh profile on the extended iPad display with the same 25,415-file catalog. All 2,304 buttons updated and closed exactly once. The app never ran an extension or received a menu action. Both focus checks recorded zero focused test windows on every launch.

All 36 processes exited normally. The signature passed again, URL handlers were unchanged, and the supervisor verified removal of the temporary app, profiles, build and catalog. The 139 focused launcher tests and six observer tests passed. The [schedule checks](first.test.mjs) caught an 8 ms timer in place of 1 ms before the trial change. All eight passed afterward. The three [comparison checks](compare.test.mjs) also passed.

A pause is the time between sampled callbacks on the main thread through restore and the next 1.5 seconds. Timers request a minimum wait. A button update ends when the native method returns. These measurements exclude screen painting and do not measure keyboard latency. CPU covers validation, button publication and both observation windows. The timing runs used no screenshots or simulated input.

From the repository root using Node 24 and the measured source, run these checks.

```sh
D=.beads/reports/2026-12-19-raycast-menu-first-timer
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/first.test.mjs" "$D/compare.test.mjs"
"$NODE" "$D/verify.mjs"
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-owned-directory.test.ts
```

On the measurement Mac, this also verifies the original receipts and compares the output byte for byte.

```sh
"$NODE" "$D/verify.mjs" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-short-cadence.noindex-6egbgihc/run-m1dm5ilk" | cmp - "$D/result.json"
```
