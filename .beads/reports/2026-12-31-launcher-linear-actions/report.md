# Linear Sign-Out and Five Launcher Commands

December 31, 2026. The signed Mac search check used `f1877d48`. [Hosted checks](#hosted-checks-for-5e4ddc50) passed at `5e4ddc50`. The [five live commands](#live-linear-actions) ran at `85f2e1c4`. Desktop runtime files were unchanged from `688fb209`. The [package instructions](../../../.agents/references/tocklauncher.md#linear-views-and-actions) cover opt-in setup and permission scopes. The [previous review](../2026-12-30-launcher-final-review/report.md) covers the earlier installed build.

## Confirmed Findings

The review confirmed three findings, listed in order of severity.

1. **Medium — Linear sign-out could leave an unresolved warning even after access ended.** The [OAuth client](../../../src/user-raycast-oauth-client.ts) had no way to distinguish a lost grant from a failed access-token request when a successful refresh-token revocation was followed by HTTP 401. The [new check](../../../src/user-raycast-linear-signout.ts) compares the same minimal viewer query before and after this exact response pair. It discards the ID. Only a successful first read and an explicit authentication denial within the existing time and token limits resolve the warning. This leaves direct revocation counts unchanged. The [23 regression cases](../../../tests/user-raycast-linear-signout.test.ts) passed. A token that still works, missing baseline, timeout or ambiguous reply must leave the warning in place.
2. **Low — The API input test rejected the new first-party dependency.** All 21 cases in [the legacy component suite](../../../tests/user-raycast-action-aliases.test.ts) stopped in the same setup step. The actual build graph contained exactly one additional file, `src/user-raycast-linear-signout.ts`. Including that file in the expected inputs restored all 21 cases. The graph comparison, external package list and source integrity checks remain in force.
3. **Low — A form test could read saved fields before the action settled.** The [form test](../../../tests/user-raycast-form-presentation.test.ts) now waits for and checks the submission outcome before looking at persisted values. It passed eight times on the pinned Node runtime. Application persistence is unchanged.

## Signed Mac Check

**Search Issues passed on a fresh ad hoc signed Mac installation.** On `f1877d48` I verified the selection on the extended display. The local page in Edge waited for the user to choose **Continue to Linear**. Desktop requested only `read` for **TockTeam Linear Test**. One command loaded **Updated Recently** and **Search Results**, then **Back to Search** returned to the launcher. The [redacted checks](checks.json) show no runtime errors, command errors or sign-out warnings. The normal log does not distinguish a direct pair of successful revocations from a successful check that access ended after a mixed response.

Two earlier attempts on `688fb209` timed out before provider consent. The test had automatically pressed **Continue to Linear**. Those attempts did not load issue data. For the successful retry, I removed the automatic click from the test and gave the user ten minutes to start. The two-minute authorization period stayed unchanged.

All 71 page checks, 10 preflight registration checks, 23 sign-out cases and 10 checks against the installed code passed. The callback closed, the worker stopped, the test installation was disabled and its working directory was removed. Cleanup left the source intact and removed the temporary installations, profiles and builds. All three builds matched the 208 output files from the staged Mac check at `638fcf50`. The [earlier diagnostic](../2026-12-28-launcher-linear/verification.md#signed-mac-check-after-sign-out) separately recorded successful access followed by authentication denial on an older build.

## What the Five Commands Do

The [combined package](../../../scripts/prepare-linear-search.mjs) has 302 files and 29,577,807 bytes. Its [checked digest](../../../src/user-raycast-linear-package.ts) is `64f9524e6fac46e0ec393b961a6c6a8e48e572be32ac8919c89128972c1625b5`. The nine read-only entry points in this package match the reviewed view package byte for byte. The five new [TockTeam implementations](../../../scripts/linear-commands.mjs) retain the command names and launch modes. The action registration is separate and requires this exact installation, package, mode and command. No existing approval grants access to these actions.

- **Create Issue** loads team choices and validates the destination, parent, project and selected fields before creation.
- **Create Project** takes one or more teams, project details, lead, members and dates.
- **Create Issue for Myself** resolves the signed-in user and the configured team and optional status.
- **Quick Add Comment to Issue** resolves the issue and shows the target and comment together before submission.
- **Unread Notifications** loads on explicit sign-in. It filters read, duplicate and snoozed items and supports opening links, refreshing, marking loaded entries as read and signing out.

Each change requires confirmation. The [operation tests](../../../tests/user-raycast-linear-operations.test.ts) exercise cancellation, concurrent submissions, stale notifications and ambiguous replies. The command never retries an uncertain change automatically. The [connection tests](../../../tests/user-raycast-linear-connection.test.ts) check permission matching. The 10 fixed GraphQL documents validated against the [Linear schema](https://github.com/linear/linear/blob/master/packages/sdk/src/schema.graphql) with SHA-256 `c9392e267aef8f743afbbcf6113001612f877e436b7917149c9381c61cba481c`.

### Offline Evidence

The [worker test](../../../tests/user-raycast-linear-commands.test.ts) prepared the exact package and ran only the five first-party actions. A [fake provider](../../../tests/fixtures/linear-action-provider.ts) replaced outgoing requests in each disposable worker. The launcher used its real local callback, session and sign-out logic. Each synthetic example produced one expected mutation after confirmation. The test recorded the initial successful read, both revocation attempts and denial on the repeated read. A separate control kept access active and all five checks detected the unresolved warning. No real workspace changes were made.

The dark **Create Issue** and **Create Project** previews used sample data in an isolated Edge renderer at 1512 × 949 and 2× scale. I inspected both images and checked both forms' submit controls. The exact package with simulated authorization reproduced both images byte for byte. Both forms stayed within the viewport. The renderer reported zero outside requests and zero console or page errors. The first combined run wrote browser and runner cleanup records to the same filename. I verified removal separately and repeated the run with distinct filenames. All seven observed browser processes retired and both cleanup records passed. The image SHA-256 values were `1213c182bd271be4e0c940e7a751a22613ae40be9282d475dadf86ea28dc929f` and `2886031a99d71154b10ad9d61ec9ac0eb039aeffa53f43ee6c643668091dfaa1`, respectively.

## Live Linear Actions

All five commands connected to Linear on macOS at `85f2e1c4`. Linear confirmed four changes on the first run. **Unread Notifications** loaded and refreshed the menu. Neither read found an eligible notification for the first test issue, so that run left every notification unchanged. A [separate live check](#mark-as-read) at `e054a316` verified the fifth change.

The first read-only check stopped when the workspace name differed from the sign-in app’s name. The owner then selected the destination and approved the specific changes. Each command used its own browser consent and signed out before the next command. A temporary check verified the workspace, team and signed-in account across the run. It allowed one submission per approved action after matching the confirmation text and request fields.

| Command | Live Result |
| --- | --- |
| **Create Issue** | Linear returned the test issue with the requested title and an identifier. |
| **Create Issue for Myself** | Linear accepted the second issue with the signed-in user as assignee. |
| **Quick Add Comment to Issue** | The command resolved the first test issue and added one comment to it. |
| **Create Project** | Linear accepted one test project for the selected team. |
| **Unread Notifications** | **Sign In to Linear**, **Refresh** and **Sign Out** passed. **Mark as Read** passed on a new reminder for the first test issue. |

The [redacted results](checks.json) cover the Mac command manager and five packaged workers with a simulated launcher window. The signed Desktop window check above covered **Search Issues**. All five live sessions received HTTP 200 on the initial account read, HTTP 200 on refresh-token revocation, HTTP 401 on access-token revocation and HTTP 401 on the repeated account read. The repeated read confirmed that access had ended. All five workers stopped without warnings. The callback closed and the temporary installation and identity files were removed. The approved test records remain in Linear.

### Mark as Read

The owner approved a separate sign-in and one reminder on the first test issue. A temporary helper verified the workspace, team, creator, issue identifier and title before scheduling the reminder. The reminder was test setup. The launcher itself made one change through **Mark as Read**.

After delivery, the command loaded the new reminder. A read of that specific notification confirmed it was unread before the action. Linear accepted the update and returned a read timestamp for the same notification. Refreshing removed it from the unread list. No other notification was marked read.

The follow-up used the same package and Mac command manager. As in the first five sessions, the account read succeeded before sign-out and failed authentication afterward. The worker exited without warnings, the callback closed and the temporary installation was removed. The [redacted results](checks.json) record this run separately under `markAsReadFollowUp`.

## Local Verification

The first clean root run on `688fb209` had 21 failures in the setup described above. The focused repeat passed all 21. The [stricter package test](../../../tests/user-raycast-linear-commands.test.ts) was added at `f1877d48`. Only tests changed between `688fb209` and `f1877d48`. Both clean core builds produced the same 208 files. TypeScript passed. The local macOS arm64 root run at `f1877d48` passed 8,022 of 8,075 tests, with 53 skips and zero failures or cancellations. All 21 previously failing test names are present in the passing results.

The initial focused tests passed 467 cases. After adding the worker proof, all 72 Linear tests passed with the reviewed SDK output, including the four package cases skipped in the default environment. The standalone worker test also passed its six cases without that output. These results overlap the root run.

Matching individual test names across the runs verified 40 of the 53 skipped cases separately. The four Linear cases above, 28 cases from the 36 controlled Mac runtime tests, five native graphics checks, one 305-second idle connection check, one source comparison and one simulated browser failure account for those 40. The 13 remaining skips include seven Linux checks, one other non-Mac check, one live model test, three Google Translate checks and one Kaomoji execution check. None are Linear cases.

The two compatibility matrix tests confirmed the pinned command list, file contents and modes. All 1,085 files in the ten source trees matched the [recorded upstream revision](https://github.com/raycast/extensions/tree/1063bfaa34be81528c4e397c91b57c42ec370d79). This was a local comparison without executing the research samples.

### Repeating the Automated Checks

Use the repository's Node 24.20.0 and prepared dependencies. Run the following from the root with the real reviewed SDK output in `TOCKTEAM_LINEAR_OUTPUT`. Leave that variable unset for the standalone form and menu examples. The exact package test needs its local callback port free. Keep live sign-in closed during the offline checks.

```zsh
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-action-aliases.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-*.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-*.test.ts tests/user-raycast-oauth-*.test.ts tests/user-raycast-oauth.test.ts tests/user-raycast-oauth-linear-verification.test.mjs tests/user-raycast-clipboard-quit.test.ts tests/user-raycast-menu-{api,lifetime,refresh-*}.test.ts tests/user-raycast-{root-search,root-refresh-search,launcher-icons}.test.ts tests/launcher-{contract,ipc,installed-command-renderer,command-shortcut-dialog,renderer-build,renderer-invocation}.test.ts tests/user-raycast-{form-presentation,form-choice-images-child,alert-runtime,command-alias-roundtrip}.test.ts
```

For the isolated form previews, set `TOCKTEAM_LINEAR_BROWSER_CLI` to the absolute Playwright CLI JavaScript entry point and run `node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-commands.test.ts`. The browser proof uses the launcher renderer with a disposable profile and mock Keychain.

For the supplemental checks, set `TOCKTEAM_OWNED_CHECK_ROOT` to a private disposable Mac test directory containing `.noindex-` in the path. Run the tests under an owner that stops every child, checks the directory is idle and removes it after completion or failure. Point `RAYCAST_EXTENSION_SAMPLES` at the separately stored source snapshot and `TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE` at the canonical Playwright CLI 0.1.27 package manifest.

```zsh
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-appearance-runtime.test.ts tests/user-raycast-launch.test.ts tests/user-raycast-open-with-runtime.test.ts tests/user-raycast-search-dropdown-runtime.test.ts tests/user-raycast-native-applications-runtime.test.ts
TOCKTEAM_RAYCAST_ARTWORK_PIXELS_MODE=run TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY=1 TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE=run TOCKTEAM_RAYCAST_ARCS_COVERAGE_MODE=run TOCKTEAM_RAYCAST_TEXT_RENDER_MODE=run node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-menu-artwork-pixels-native.test.ts tests/user-raycast-svg-curved-outline-native.test.ts tests/user-raycast-svg-stroke-coverage-native.test.ts tests/user-raycast-svg-arcs-coverage-native.test.ts tests/user-raycast-svg-text-render-native.test.ts
TRUSTED_RAYCAST_IDLE_TEST_MS=305000 node --test --test-concurrency=1 --test-reporter=tap '--test-name-pattern=Host activation remains live beyond fetch body timeout' tests/trusted-raycast-activation.test.ts
node --test --test-reporter=tap tests/raycast-compatibility-matrix.test.ts
node --test --test-reporter=tap tests/tocktutor-graph-capture-handoff.test.ts
```

## Hosted Checks for `5e4ddc50`

[CI](https://github.com/taowang1993/tockteam/actions/runs/52871064246) and [the installation workflow](https://github.com/taowang1993/tockteam/actions/runs/52870994505) passed on their first attempts. Only the launcher reference and the two files in this report changed between the local test at `f1877d48` and the hosted test at `5e4ddc50`. The [results](checks.json) identify the tested commits, jobs, artifact digests and report hashes.

All six CI jobs passed. The runtime and Nix smoke tests passed alongside four platform suites. The suites cover different and overlapping sets of tests.

| Root Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| macOS arm64 | 8,022 | 0 | 53 |
| macOS x64 | 7,934 | 0 | 53 |
| Windows x64 | 3,463 | 0 | 103 |
| Linux x64 | 7,652 | 0 | 144 |

Eight of the 13 outstanding local skips passed by name in the Linux log. Five optional tests remain unverified by this comparison. They cover one live model case, three Google Translate cases and one Kaomoji case.

The [installation records](../../../scripts/ueli/installed-evidence-catalog.json) cover 12 [Mac checks](../../../scripts/ueli/evidence/installed-macos.json), seven [Windows checks](../../../scripts/ueli/evidence/installed-windows.json) and eight [Linux checks](../../../scripts/ueli/evidence/installed-linux.json). All 27 passed, including rollback and cleanup. The Mac build used an ad hoc signature. The Windows portable archive test verified that elevation required confirmation and stopped before elevation. Control Panel was unavailable. After a deliberate validation failure, Linux reinstalled the Debian package from [run 52729059582](https://github.com/taowang1993/tockteam/actions/runs/52729059582) and restored the saved setting.

The two installation validators had rejected the earlier records at `3a73fcd9` because the runtime changed. Both accepted the new records before and after commit `d55da8cf`. All 77 related tests passed. These commands check the records without publishing a release.

```zsh
node --test --test-concurrency=1 --test-reporter=tap tests/launcher-installed.test.ts tests/installed-baseline-run.test.mjs tests/release-version.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
node scripts/ueli/check-package-feasibility.mjs
node scripts/check-release-version.mjs --tag v0.1.14
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

## Remaining Verification and Release

- All five actions passed through the Mac command manager. Native Desktop interaction for these five actions and bulk notification updates were outside these runs. **Create Project** and **Unread Notifications** request broad write access. Use a test workspace for future runs.
- The new commands have bounded lists and a smaller feature set than the original extension. They omit template selection and file uploads. Parent issues use a typed identifier, estimates use whole numbers and pickers limit the number of options. The menu examines at most 250 recent items and displays eight at a time. A batch can partially succeed on a slow or interrupted connection. Refresh before retrying.
- The [previous decisions](../2026-12-30-launcher-final-review/report.md) still apply. The final review, release check `tockteam-qwzg.7` and parent `tockteam-qwzg` remain open. Release approval is withheld. No release or tag was created.
