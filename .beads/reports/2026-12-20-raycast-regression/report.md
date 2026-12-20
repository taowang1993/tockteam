# TockLauncher Regression Results

December 20, 2026 · Mac and isolated Linux · `4f396b99` · [Measurements](results.json) · [Review 48 screenshots](../2026-12-20-raycast-image-masks/review.html)

**All 7,282 test results passed across 952 files.** The two image fixes passed the broader suite and the menu recovery checks. The earlier [File and Application Actions](../2026-12-20-raycast-file-actions/report.md) check used a signed Mac build from before these fixes.

## Confirmed Findings

Zero additional product defects. The [image review](../2026-12-20-raycast-image-masks/report.md) documents the two fixed defects, their locations and the before and after measurements.

## Test Coverage

- **Build.** Type checking and compilation passed with Node v24.20.0. Two builds of the final source matched across all 208 outputs. From `da6b8ece` to `4fef44be`, only `launcher.js` and its source map changed. From there to `4f396b99`, only `user-raycast/menu-native.node` changed.
- **Regression.** The first 28 groups passed 7,227 tests. All 47 conditional tests then passed, with 38 on the Mac, eight in an isolated Linux guest and one using a fixed phrase with the public translation service. The Mac application information test also reported eight nested passes. The 7,282 total includes those eight. The Linux guest had no network, persistent disk or shared folder. Voice output was outside this run.
- **Compatibility.** All 250 named tests matched by both file and title. The full suite ran 237 directly and 13 with their required settings. An independent run of their 135 files confirmed all 250 again. These overlap the total above. In that separate run I initially used `/private/tmp` for a catalog test that requires the Mac `/var` alias. All 44 catalog tests passed unchanged under `/private/var/tmp`. Both log hashes are preserved.
- **Visual review.** Of 306 launcher screenshots across 153 states, 292 matched both earlier sets byte for byte. The other 14 differed in generated identifiers, date suggestions or calendar indicators. The [image review](../2026-12-20-raycast-image-masks/report.md) covers the targeted pixel checks and the Mac drawing comparison.
- **Mac file icons.** Three public SDK commands used two different system icons in 13 locations each. I [reviewed 60 screenshots](../2026-12-20-raycast-file-icons/review.html) and compared the visible and hidden image layers. All 186 visible placements showed a difference. The [file icon report](../2026-12-20-raycast-file-icons/report.md) records the sample counts. Those three commands are outside the test total above.

## Menu Recovery and Search Focus

All **960 interrupted restores** recovered a fresh set of 64 menus. The [exercise](../2026-12-19-raycast-menu-recovery/exercise.mjs) used the compiled Mac reader and the launcher’s controllers with simulated menu buttons and callbacks. Only the expected native module hash changed in the temporary exercise. Twelve tests checked the expected outcomes before the run.

The production schedule created eight buttons immediately and covered 448 interruptions across the remaining 56 positions. A separate 1 ms trial covered 512 across all 64. Each position covered eight actions, including edits, disabling, replacement, transfer of ownership and closing all menus. Across 2,040 attempts, all 32,640 reads finished. All 33 checkpoints showed 12 open file descriptors and no pending timers. The exercise took 114.7 minutes. The exercise used simulated buttons. The earlier live menu delay still requires a comparable signed run.

I timed a fresh 64-item restore after each interruption. Times exclude the interruption, setup and cleanup. The 95th percentile uses the nearest rank.

| Schedule | Restores | Median | 95th Percentile | Maximum |
| --- | ---: | ---: | ---: | ---: |
| Eight together | 448 | 264.4 ms | 307.5 ms | 383.3 ms |
| 1 ms trial | 512 | 268.8 ms | 308.3 ms | 356.4 ms |

The largest delay in **starting** a case was 664.9 ms. The timer for the new restore began later and measured 263.3 ms for that case. Neither value measures a pause in the Mac menu bar. The test process used 177.3 MiB of resident memory after the first 30 cases and 252.4 MiB after the last 30. The final 16 checkpoints stayed between 252.0 and 252.4 MiB. After garbage collection, the JavaScript heap across the 32 post-run samples stayed between 9.6 and 9.9 MiB.

Two browser sessions kept **Search Actions** focused while cycling through eight appearances. Each observation checked 42 image locations and six relative dates. The original renderer ran for 140 minutes with 437 observations. The revised renderer ran for 152 minutes with 473 observations, including additional wide and tall images. Both returned to the initial appearance with the same image measurements. The six date labels in each session advanced through **1h** to **2h**. Each run used its own sample data.

## Remaining Evidence

The [compatibility review](../2026-12-19-raycast-reconciliation/report.md) has 131 entries in 37 groups. Its 629 references resolve to 510 identifiers at 508 locations in 217 files. Of those identifiers, 429 stayed on the same line and 80 moved without a content change. In `tests/user-raycast-cross-command.test.ts`, the existing timeout at `e315` increased from 20 to 45 seconds. The 104 archived evidence files matched their recorded hashes. The earlier classifications remain 121 implemented within the reviewed source, two partial artwork entries, five requiring acceptance checks and three exclusions.

All 48 release workflow tests passed. Both release checks stopped on freshness. All 27 Mac, Windows and Linux records still point to `a6326d27`. The tested revision differs on 1,911 paths, including 376 under `src/`. Signed installation checks on a common revision, physical keyboard and spoken feedback checks, and the live menu delay remain separate. This run used no live TockTeam installation, system clipboard, keyboard input or permission changes.

## Verify the Record

Run from the repository root with Git history available. The first command checks the saved test counts, pinned source lines, historical test names, menu totals, elapsed time and links to both image records. The last two verify the image records and screenshot hashes. These checks run without launching the app. The [focused test commands](../2026-12-20-raycast-image-masks/report.md#verification) reproduce the two fixes.

```sh
python3 -IB .beads/reports/2026-12-20-raycast-regression/verify.py
python3 -IB .beads/reports/2026-12-20-raycast-image-masks/verify.py
python3 -IB .beads/reports/2026-12-20-raycast-file-icons/verify.py
```
