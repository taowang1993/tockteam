# Linear Sign-Out and Desktop Quit

December 30, 2026 · TockLauncher · `tockteam-qwzg.7`

**Release remains on hold.** The [signed Search Issues check](../2026-12-28-launcher-linear/verification.md#signed-mac-check-after-sign-out) had already shown that the tested grant lost access. Desktop now distinguishes an uncertain sign-out from a command failure. The [results](verification.json) cover the application at `64e21ca4` and the additional quit test at `7d9a612f`. Those runs used simulated sign-in. The later [eight live checks](../2026-12-28-launcher-linear/verification.md#eight-live-read-only-views) used separate read-only sessions.

## Confirmed Findings

All five confirmed findings are fixed.

1. **Medium. A successful command could be reported as failed.** The [Desktop log writer](../../../src/main.ts) added the same failure label to an extension error and an uncertain sign-out. It now uses the sign-out message only for errors the manager marked for that purpose. The [runtime tests](../../../tests/user-raycast-oauth-runtime.test.ts) verified that a lookalike error still carries the command failure label.
2. **Medium. Conflicting shutdown reports could identify the wrong token.** The [command manager](../../../src/user-raycast-manager.ts) kept the last report. Multiple reports now retain only general reason codes. Interrupted shutdown or failed teardown cannot support specific conclusions. A complete, validated pair is required to say that refresh revocation succeeded and access revocation returned HTTP 401. The tests reproduced the old behavior and passed after the fix.
3. **Low. The first fix broke isolated Desktop tests.** The [command error callback](../../../src/main.ts) referenced a helper outside its test context. The first full run had 23 failures. Moving that decision into the log writer kept the callback independent of the helper. All 23 passed in the next full run.
4. **Low. A disabled command looked ready to open.** After restart, the [footer](../../../src/launcher.ts#L1263) displayed **Open Command** when **Kaomoji Search** required setup. It now displays **Set Up Kaomoji Search** from the [catalog](../../../src/trusted-raycast-catalog.ts#L43). The [regression and browser checks](#bundled-command-footer) passed.
5. **Low. A test still expected the old footer code.** The [source check](https://github.com/taowang1993/tockteam/blob/3a73fcd9a46ccca39e2a95d93fbbbe8854d89bba/tests/launcher-renderer-build.test.ts#L187) failed on Windows after the setup label changed. The [replacement test](../../../tests/launcher-renderer-invocation.test.ts#L59) checks the visible text and accessible name for each action. The [hosted checks](#hosted-checks-after-the-footer-fix) passed.

## What Sign-Out Established

The [earlier live receipt](../2026-12-28-launcher-linear/desktop-access-check.json) used the same read-only package. The same unexpired credential that worked before sign-out received an authentication error and no data afterward. Linear confirmed refresh revocation. It returned HTTP 401 to the separate access revocation request. That response alone does not establish whether access ended. Only the test copy repeated the read. The cause of the HTTP 401 on the revocation request remains unknown.

The [documented warning](../../../.agents/references/tocklauncher.md) now says “Linear revoked the refresh token but could not confirm that access ended.” It directs the user to revoke access only if the app still appears under **Authorized applications**. Detailed response codes and counts stay in the local log. This change adds no account request or permission.

## Offline Verification

The Mac build used Node 24.20.0 and an ad hoc signature. The temporary installation passed file, signature and notice checks. Its 150 application archive files and 37 separate resources matched the build. Another 21 build outputs were outside that distribution. The verification used the files read back from the installation. This offline run did not open a native Desktop window. Temporary builds and installations were removed.

The nine commands ran with sample data. The worker could communicate only with the local test relay. All 21 checks of the [sign-in page](../2026-12-28-launcher-linear/sign-in-page.test.mjs) and [request limits](../2026-12-28-launcher-linear/read-check.test.mjs) passed. For **My Issues**, the relay accepted the assigned issues query once and refused an unrelated query and a duplicate. The following groups cover different behaviors and overlap with the automated suites.

- **81 sign-out cases.** All nine views ran against nine pairs of simulated provider responses. Nine clean exits had no warning. Each of the other 72 cases gave one expected warning. The 387 simulated reads used 20 distinct queries. All 495 captures matched the [55 reference image hashes](../2026-12-28-launcher-linear/verification.json). Each distinct state was visually reviewed. At 1512 × 949 CSS pixels and 2× scale, the dark renderer had no active skin, overflow or runtime error. Chromium repeated its existing warning about `frame-ancestors` in a meta tag.
- **Nine delayed sign-ins.** Each page waited 126 seconds before the simulated click. No command started early. The simulated callback arrived 110 seconds after the click. Each command loaded its list. In five cases the simulated provider returned HTTP 401 on the second revocation. The strict check retained its failure status and the repeated test read was denied.
- **27 interruptions.** Each view covered refusal, closure while pending and expiry after two minutes. None exchanged a code, read data, sent a revocation request or reported a sign-out warning. All nine untouched start pages expired at ten minutes with no command started. A separate test rejected stale replies before a decline, cancellation and successful retry.
- **18 quit cases.** The production quit handlers and command owner ran with real worker processes and a simulated Electron app. Two quit requests waited for both delayed responses. The workers stopped before the final quit. The nine mixed responses produced one warning each before the log closed. The test detected premature exit when a separate control deliberately removed the wait. The [new regression test](../../../tests/user-raycast-clipboard-quit.test.ts) checks that order with a pending sign-out.

A separate [menu scheduling check](../2026-12-28-launcher-compatibility/refresh.mjs) ran for 31½ minutes with real time. The two 30-minute tasks each ran once. The manual command stayed idle. The scheduler recovered from three deliberate failures without overlapping tasks or leaving timers pending.

## Local and Hosted Checks

The first corrected root run and its coverage repeat each passed 7,959 tests with 52 skips. Separate runs covered 39 of the skips. That left 13 skips in the Mac run. Seven require Linux, one requires a platform other than macOS, two require specific bundles and three use optional services. These skips do not affect the tracker count. The [compatibility inventory](../2026-12-27-launcher-coverage/cases.json) matched all 250 named tests, including 13 from supplemental runs. The audit also verified 131 clauses and 510 citations.

The staged check reproduced all 208 Mac outputs and passed both preview tests, authenticated Desktop routes, six web plugin checks and 2,635 TockTutor tests. The initial isolated copy omitted a tracked TockTutor reference file. Including the committed reference directory fixed the setup. A separate timing test initially checked a canceled request before the simulated browser finished reading. Waiting for both outcomes fixed that test.

After adding the quit test at `7d9a612f`, I repeated the clean build. All 208 outputs matched `64e21ca4`. The full suite passed 7,960 tests with 52 skips and zero failures. The 192 supplemental passes include overlapping tests and cover 39 of those skips. All 250 named cases passed again. All 77 installation and release contract tests passed.

All six jobs in [hosted CI for 93547012](https://github.com/taowang1993/tockteam/actions/runs/52533255350) passed. The [previous installation run](https://github.com/taowang1993/tockteam/actions/runs/52505581311) passed at `1707bb52`. Both installation validators correctly rejected those 27 records for this revision because the launcher reference, Desktop entry point and command manager changed. No release check was relaxed.

GitHub still listed the Linux package from run `52505581311` on December 30. The [baseline check](../../../scripts/check-installed-baseline-run.mjs) accepted the run metadata and rejected three controls with the wrong workflow, the wrong trigger or a failed result. This check covered the package listing.

## Hosted Checks for `13d4a5ec`

All six jobs in [CI](https://github.com/taowang1993/tockteam/actions/runs/52704449681) passed. The [first Windows attempt](https://github.com/taowang1993/tockteam/actions/runs/52704449681/job/163111403646) stopped when TockTutor could not save a temporary note during the search index recovery test. The [Windows retry](https://github.com/taowang1993/tockteam/actions/runs/52704449681/job/163135998650) passed on the same commit. Four local runs of the search index suite and 50 repetitions of the individual case also passed. The original log did not identify the underlying file error.

The [installation run](https://github.com/taowang1993/tockteam/actions/runs/52704432308) passed all 27 checks, covering 12 on macOS, seven on Windows and eight on Linux. Linux restored the Debian package from [run 52505581311](https://github.com/taowang1993/tockteam/actions/runs/52505581311) after an intentional validation failure. All three [reports](../../../scripts/ueli/evidence/) matched the job logs and the tested commit. Both installation validators and all 77 related tests passed on the refreshed records in `19e4de42`.

## Installed Mac Desktop Verification

The [Mac check](mac-desktop.json) passed on `582ee99b` with an unlocked Mac and an extended display. The clean build reproduced all 208 outputs from `64e21ca4`. The temporary installation passed strict signature checks and verified 66 launcher assets, the notices and the three bundled command archives. It used a local ad hoc signature, an isolated profile and the mock Keychain.

The [staged Desktop check](../../../scripts/launcher-electron-smoke.mjs) covered three starts, two requests from a second instance and a reset. All three sessions quit cleanly. The [installed first-use check](../../../scripts/launcher-installed-smoke.mjs) then opened **Google Translate**, **Kaomoji Search** and **Can I Use** twice each. **Can I Use** displayed 14 browser rows and the guard blocked **Open in Browser**. After restart, the changed search setting persisted, both enabled commands opened and **Kaomoji Search** offered setup only.

None of the 42 staged or 17 installed checks detected native focus. Both installed sessions exited with code 0. Each logged one `net::ERR_INCOMPLETE_CHUNKED_ENCODING` during shutdown, which the [browser check](../../../scripts/launcher-installed-smoke.mjs#L59) permits only at that point. No page or console errors occurred during interaction. All observed processes stopped. The temporary installations, profiles and builds were removed.

I reviewed 11 installed launcher screenshots and one staged workbench screenshot at 3024 × 1898 pixels. The local gallery passed a full-image check at five widths after removing the previous template’s crop. The tests used the bundled commands and made no Linear connection.

Two setup problems required retries. The packager reused a temporary directory name from the staged check. The first screenshot checklist also omitted the second opening of **Can I Use**. The completed run used a fresh installation and captured both openings. Neither retry changed the application.

## Bundled Command Footer

The [fix](../../../src/launcher.ts#L1263) at `1b88825b` uses the same catalog entry to decide which setup label to show and which review to open. The [regression test](../../../tests/launcher-renderer-invocation.test.ts#L59) first reproduced **Open Command** on a disabled command. It passed after the change. All 113 focused launcher tests and the TypeScript check passed.

The [browser checks](launcher-checks.json) used the launcher renderer with a simulated catalog. I checked **Set Up Kaomoji Search** in both themes. Return opened **Review Before You Open**. **Back to Results** preserved the query and left the command disabled. The test never approved or launched a command. The enabled result still showed **Open Command**. The setup labels for **Google Translate** and **Can I Use** also matched their accessible names.

The 750 × 475 launcher fit within the 1512 × 949 preview with no skin at 2× scale. All four captures measured 3024 × 1898 pixels. Chromium reported only the existing warning about `frame-ancestors` in a meta tag. The installed Mac check above predates this change.

## Hosted Checks After the Footer Fix

The [first Windows job](https://github.com/taowang1993/tockteam/actions/runs/52729077630/job/163193715161) failed on `3a73fcd9`. I reproduced the failure locally. The two renderer files had one failure in 20 tests. After the [test-only fix](https://github.com/taowang1993/tockteam/commit/3c9cc89c38346d319b39a51c467d680fd4ed05f4), all 21 passed. The cases cover setup, ordinary commands, command inputs, fallback actions and calculator answers. All 202 focused tests passed, as did the TypeScript check. The full local suite passed 7,962 tests and skipped 52.

All six [CI jobs](https://github.com/taowang1993/tockteam/actions/runs/52731110112) passed on `3c9cc89c`, including the [Windows job](https://github.com/taowang1993/tockteam/actions/runs/52731110112/job/163200875261). The [installation run](https://github.com/taowang1993/tockteam/actions/runs/52729059582) continued on `3a73fcd9` because only the two test files changed. All [27 checks](../../../scripts/ueli/installed-evidence-catalog.json) passed, with 12 on macOS, seven on Windows and eight on Linux.

The Windows check used the portable archive. Control Panel was unavailable. The test verified that elevation required confirmation and stopped before invoking it. Linux restored the Debian package from [run 52704432308](https://github.com/taowang1993/tockteam/actions/runs/52704432308) after an intentional validation failure. I verified all three [reports](../../../scripts/ueli/evidence/) against their job logs and commit. Both installation validators and all 77 related tests passed with the refreshed records in `b719a4ba`.

## Remaining Decisions and Evidence

The final review and its parent remain open. The [earlier Mac review](../2026-12-28-launcher-compatibility/report.md) verified both icons. The [scope and credits decision](../2026-12-28-launcher-compatibility/report.md#what-remains-open) covers documentation only. No tag or release was made.

- **Linear.** [All nine views](../2026-12-28-launcher-linear/verification.md#eight-live-read-only-views) now have live read-only evidence. Only **Search Issues** ran live in the signed Desktop window. The separate access token revocation warning remains.
- **Scope.** The four commands that change Linear data and the background menu remain outside this read-only package. The [documented limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) still apply. Release requires a separate decision.

## Repeating the Checks

The focused footer test ran before and after the UI fix. The two renderer files ran together before and after the test fix. The Linear package checks used `output` set to the [reviewed SDK output](../2026-12-28-launcher-linear/report.md#reviewed-build).

```sh
node --test '--test-name-pattern=bundled command footer' tests/launcher-renderer-invocation.test.ts
node --test --test-concurrency=1 tests/launcher-renderer-build.test.ts tests/launcher-renderer-invocation.test.ts
node --test --test-concurrency=2 tests/launcher-renderer-invocation.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-root-refresh-renderer.test.ts tests/launcher-renderer-contract.test.ts tests/launcher-calculator-caption.test.ts tests/launcher-fallback-results.test.ts tests/launcher-local-tools.test.ts tests/trusted-raycast-first-use.test.ts tests/trusted-raycast-composition.test.ts tests/launcher-command-inputs.test.ts
TOCKTEAM_LINEAR_OUTPUT="$output" node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-*.test.ts .beads/reports/2026-12-28-launcher-linear/registration.mjs .beads/reports/2026-12-28-launcher-linear/recovery.mjs
```

From the repository root, the following commands exercise the focused checks, local suite and historical evidence. The final two validate the refreshed installation records and reject stale inputs. The simulated provider results above were collected separately.

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-oauth-runtime.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-clipboard-quit.test.ts
node --test --test-concurrency=1 --test-reporter=tap .beads/reports/2026-12-28-launcher-linear/read-check.test.mjs .beads/reports/2026-12-28-launcher-linear/sign-in-page.test.mjs
node plugins/tocktutor/packages/tockbot-note-runtime/scripts/test-search-index.mjs
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
review=.beads/reports/2026-12-28-launcher-compatibility
python3 -IB "$review/verify.py"
python3 -IB "$review/test_review.py"
node "$review/refresh.mjs" timing elapsed
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```
