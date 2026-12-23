# TockLauncher Installation and Compatibility Review

December 24, 2026 · [Tested Source](https://github.com/taowang1993/tockteam/commit/c4023db5039917174ed3da22e67e7ec4f1af5cb0) · [Records](https://github.com/taowang1993/tockteam/commit/c75b59c9841f56366f2a3b8e426539a7d9b7eca2) · [Measurements](checks.json)

**All 27 installation checks passed. Release approval remains withheld.** [CI on the tested source](https://github.com/taowang1993/tockteam/actions/runs/51394093193) passed six jobs, [installation](https://github.com/taowang1993/tockteam/actions/runs/51403837824) passed three and [CI on the updated records](https://github.com/taowang1993/tockteam/actions/runs/51412094159) passed six. The installation results supersede the [blocked run](../2026-12-23-launcher-translate/report.md). The build remains internal.

## Confirmed Findings

Three confirmed findings, ordered by impact.

1. **High · Checkout stopped before installation.** The original repository URLs were unavailable. [All three jobs](https://github.com/taowang1993/tockteam/actions/runs/51318868214) stopped before testing the packages. Fixed in `.github/workflows/ci.yml` and `.github/workflows/tocklauncher-installed.yml`. Checkout uses alternate sources for `dsh-TUI` and `dsh-auth` at the original commits. All 779 files and both Nix hashes matched. The Nix job seeds its store from those checkouts. I verified both commits in every job listed above. The release workflow and `.gitmodules` are unchanged.
2. **High · Google Translate timed out on its initial lookup.** The sample timed out at 16.46 seconds in both Mac packages. The test limit was 16 seconds. A separate download without compression reached its 25-second limit after 1,131,412 bytes. The compressed transfer finished in 3.15 seconds. Fixed in `src/trusted-raycast-translate-network.ts` using gzip for the lookup through the existing bundled network library. The proxy, redirect restriction, cancellation and ten-second request deadline remain in place. The two packaged tests passed in **5.69 and 6.15 seconds**. The archive and all 696 checksums matched. The [previous visual check](../2026-12-23-launcher-translate/report.md) covers the earlier interface.
3. **Medium · Test commands could exit before writing coverage.** The [Linux job](https://github.com/taowang1993/tockteam/actions/runs/51385055279) passed its tests but encountered an empty coverage file. Eight cases reproduced missing clean exits. Fixed in `tests/fixtures/user-raycast-command-relay.ts` and four test files. The relay now closes input, waits for normal termination and records the child process ID. Six repeat runs passed 366 cases. All 30 sampled command profiles contained valid data. Hosted Linux coverage now has 565 records from 553 sources. The original empty file could not be traced conclusively to one command. Runtime shutdown code and coverage thresholds are unchanged.

## Installation Evidence

| Platform | Checks | Result |
| --- | ---: | --- |
| [macOS arm64](../../../scripts/ueli/evidence/installed-macos.json) | 12 | Internal app with an ad hoc signature. Reinstall, second instance and rollback passed. |
| [Windows x64](../../../scripts/ueli/evidence/installed-windows.json) | 7 | Portable archive passed after restoring its runtime links. |
| [Linux x64](../../../scripts/ueli/evidence/installed-linux.json) | 8 | Debian and AppImage passed. After a forced validation failure Debian restored the [prior package](https://github.com/taowang1993/tockteam/actions/runs/51361058251), its application hash and the saved setting of 0.6. Recovery takes multiple steps. |

The checked-in reports match `c4023db5`. Each platform confirmed that its processes stopped and temporary installation was removed. Windows and Linux kept upload directories at reporting time. Subsequent removal was unobserved. The validator rejected ten damaged copies spanning launch, package contents, cleanup and recovery. Both evidence audits passed after commit `c75b59c9`.

## Repeatability and Coverage

- The full Mac run passed 7,908 tests with 48 skips. It covered 237 of the 250 named cases. A separate run in nine files passed 158 tests including all 13 remaining names. The runs overlap. All 629 links across 131 clauses resolved to 510 references. Compared with the [frozen index](../2026-12-18-raycast-overnight/compatibility.json), 19 of 217 files changed and 79 references moved. The record checks passed 432 tests with two skips.
- Each of the two Mac staging layouts matched across two builds and quick refreshes. The layouts contained 260,296 and 256,499 paths respectively. Moving each installation preserved 251 command shims. Both local app archives matched each other. Only `trusted-raycast/child.mjs` and `trusted-raycast/build.json` changed among 208 output files from `0dc6195f`. All 208 matched between the Translate fix and the tested commit.
- A nine-hour test on `0dc6195f` and a four-and-a-half-hour test on `c4023db5` checked the same menu code. All 18 reopenings succeeded after waits of one minute to three hours. On the current build, all nine reopenings took **153–168 ms**. The earlier build took 151–585 ms. Each reopening rejected events from the previous session, started one command and handled a fresh action once. All 20 command groups stopped. The [test](../2026-12-23-launcher-review/menu-probe.ts.txt) uses real command processes and simulated menu events. The timings measure when the command became ready. Native drawing time remains unmeasured.
- Nineteen command cases exercised the manager with simulated external services. Notion, Slack and Spotify refused access as expected. C05 and C11 use a separate Translate artifact. The checks needed no new sign-ins, system permissions or keyboard input.

## Remaining Limits

The [decision on 72 entries](../2026-12-23-launcher-acceptance/report.md) still applies. Of the original 13 items, nine remain open. Five broader items bring the tracker total to 14. Nine physical checks are paused, one VoiceOver check was skipped by request and a September Linear cleanup record is missing. The provider restriction and withheld approval are decisions. Prior Desktop, permission and physical checks span different builds. A complete run on one build is still required.

The Intel Mac runner previously timed out twice during archive extraction in [separate attempts](https://github.com/taowang1993/tockteam/actions/runs/51366307814). In 16 local runs all 112 tests passed. Median extraction times were 64.31 ms in regular directories and 64.17 ms with indexing disabled. The cause remains unconfirmed. The timeout is unchanged. A fresh recursive checkout outside the two updated workflows still depends on the upstream URLs.

## Verification

With local Git history, Python 3 and Node 24, run the first command for the saved results and six offline Translate checks. The other two audit the current checkout.

```sh
python3 -IB .beads/reports/2026-12-24-launcher-installation/verify.py
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The following commands ran in disposable source copies. The Linux job also ran `pnpm run test:coverage`. The final test used the packaged Node executable and a fixed public translation sample. The [measurements](checks.json) include the 47 file paths for the separate record checks, the nine supplemental files and the menu intervals.

```sh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
node --test --test-reporter=tap --test-concurrency=1 tests/release-workflow.test.ts tests/launcher-installed.test.ts tests/installed-baseline-run.test.mjs tests/nix-collect-deps.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/trusted-raycast-translate-network.test.ts tests/trusted-raycast-translate-collections.test.ts tests/trusted-raycast-tracer-failure.test.ts tests/trusted-raycast-native-effects.test.ts tests/trusted-raycast-manager.test.ts tests/trusted-raycast-artifact-admission.test.ts tests/trusted-raycast-renderer.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-window-custody.test.ts tests/user-raycast-action-submenu.test.ts tests/user-raycast-toast-dismiss-runtime.test.ts tests/user-raycast-menu-api.test.ts
/usr/bin/codesign --verify --deep --strict --verbose=2 "$APP"
TRUSTED_RAYCAST_ARTIFACT_TAR="$APP/Contents/Resources/app.asar.unpacked/dist/trusted-raycast/artifact.tar" "$APP/Contents/Resources/node-runtime/bin/node" --test --test-reporter=tap --test-name-pattern='^configured unchanged component translates interactive input and revokes owner$' tests/trusted-raycast-manager.test.ts
```
