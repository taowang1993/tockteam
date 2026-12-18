# Can an Earlier Folder Check Offset the First Break?

**Keep the current discovery code.** Calling the existing Mac helper during the earlier scan saved a median of 0.97 ms across 24 comparisons. Time to the first simulated button rose by 0.27 ms. The helper saved time on that first update in 11 sets and lost time in 13. This result gives little reason to expand its use.

The [signed Mac comparison](../2026-12-19-raycast-menu-first-timer/report.md) found that the 1 ms break shortened the longest pause in 10 of 12 sets. It also delayed the first button after validation by 12.52 ms. I tested whether speeding up the earlier scan could recover that time.

## What the Test Measured

The [trial](variant.mjs) gave the grouped discovery step access to the Mac helper already used for final validation. It resolved the helper once per restore. It repeated all the folder checks, including checks after background reads finished. Single entries kept their original path. The app ran no extension commands.

The [benchmark](scan.mjs) ran in Node on the same Mac. It used the real catalog, saved state, native file reader and controller code with simulated menu buttons. The clock for the first update stopped when the controller handed the button to that stand-in. These times exclude app startup, macOS drawing, and keyboard input.

Each set included the current code, the earlier helper alone, the 1 ms break alone and both changes together. One warm-up set was excluded. Each of the 24 possible orders ran exactly once. Each number in the table is a median of differences within sets, in milliseconds, compared with current code. Negative means faster.

| Measurement | Earlier Helper | 1 ms Break | Both |
| --- | ---: | ---: | ---: |
| Full discovery scan | −0.97 | −1.33 | −2.81 |
| End of validation to first update | 0.00 | +12.39 | +11.24 |
| Restore start to first update | +0.27 | +3.33 | +1.81 |
| Full restore | +1.89 | +1.75 | +2.88 |

The scan was faster by 3.14 ms in the first half and slower by 8.93 ms in the second half with the earlier helper alone. The break alone could only affect work after the scan. Its measured −1.33 ms scan difference illustrates the variation between runs. With both changes, the first update came sooner in 10 sets and later in 14.

## Verification

All 100 restores, including warm-up, returned identical menu contents after excluding the unique generation IDs. Each closed 64 controllers and collected all 16 groups of background reads. Restores with the earlier helper used it for 400 additional folder checks. Every restore still made 129 walks before final reads and 257 in final validation. Checking delayed buttons took 280 more walks on the current schedule and 320 with the break.

The [fixture](launch.mjs) had 25,415 files, 329 directories and 3,292,041,188 bytes. The catalog path was 227 bytes long and 13 levels deep. The [verifier](verify.mjs) checks each measured interval against the independent recovery log. All 25 sets fit between recovery cases, with at least 1,002 ms to spare on either side. File contents and identities matched afterward. The supervisor verified removal of both test catalogs and reader builds.

The [helper tests](variant.test.mjs) initially caught three missing behaviors. The [comparison tests](analysis.test.mjs) initially failed all three checks. All nine passed with the trial and analysis code. The original logs reproduced the [recorded data](result.json) byte for byte. No production files changed.

Run from the repository root with Node 24.

```sh
D=.beads/reports/2026-12-19-raycast-menu-discovery-walk
NODE="$PWD/.stage/node-runtime/bin/node"
"$NODE" --test --test-reporter=tap "$D/variant.test.mjs" "$D/analysis.test.mjs"
"$NODE" "$D/verify.mjs"
```

The original receipts on the measurement Mac also allow this check.

```sh
"$NODE" "$D/verify.mjs" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-scan.noindex-m_mgc7l3/capacity-------------" \
  "/Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-overnight.noindex-r8ehlzbl/menu-recovery.noindex-d87qgjn9/long1/exercise.log" | cmp - "$D/result.json"
```
