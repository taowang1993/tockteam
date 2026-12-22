# TockLauncher Overnight Review

December 23, 2026 · [Tested Code](https://github.com/taowang1993/tockteam/commit/6c4b3886c1561f30fccaf8710dec4402df609f20) · [Recorded Results](https://github.com/taowang1993/tockteam/commit/ec479ca54c5bf991f7da8d855e84e88f2230b421) · [Check Data](review.json)

**All six [CI jobs](https://github.com/taowang1993/tockteam/actions/runs/51122234669) and all 27 [installation checks](https://github.com/taowang1993/tockteam/actions/runs/51131918244) passed on the first attempt at `6c4b3886`.** The routine Desktop check recorded three requests to show its sample file and made zero calls to Finder. Publication remains off.

## Confirmed Findings

Four findings were confirmed. The tested revision contains three fixes.

1. **Medium · Routine checks opened Finder windows.** File Search in [the Desktop check](../../../scripts/launcher-electron-smoke.mjs) reached the real file manager three times per run. [The fix](https://github.com/taowang1993/tockteam/commit/ef296695af08f496181cc5f000c204b7be1aefa5) records the exact sample in the unpackaged test and rejects unexpected requests in [the main process](../../../src/main.ts). Normal requests to show files still use Finder. Verified with 163 focused tests and an isolated Desktop run at `9b1decc0`. Its three app processes exited and the temporary home was removed.
2. **Medium · The Google Translate archive lists the wrong files.** The internal `SHA256SUMS` in `plugins/trusted-raycast/vendor/google-translate.tar` gives misleading results to anyone verifying the package. Of 1,770 entries, 316 match, 1,408 files are absent and 46 differ. Another 334 files are missing from the list. **Open.** The [previous audit](../2026-12-22-launcher-package/report.md) and the independent [inventory check](inventory.py) agree. The approved archive remains unchanged.
3. **Medium · Five test files could read unfinished results.** The [earlier CI run](https://github.com/taowang1993/tockteam/actions/runs/51110139133) read an empty result while a child was writing `rejected`. Pausing writes reproduced the race in `tests/user-raycast-{preferences-open-child,source-output,window-custody,node-network-retirement,node-websocket}.test.ts`. The writers now finish a temporary file before renaming it into place. Delayed writes, normal runs and both Mac CI jobs passed. Product timeouts are unchanged.
4. **Low · Local test connections could outlive cleanup.** [The network fixture](../../../tests/fixtures/user-raycast-node-network.ts) could report completion while a connection was still closing. [The fix](https://github.com/taowang1993/tockteam/commit/6c4b3886c1561f30fccaf8710dec4402df609f20) waits for the tracked sockets to close. A held connection reproduced the failure. Nine network tests passed and three forced failures left no test processes or temporary roots.

## Installation Results

The [catalog](../../../scripts/ueli/installed-evidence-catalog.json) and all three reports agree on the source revision and results. Both catalog modes passed. Ten modified copies were rejected.

| Platform | Passed | Evidence |
| --- | ---: | --- |
| [macOS arm64](https://github.com/taowang1993/tockteam/actions/runs/51131918244/job/157904616339) | 12 | [Ad hoc signed app](../../../scripts/ueli/evidence/installed-macos.json) |
| [Windows x64](https://github.com/taowang1993/tockteam/actions/runs/51131918244/job/157904615988) | 7 | [Portable archive](../../../scripts/ueli/evidence/installed-windows.json) |
| [Linux x64](https://github.com/taowang1993/tockteam/actions/runs/51131918244/job/157904615538) | 8 | [Debian package and AppImage](../../../scripts/ueli/evidence/installed-linux.json) |

All three reports confirm that test processes exited and temporary installations were removed. Windows and Linux kept their report directories for upload. Later deletion of those directories is unverified. Mac testing used an ad hoc signature. Distribution signing and notarization are outside this check.

## What the Tests Cover

- The Mac runner selected 1,088 of 1,109 test files in two batches of 7 and 1,081. It passed 7,903 tests with zero failures. Type checking passed. Of the 49 skipped tests, 39 passed in separate Mac runs and eight passed on hosted Linux. The two unrun tests require live audio playback or model credentials. Focused runs overlap with these totals.
- The other 21 files ran separately at `f4b941b0`. The 18 JavaScript files produced 223 passes and two skips. The TockCoder model picker and panel tests require a dedicated display session. The [runtime job](https://github.com/taowang1993/tockteam/actions/runs/51193546744/job/158118467255) passed both Detail preview tests and the graph contrast test. Both Detail tests also passed locally. These results are separate from the 49 skips above.
- The compatibility review traced 510 references across 217 files. It located 53 moved references and all 250 named cases in 135 test files. The 37 groups, 131 clauses and three exclusions are intact.
- Of 19 controlled command sessions, 16 reached the ready state. C12–C14 stopped at the expected provider requirement. The [earlier Mac results](../2026-12-22-launcher-mac/report.md) cover their own build. No account was connected.
- In a disposable copy, replacing only the Google Translate list and its archive bookkeeping preserved all 696 other regular files. Two builds of the preview matched across all 208 outputs. Updating the package references affected 24 outputs compared with the approved version. The preview passed 82 focused tests and the full suite, with the same 49 skips. Simulated recovery restored the old package with its enabled or disabled setting. This preview has no installation or distribution approval.

## Repeat Builds and Earlier Records

**Two fresh Mac builds and their two quick refreshes matched across all 260,296 paths.** The [build records](builds.json) cover relative paths, entry types, file contents, permissions and link targets in `dist` and both staged runtimes. The comparison excludes dates, ownership and extended attributes. Each build used Node 24.20.0, pnpm 11.20.0 and DSH 0.1.2-rc.1. Preparation obtained missing public package metadata. Staging ran with outbound networking disabled.

Compared with `647dd3af`, twelve app files and four runtime files changed. Each of the four runtime copies matched its corresponding app file. Both relocated runtimes passed the command checks in a folder with spaces. Each retained 251 command wrappers and 1,506 path references. Both temporary builds were removed.

Nine earlier verification scripts passed. The [gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) retained all 594 distinct screenshots at 3024 × 1898 pixels. Each of the 15 commands matched its original name, origin and digest. All 27 installation IDs matched the original checklist.

| Entries | Evidence | Revision |
| --- | --- | --- |
| H01–H02 | [Launcher Search](../2026-12-21-raycast-launcher-search/report.md) | `d883826b` |
| H03–H07 | [Mac menu keys and speech](../2026-12-21-raycast-menu-keyboard/report.md) | `f550bd27` |
| A01–A05 | [Menu timing, applications and artwork](../2026-12-21-raycast-automatic-checks/report.md) | `9ea90fca` |
| C01–C15 | [Installed Mac commands](../2026-12-22-launcher-mac/report.md) | `14e3a27e` |
| I01–I27 | [Three installation reports](../../../scripts/ueli/installed-evidence-catalog.json) | `6c4b3886` |
| R01, R02, R05 | [Source and coverage](review.json) and [repeat builds](builds.json) | `6c4b3886` |
| R03 | [Desktop file actions and cleanup](review.json) | `9b1decc0`, followed by test changes only |

## Six Hours of Menu Recovery

**All eight reopens succeeded.** The two longest idle intervals lasted two hours each. The next command was ready in 163 ms and 161 ms respectively. Across all eight cycles, the median was 164.5 ms. [Measurements](menu.json) · [Test Source](menu-probe.ts.txt)

| Idle Minutes | Worker Exit (ms) | Reopen to Ready (ms) |
| ---: | ---: | ---: |
| 1 | 591 | 492 |
| 4 | 386 | 163 |
| 10 | 202 | 198 |
| 15 | 228 | 162 |
| 30 | 209 | 166 |
| 60 | 210 | 170 |
| 120 | 203 | 163 |
| 120 | 207 | 161 |

This test used one retained menu, real worker processes, a local Host connection and simulated menu controls. It measures the time from reopening to a new worker being ready. It excludes native painting, physical input, app startup and [64-item restoration](../2026-12-21-raycast-automatic-checks/report.md).

The menu kept its title and row while the worker was gone. Each stale action was rejected or ignored. The new action completed once per cycle. Disabling the command removed the menu. Disconnecting, reconnecting and stopping the Host produced the expected four state changes. All nine worker groups stopped and the test folder was removed.

The long run started at `a021fb46`. The eight recorded source files matched `6c4b3886` and `80e13a54`. A short run at `80e13a54` repeated the same steps with compressed intervals. The table uses only the real-time run.

The runner placed the saved test source at `tests/launcher-continuity.test.ts` in an isolated copy of the source with prepared dependencies. It used Node 24.20.0 and an outer timeout of 21,870 seconds.

```sh
TOCKTEAM_REVIEW_DURATION=overnight node --test --test-reporter=tap --test-concurrency=1 tests/launcher-continuity.test.ts
```

## Open Checks and Limits

**58 of the [72 tracked entries](../2026-12-21-raycast-acceptance-review/review.json) have evidence in their own scopes. Fourteen remain open or paused.** These entries include dependencies and earlier results from different revisions. The 27 installation records are included in the 58. Of the [original 13 feature issues](../2026-12-21-raycast-acceptance-review/report.md), four are closed, eight are in progress and one is blocked.

- **H08–H17** · One optional VoiceOver check was skipped. Three physical Session Toast keyboard checks and six physical shortcut checks remain paused. Simulated interactions do not establish these results.
- **X01 and X02** · The original September 30 Linear cleanup diagnostic is missing. The provider restriction remains in place.
- **R04 and R06** · The archive inventory remains unresolved. Final acceptance must account for the open items and the revisions used. No release was approved.

**Unverified timing issue.** The earlier Intel Mac job exceeded the extraction and cache wait limits. Both Mac jobs passed on the updated code. On Apple silicon, 48 extractions took at most 66.9 ms each and 24 cache waits took at most 462.3 ms each. Those observations cannot identify what delayed the Intel runner. The idle menu test now runs separately and surfaces shutdown errors immediately.

## Verification

Run from the repository root with the referenced Git history available. The [offline verifier](verify.py) checks the recorded revisions, reproduces the inventory preview in memory and prints the ten exact regression commands with `--commands`. It does not start Desktop or contact a provider.

```sh
python3 -IB .beads/reports/2026-12-23-launcher-review/verify.py --commands
node scripts/ueli/installed-evidence.mjs --release
```

The full source checks used the built repository and its dependencies.

```sh
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
```

The separate Mac run used an isolated source copy with the runtime staged and no TockCoder display session.

```sh
node --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-detail-markdown-proof.test.ts tests/user-raycast-detail-proof.test.ts
```
