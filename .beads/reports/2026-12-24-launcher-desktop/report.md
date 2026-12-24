# TockLauncher Desktop Verification

December 24, 2026 · [34 Screenshots](review.html) · [Measurements](checks.json) · [CI](https://github.com/taowang1993/tockteam/actions/runs/51482545563) · [Installation](https://github.com/taowang1993/tockteam/actions/runs/51499196902)

**The Desktop check, 15 command cases and 27 installation checks passed within their stated scope.** The Mac app used a fresh ad hoc signature. It was an internal build. No release was approved or published.

## Confirmed Findings

Two issues affected the tests. No new product defect was confirmed.

1. **High · The window test could hide a cleanup error.** The [Intel Mac job](https://github.com/taowang1993/tockteam/actions/runs/51474282634/job/159070939993) recorded the command result, then waited seven seconds for its owner to release it. A deliberately rejected cleanup in a disposable test reproduced the same message. The original log cannot establish what delayed that run. [The fix](https://github.com/taowang1993/tockteam/commit/65395fcdec49b1fa167585f97c63a9b88f5cf516) moves `tests/user-raycast-window-proof.test.ts` into the serial Mac group in `scripts/ci-root-tests.mjs` and surfaces the reported error immediately. `tests/release-workflow.test.ts` checks the schedule. The injected failure reported its cause after 0.71 seconds. Before the fix, it reported only a timeout after 8.00 seconds. The [Intel job](https://github.com/taowang1993/tockteam/actions/runs/51482545563/job/159125531481) passed the real case in 2.54 seconds. The deadline and test roster are unchanged.
2. **Medium · The Desktop check could interrupt a normal quit.** Three runs of `scripts/launcher-electron-smoke.mjs` timed out at **Discard and Quit**. The first wait ended after five seconds, although the runtime allows eight seconds for shutdown. One separately instrumented run quit in 2.36 seconds. [The fix](https://github.com/taowang1993/tockteam/commit/6a8fcf1d5da70e0c68ab403a7274acf5cf3b906f) gives both waits 15 seconds and requires exit code zero. The new case in `tests/launcher-integration.test.ts` accepts a simulated 8.25-second shutdown and rejects crashes, signals and hangs. The corrected Desktop run passed 46 checkpoints and all three app processes exited normally.

## What Ran on the Mac

- **Desktop** used `6a8fcf1d` with isolated profiles and a mock keychain. The test exercised startup, search, file actions, settings, reload, second-instance requests, restart and quit. File reveals were simulated. No Finder windows opened. The three test app instances and two helper launches left the foreground app unchanged.
- **Signed commands** ran in nine sessions across eight disposable installations. The installed package and command runs had matching app archives and build manifests. All C01–15 cases in the [command inventory](../2026-12-21-raycast-acceptance-review/review.json) reached the expected result, including refusals. The tests blocked external effects such as copying, launching other apps and account access.
- **Google Translate** saved French, retained it across restart and returned two rows for the fixed sample. All 696 files in the bundled package matched the updated inventory. C05 and C11 still use their separately reviewed package.
- **Actions and notifications** covered filtering, no results, submenu navigation, detail actions, focus return, expiry and background cleanup. Return and Space each activated one notification action once through app-scoped events. Dismissal returned focus to **Back to Search**.
- **Visual review** covered the Desktop startup screen and 33 launcher captures. Each used dark mode with no skin at 1512 × 949 CSS pixels and 2× scale. The offline gallery passed desktop and narrow-screen checks. No page or console errors appeared during interaction. Each signed session logged one incomplete network response during shutdown.
- **Local installation** passed 12 Mac checks, including package identity, 66 assets, notices, settings, reinstall, rollback, second-instance delivery and cleanup. The validator rejected five damaged local records. The local copies, profiles and disposable builds were removed.

## Checks After the CI Fix

The only changes from the signed command build to `65395fcd` were in the CI runner and two tests. All 208 build outputs matched when compared in the same layout. Both full Mac runs passed 7,909 tests with 48 skips. The five isolated reruns on the original revision passed. GitHub superseded its retry with the corrected run. All six CI jobs passed on the corrected source after the separate extraction retry described below.

The [installation records](https://github.com/taowang1993/tockteam/commit/4a9a042b871c291a2bfc969f6556c3772dab92d0) cover 12 macOS, seven Windows and eight Linux checks on `65395fcd`. Debian recovery used the [previous package](https://github.com/taowang1993/tockteam/actions/runs/51403837824). The validator rejected ten damaged copies. The focused record checks passed 432 tests with 2 skips. Both catalog checks passed. All three platforms reported stopped processes and removal of temporary installations. Windows and Linux retained upload directories at reporting time. Subsequent removal was unobserved.

## Repeatability

The full suite covered 237 of 250 [named compatibility cases](../2026-12-18-raycast-overnight/compatibility.json). Nine additional files passed 158 tests, including the remaining 13 cases. These counts overlap. The follow-up also checked 629 links to 510 references across 131 clauses.

The first 10 spaced runs of the window, menu and launcher tests passed all 22 checks each. A separate 155-minute run reopened a menu nine times after idle intervals of one to 60 minutes. Each fresh command became ready in 150–163 ms, rejected stale events and handled one new action. All ten process groups stopped. This measures command readiness with simulated menu events. The [menu test](../2026-12-23-launcher-review/menu-probe.ts.txt) used `const minutes = [60, 40, 25, 12, 8, 5, 3, 1, 1]`. Native drawing time remains unmeasured.

## Limits

**One separate archive timeout remains unexplained.** The [first Intel job on the fix](https://github.com/taowang1993/tockteam/actions/runs/51482545563/job/159098613827) passed the window check in 2.39 seconds. The same job reported that `/usr/bin/tar` hit its 15-second limit while starting a command in `tests/user-raycast-cross-command.test.ts`. The approval check had not started. Only that job was retried. Twelve local runs of the case and two runs of its full file passed all 58 tests. The longest of 46 measured extractions took 66.3 ms. The same archive and production deadline remain in use.

## Scope

The [earlier acceptance decisions](../2026-12-23-launcher-acceptance/report.md) still apply. Nine physical keyboard checks remain paused. H08 was skipped by request. The September Linear cleanup record remains unavailable. Provider access limits and the release decision remain in effect. This run did not exercise authenticated providers, physical shortcuts or new macOS grants. No additional VoiceOver session was requested.

## Verification

From the repository root with the recorded Git history, the first command checks saved source references, measurements, reports and image hashes offline. The next two check the current catalog.

```sh
python3 -IB .beads/reports/2026-12-24-launcher-desktop/verify.py
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The following commands ran in disposable source copies. The Desktop check also loaded a temporary observer for app isolation. The installed check used its own temporary root. The 12 focused archive runs and the first complete file run loaded a timing observer. The final file run used no observer.

```sh
node --test --test-reporter=tap tests/launcher-integration.test.ts
node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^root search applies' tests/user-raycast-window-proof.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/release-workflow.test.ts tests/user-raycast-window-proof.test.ts tests/user-raycast-menu-idle-main.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/launcher-integration.test.ts tests/user-raycast-window-proof.test.ts tests/user-raycast-menu-idle-main.test.ts
node --test --test-reporter=tap --test-concurrency=1 tests/user-raycast-cross-command.test.ts
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
node --import ./note-owned-folder.mjs scripts/launcher-electron-smoke.mjs
/usr/bin/codesign --verify --deep --strict --verbose=2 "$APP"
node scripts/launcher-installed-smoke.mjs --tockteam-launcher-installed-smoke
```
