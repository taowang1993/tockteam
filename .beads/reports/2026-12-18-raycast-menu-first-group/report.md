# What Delays the First Eight Menu Buttons?

**Folder checks account for about two thirds of final validation.** In the current launcher, the Mac spends about 60 ms validating 64 saved menus and another 15 ms updating the first eight buttons. It does both before it gives other work a turn.

An experimental break shortened the longest pause in all eight pairs of launches. The median improvement was **16.46 ms**. The first button finished updating **20.33 ms later** after validation. Two pairs gained less than 1 ms on the longest pause.

**Keep the current schedule for now.** Test a 1 ms timer before the first group, keep the 8 ms timers between later groups and repeat the freshness checks. Look for a callback between validation and drawing, a shorter peak across the entire restore, and less delay to the first button. The installed launcher and production source are unchanged.

![The longest pause fell in all eight pairs. The first button took between 17.7 and 22.7 ms longer after validation.](comparison.svg)

## What the Break Changes

The [current code](../../../src/user-raycast-desktop-menus.ts#L162) admits all 64 menus and prepares their controllers together. The [trial](first.mjs) adds one 8 ms timer after that step when more than eight buttons are waiting. It rechecks the first group before drawing any of it. A title can change during the break, a button can disappear, or an installation can change. These checks added 40 folder walks per restore. All eight runs with the extra break recorded a callback between validation and the first update.

The numbers below are milliseconds. Each row compares eight alternating pairs. The change is the median of the eight differences within pairs. It can differ from the difference between the two column medians.

| Measurement | Current | With Break | Paired Change | Shorter With Break |
| --- | ---: | ---: | ---: | ---: |
| Longest pause overall | 94.19 | 80.16 | −16.46 | 8 of 8 |
| Pause containing validation | 88.75 | 68.29 | −20.01 | 8 of 8 |
| Largest pause containing a later group | 83.35 | 75.37 | −8.63 | 7 of 8 |
| Final validation itself | 60.51 | 60.96 | +0.43 | 3 of 8 |
| First eight native updates | 15.38 | 15.41 | +0.05 | 4 of 8 |
| End of validation to first button | 6.34 | 26.70 | +20.33 | 0 of 8 |
| Start of restore to first button | 724.33 | 745.79 | +23.64 | 2 of 8 |
| End of validation to last button | 393.10 | 402.90 | +3.27 | 4 of 8 |
| Full restore | 1109.70 | 1138.99 | +47.99 | 2 of 8 |
| Main-thread CPU in measured phases | 706.91 | 698.08 | +0.29 | 4 of 8 |

The longest pause included validation and the first eight updates in five of eight current launches. With the break, it fell during validation twice and during later groups six times. The time spent validating and updating the buttons themselves barely changed.

Full restore took longer in six pairs. Timing varied even before the schedules diverged. From the end of validation to the last button, four trials were faster and four slower. The data do not establish how much of the 48 ms difference in full restore the extra timer caused.

A background issue tracker check overlapped the first launch. Excluding that pair still gave a 15.48 ms improvement in the longest pause and a 20.34 ms delay to the first button after validation. The median peak improvement was 7.80 ms when the current version ran first and 24.37 ms when the trial ran first. Eight pairs on one Mac give a useful direction but limited precision.

## Where Validation Spends Time

Four separate runs used [timing probes](probe.mjs) for individual operations. Each nested operation was charged once. Validation ranged from 61.38 to 92.29 ms in these launches, with a median of 71.58 ms. The added timing work can affect the results, so the profiles are excluded from the table.

- **Folder checks** took a median of 48.19 ms, or 66.85% of validation by median share. The [native helper](../../../src/user-raycast-menu-bundle-native.h#L128) spent 36.82 ms walking path components. Resolving paths and checking directory identities accounted for most of the rest of the folder time.
- **File and revision checks** took 15.11 ms. This includes 7.84 ms checking whether the bundles changed and the time to check saved state, membership, trust and the selected version.
- **Other work** included parsing records, building menu snapshots, comparing launch details and collecting measurements.

Each validation walked 257 paths. The app checked 64 state folders both before and after reading, 64 installation folders and the catalog folder 65 times. The [earlier depth test](../2026-12-18-raycast-menu-directory-walk/report.md) held the path length at 227 bytes. Validation took 44.17 ms at seven levels and 60.11 ms at thirteen. The [earlier Mac recordings](../2026-12-18-raycast-menu-after-update/report.md) independently put the folder helper in 77 of 156 running main-thread samples during validation and menu or graphics work in 21 of 30 samples during the first eight updates.

## Verification

A fresh, locally signed build from `8d9bf6d4` ran on the extended iPad display. The [verifier](verify.mjs) checks the compiled files, app archive, native module, test changes and the [20 launch records](result.json). Each launch used the same 25,415-file catalog. All 64 buttons updated and closed exactly once per launch. All processes exited normally. Both focus checks found zero focused test windows. The signature passed again, URL handlers were unchanged and the supervisor removed the temporary app, profiles, catalog and build.

A pause is the gap between callbacks on the main thread through restore and the following 1.5 seconds. Timing for each button ends when the native update returns. Screen painting and keyboard latency were outside the measurement. CPU covers validation, publication and the two observation windows. The timing runs used no screenshots or input.

The [trial tests](first.test.mjs) use the real controller with simulated menu data. They cover small menus, changed and removed buttons, cancellation, closing, launch changes and timer boundaries. Five checks failed on the initial control and empty timing implementation. All six passed with the trial. Six observer tests and 139 focused launcher tests also passed.

Run from the repository root with Node 24 and the measured launcher source.

```sh
D=.beads/reports/2026-12-18-raycast-menu-first-group
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/first.test.mjs"
"$NODE" "$D/verify.mjs"
"$NODE" --experimental-strip-types --test --test-concurrency=3 --test-reporter=tap \
  tests/user-raycast-menu-comparison-observer.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-menu-prepared-controller.test.ts tests/user-raycast-roster-saved-state.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-menu-discovery.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-owned-directory.test.ts
```

On the measurement Mac, replay the private logs and check the saved records byte for byte.

```sh
"$NODE" "$D/verify.mjs" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-first-cadence.noindex-oxv41pu8/run-8mq2ss51" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-callback-tail.noindex-cvhp1cd4/run-08aeja_g" | cmp - "$D/result.json"
```
