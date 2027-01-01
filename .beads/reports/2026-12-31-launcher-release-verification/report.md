# TockLauncher Release Verification

## Linear Reminder Verification on January 1 at `1ec48a9e`

**Mark All as Read passed on the signed Mac build.** Linear confirmed both reminders as read and the menu showed **No Unread Notifications**. The [verification record](linear-reminder-result.json) covers the existing pair, the two updates and sign-out. This check found no product defects. Release approval remains on hold.

Linear recorded both reminders about 45 seconds after the first delivery check. That explains why the earlier time limit rejected the pair. The owner reviewed the two issue numbers and creation times and approved those exact reminders. The test created no new reminders.

The launcher asked **Mark 2 loaded notifications as read?** The test checked the complete inbox and matched the remaining reminders to the approved pair before each update. It verified each changed item separately. The unread count went from two to one to zero.

After **Sign Out**, the menu returned to **Sign In to Linear**. Linear accepted the refresh token revocation and returned HTTP 401 for access token revocation. The same account read that succeeded before sign-out then returned HTTP 401, confirming that access had ended. The test processes stopped and the temporary app, profile and build were removed.

The test helper passed 121 offline reminder checks and 12 approval checks. Missing, expired or mismatched approval prevented changes. The launcher code stayed unchanged.

## Installation Checks and Linear Reminders at `5af17fc0`

**All 27 installation checks and all six CI jobs passed. This run stopped before Mark All as Read.** The release is on hold. The installation and reminder checks identified no confirmed product defects. The [verification record](sign-out-checks.json) separates installed results, the incomplete live check and offline tests.

[CI #97](https://github.com/taowang1993/tockteam/actions/runs/52976531972) and [installation run #35](https://github.com/taowang1993/tockteam/actions/runs/52976557672) tested version `0.1.14` at `5af17fc0`. The three downloaded reports account for 12 macOS, 7 Windows and 8 Linux checks. Linux recovered the prior Debian package and settings from [the previous run](https://github.com/taowang1993/tockteam/actions/runs/52939658662) after a deliberate failure. Windows used a portable archive. Control Panel was unavailable and the test stopped before requesting elevation. The Mac build used an ad hoc signature for internal testing.

The [first Intel Mac job](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164025064278) reached the 60-minute test limit after reporting failures in two shutdown cases. The log ended before the individual failure details. All nine [interruption tests](../../../tests/raycast-packaged-interruption.test.ts) passed locally. The SIGTERM and SIGINT cases each passed ten times including the full-file run. Delaying worker startup by 8.5 seconds in a temporary copy caused both cases to miss their eight-second readiness limit. They passed again without the delay. The precise cause on GitHub remains unknown.

The [second attempt](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164061241650) passed the shutdown tests but reported a different failure. The system archive tool timed out during [extension setup](../../../src/user-raycast-manager.ts#L340). It stopped before the [wrong-namespace case](../../../tests/user-raycast-cross-command.test.ts#L131) could evaluate the expected rejection. All 23 cases in that file passed locally. The affected case passed ten times, including the full-file run. A test-only stand-in that stalled for longer than the existing 15-second limit reproduced the timeout and the temporary folder was removed. The original tool completed in under 65 ms before and after that experiment on the local Mac. The GitHub runner’s delay remains unexplained.

The [third attempt](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164090081835) hit that same unpacking timeout at a different point. The [unanswered approval case](../../../tests/user-raycast-cross-command.test.ts#L163) had already confirmed the approval deadline. Its next command stalled in setup. The other 7,816 tests that passed in the second attempt’s larger batch passed again.

I measured 221 extractions of the complete archive on the local Apple silicon Mac. They took a median of 64.39 ms each. Extracting only the three packages the renderer needs reduced the median to 11.42 ms over 221 extractions. Both versions passed the same 110 test executions. A separate resolution check showed that this experiment would remove access to `axios` and `undici` from an installed command that relies on the current package layout. The launcher still extracts the complete archive. The measurements cover local unpacking time only.

In the [fourth attempt](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164115278220) both archive cases passed. The [repeated-switch test](../../../tests/user-raycast-command-owner-runtime.test.ts#L145) timed out waiting for a command. It passed on the first three attempts and ten times in a separate local run. Stalling extraction on the third local launch reproduced the same observation timeout. Both control runs reached 11 distinct command sessions. The GitHub log does not identify the cause of that timeout.

The [fifth attempt](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164139636004) passed all 123 isolated tests. The SIGHUP case then timed out during the [one-second process check](../../../scripts/trusted-raycast-process.mjs#L150). Each of the three shutdown signals passed ten times locally in a separate run. In a disposable copy, I checked a scheduling change that runs this test file alone on Intel Macs. It preserved all 1,096 files, the other platforms and the coverage order. It has not run on GitHub.

GitHub reported that the [sixth runner](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164169895697) lost contact with the server during Node.js setup. No tests ran on that machine.

The [seventh attempt](https://github.com/taowang1993/tockteam/actions/runs/52976531972/job/164191385062) passed on the original commit with all test limits unchanged. Only the Intel Mac job ran again.

### Live Result on the Mac

The signed test copy opened **Unread Notifications**. It verified the two existing test issues and found zero unread items. Linear accepted one reminder per issue. **Refresh** then returned two unread items. The test helper could not prove that both were the intended reminders. It stopped before confirmation and the menu showed **Linear Warning**. The test marked **zero** items read and created no new issues. The one retained screenshot shows the command selected before sign-in.

The initial account read succeeded. Linear returned HTTP 200 for refresh-token revocation and HTTP 401 for access-token revocation. Cleanup ran after the check stopped and did not repeat the account read. These responses alone cannot confirm that access ended. The test processes exited and the disposable app, profile and build directory were removed.

### Offline Verification

Two builds of the same source produced 208 matching outputs. All 150 packaged files checked against the build matched, including the Linear sign-out code. The 77 Linear tests and 77 installation and release tests passed, along with type checking, package checks and the version check. With simulated replies, the packaged sign-out code confirmed a delayed denial in about 5.5 seconds. It kept the warning when access remained active and reported a timeout when replies stalled.

The test helper rejected a simulated reminder whose scheduled time remained visible after delivery. The live run retained no notification details that could establish whether the same thing happened there. With network access blocked, 35 tests covered scheduled reminders, 42 covered reusing an existing pair without scheduling more, and eight covered the command and sign-out together. These changes affect the test helper only.

A separate overnight rehearsal used sample data and the two recorded scheduling times. All 20 scenarios passed. Four valid pairs reached the simulated read action, and 16 unsafe cases stopped before any update. In seven rejection cases the helper reported only a category for the mismatch. All eight requests validated against the [pinned Linear schema](https://github.com/linear/linear/blob/aacef3137086c3c57fd854227919e997e58f62dc/packages/sdk/src/schema.graphql). This rehearsal used no live credentials and sent no requests to an account.

### Follow-Up Verification

The [January 1 check](linear-reminder-result.json) verified the two original reminders, both updates and loss of access after sign-out. Release approval remains separate. The compatibility claim stays limited to the reviewed Mac commands.

## Live Linear Checks at `bd77fd46` and Offline Fix at `978245db`

**Four live actions completed. The bulk update remains unverified.** The [verification record](installed-linear-live.json) separates the live build from the later timing fix. Release remains on hold.

The installed Mac app created two test issues, one assigned to the signed-in user. The next session matched both issues by title, creation time, creator and team, checked the second assignment, created one project and added one comment to the first issue. The final session checked the same issues again. No write was repeated.

**Unread Notifications** found two unread items before either test reminder existed. The test stopped before scheduling a reminder or marking any item as read. It never confirmed **Mark All as Read** against live data. The menu showed **Linear Warning** after the test blocked the request. The [sample run](installed-linear-samples.json) covers successful bulk updates and cancellation.

### Sign-Out Results

Three sessions confirmed loss of access automatically. **Create Issue**, **Create Project** and **Unread Notifications** each read the account successfully before sign-out and received an authentication error on the repeat read. For **Create Issue for Myself**, the test relay timed out at 1,450 ms before it could confirm the baseline or either revocation. The test used a longer relay timeout for the last three pages so it could record late replies. For **Quick Add Comment to Issue**, the launcher stopped waiting before the relay received either reply. After each timeout, the account owner checked **Authorized applications** and reported the test app absent. Neither manual check establishes the result of a repeat read.

### Confirmed Finding in This Run

This run identified one product issue.

1. **Medium. Slow Linear replies can leave sign-out unconfirmed after a successful command.** The comment session received a refresh response in 2,887 ms and an access response in 1,719 ms. Both exceeded the [worker's request limit](../../../src/user-raycast-contract.ts#L72). Simply increasing that limit still let the [process supervisor](../../../scripts/trusted-raycast-process.mjs#L245) stop the worker too early. Commit `978245db` allows 3,500 ms per request and 7,500 ms for Linear to finish and exit. Ordinary workers retain their two-second cap. The [sign-out test](../../../tests/user-raycast-linear-signout.test.ts#L88) and [shutdown test](../../../tests/user-raycast-oauth-runtime.test.ts#L104) reproduced the failures and passed after the fix. Live verification of the new timing is pending.

### Verification and Cleanup

The offline replay confirmed sign-out in 5.49 seconds with the recorded delays and a simulated denial on the repeat read. A successful repeat read and a stalled provider both preserved the warning. The 34-file Linear, OAuth and process suite passed all 298 checks with no skips. TypeScript passed. An initial test restriction blocked macOS process inspection. The passing run restricted the workers’ external connections and verified that all 64 workers exited. A separate run of the following focused command passed all 56 checks.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-signout.test.ts tests/user-raycast-oauth-cleanup.test.ts tests/user-raycast-oauth-runtime.test.ts tests/trusted-raycast-process.test.ts
```

The live build passed local ad hoc signature verification and matched 208 build outputs and 150 files read back from the archive. The reviewed **Linear (Views and Actions)** package contained 302 files. I reviewed seven private launcher screenshots for project creation, comment submission and notification command selection. The first session retained only checksums for its six captures. The gallery passed a separate headless Chromium check. All test processes, disposable installations, profiles and build outputs were removed.

### Checks Pending at the Time of the Earlier Run

The live bulk update still requires a clean test inbox, two matching test reminders and a fresh decision to run it. The earlier [CI run](https://github.com/taowang1993/tockteam/actions/runs/52939670882) and [27 installation checks](https://github.com/taowang1993/tockteam/actions/runs/52939658662) cover `6b7c99ed`. Both local installation validators correctly rejected those records after the timing change. The version check passed for `v0.1.14`. New CI and installation checks and release approval remain outstanding. The scope stays limited to the reviewed Mac commands.

## Installed Linear Sample Checks at `30e82dfe`

**All five commands passed on sample data.** This run had zero confirmed product findings. The [verification record](installed-linear-samples.json) covers the installed Mac app with a simulated Linear provider. The run used no live account and made no changes in Linear. The release remains on hold.

- **Create Issue** and **Create Project** kept the drafts after **Cancel** and sent no creation requests until confirmation. Each confirmed draft produced one sample record and the expected success message.
- **Create Issue for Myself** and **Quick Add Comment to Issue** showed errors for missing values before sign-in. The completed requests assigned an issue to the sample user and added one comment to the sample issue PR-42. The launcher showed **Issue Created** and **Comment Added**.
- **Unread Notifications** showed eight items on the first page and two on the next. **Previous Page** restored the first eight. Canceling **Mark as Read** kept all ten unread. Confirming removed only the first item. **Mark All as Read** counted nine, left them unchanged on **Cancel** and updated each one once on confirmation. The menu showed **No Unread Notifications**, then **Sign In to Linear** after **Sign Out**.

The disposable, locally signed build matched all 208 reference outputs and the application archive. All 150 files checked inside the archive matched. The test used the reviewed 302-file **Linear (Views and Actions)** package. The simulated provider rejected a repeat read after each of the five sign-outs.

I reviewed 33 captures from the passing run, including 14 launcher screens, ten confirmations and nine native menu windows. The test moved four notification confirmations to the iPad after they appeared on the built-in display. Automatic placement on the iPad remains unverified. Their captures show the dialogs after the move. The menu actions ran through the app’s native handlers. I verified that the test processes exited and the temporary installations, profiles and build folder were removed.

Two earlier attempts stopped during verification. The first detected a dialog on the built-in display and logged warnings as the browser automation attached to new windows. The second treated normal menu tracking events after completion as a failure. The final run rechecked dialog placement, kept the browser automation disconnected while confirmations opened and waited for the last menu to close. No application code changed.

### Verification Pending at the Time of the Sample Run

The installed checks against a real Linear account, including a bulk update, were still pending at that point. The earlier [live actions](../2026-12-31-launcher-linear-actions/report.md#live-linear-actions) used a simulated window. The sample run does not authorize live changes or a release.

## Earlier Installed Linear Attempt at `2bb4c3e2`

**The release remains on hold.** I checked the [current branch snapshot](https://github.com/taowang1993/tockteam/commit/2bb4c3e2c1300977e09528cb706b1394a1d98ea4) against the [hosted results](menu-fix-checks.json). All eight files changed since the tested application commit contain documentation, reports or installation evidence. The fresh ad hoc Mac build matched all 208 outputs and the packaged application archive. All 150 files read back from that archive matched. The signature, 66 assets and notices passed verification.

### Package Scope

I confirmed no new application defects. I found one ambiguity in the documentation.

1. **Low — The package count needs context.** The [extension guide](../../../.agents/references/tocklauncher.md#L213) mentions two layouts. A reader could miss the newer choices or assume an earlier approval covers them. The [December 28 check](../2026-12-28-launcher-linear/report.md#reviewed-build) covered the normalized SDK build and **Linear (Read-Only Issue Search)**. The newer **Linear (Read-Only Views)** and [**Linear (Views and Actions)**](../../../.agents/references/tocklauncher.md#linear-views-and-actions) packages each need separate approval and start disabled. I verified the names against the [preparation script](../../../scripts/prepare-linear-search.mjs#L68). This clarification applies to the review. The guide is unchanged because the [installation validator](../../../scripts/ueli/installed-evidence.mjs#L185) requires new evidence after changes to that file.

### What Passed

- All 76 Linear tests and 77 installation and release tests passed with no skips. TypeScript, package feasibility, version `v0.1.14`, and both installation validators passed. The 27 required records match their reports for macOS (12), Windows (7) and Linux (8).
- The [coverage verifier](../2026-12-27-launcher-coverage/verify.py) checked the saved evidence for 131 clauses. I compared the 510 source references with this revision. Of those, 416 still match at the same line, 90 moved with unchanged text, and the four [previously reviewed changes](#source-and-installation-checks) are unchanged since that review. This comparison reused the historical evidence.
- I used a test harness to check the proposed two-reminder limit. It passed 29 checks for the target notifications and 25 simulated scenarios for the [bulk operation](../../../scripts/linear-operations.mjs#L153). It refused unrelated targets and incomplete lists. When an extra item appeared after the first update, the harness stopped before the second. This restriction belongs to the verification harness. The normal command applies to the unread items it loaded.

### Installed Window and Account Checks

The disposable installation used the reviewed 302-file package, the packaged Mac menu bridge and a simulated Linear account. The signed Desktop app opened on the extended display. **Unread Notifications** showed ten sample items. **Next Page** showed the last two and **Previous Page** returned to the first eight.

The installed run stopped at **Mark as Read**. The automation missed the confirmation while looking for a fixed window title. It sent no notification changes. The simulated provider rejected the repeat read after cleanup. I revised the test to check the dialog content and wait for the window to close. Two isolated tests passed for that change. The Mac was locked before the installed retry. The temporary apps, profiles, captures from the incomplete run and build files were removed.

The [earlier live actions](../2026-12-31-launcher-linear-actions/report.md#live-linear-actions) used a simulated window. All five actions still need verification in the installed Desktop window against Linear, including a live bulk update. No live account was used in this run. No release was approved, tagged or published.

**Menu fixes verified on [`6b7c99ed`](https://github.com/taowang1993/tockteam/commit/6b7c99ed9c782de94964503e0170e11a4a8f654e).** Both confirmed findings from the Mac menu review are fixed. [CI #96](https://github.com/taowang1993/tockteam/actions/runs/52939670882) passed all six jobs on the first attempt. The [installation run](https://github.com/taowang1993/tockteam/actions/runs/52939658662) passed all 27 checks. [`e3ef78e0`](https://github.com/taowang1993/tockteam/commit/e3ef78e0ebde3878175017929ec68e44f3adbdc0) records the three reports. Release approval remains withheld.

## Unread Notifications on the Mac

1. **Low — Empty inboxes looked identical.** The [command](../../../scripts/linear-commands.mjs#L222) now puts the explanation in a disabled menu row. **Linear 0** showed **No Unread Notifications** after a complete read. **Linear 0+** showed **No Unread Notifications on Loaded Pages** after the first 250 notifications. An unread sample remained on the next page. These were the only two changed images across 63 matching menu openings and six submenus.
2. **Low — The confirmation overstated the scope of a change.** The [menu](../../../scripts/linear-commands.mjs#L230) and [confirmation](../../../scripts/linear-operations.mjs#L158) now use the same title from the latest successful inbox read. The heading and primary button matched **Mark Loaded as Read** for a partial inbox and **Mark All as Read** for a complete inbox. Both dialogs showed nine loaded notifications. **Cancel** left all nine unread and sent no update.

The [verification record](menu-fix-checks.json) includes the screenshot hashes, titles and results. All 12 scenarios passed on the extended iPad. I inspected the 19 distinct images in the private gallery. The gallery loaded all 71 PNG files. The disabled rows, headings and buttons fit without clipping.

The isolated, locally signed Electron app used the Desktop controller, a Mac menu bridge identical to the packaged binary and sample Linear data. It opened AppKit menus programmatically. A second pass displayed both Desktop confirmations without taking focus and used their **Cancel** buttons. Other replies were simulated. Attaching the capture tool before Electron left its blank page caused a preload warning. Attaching after the document loaded produced both captures without errors. All test windows, temporary installations and processes were removed. No live Linear account was used.

### Build and Installation Results

The fresh ad hoc Mac build passed strict signature verification, checks for 66 assets and the notice checks. All 150 files read back from the app matched. Of 208 build outputs, only `main.js` and its source map changed from `0dd82f13`. The [new Linear package](../../../src/user-raycast-linear-package.ts#L51) has its own identity. Existing installations are unchanged. To use the fixes, follow the [package instructions](../../../.agents/references/tocklauncher.md#L419) to prepare, approve, enable and register **Linear (Views and Actions)**, then restart the updated Desktop app.

The installation reports verify 12 checks on macOS arm64, seven on Windows x64 and eight on Linux x64. The Linux check restored the Debian package and settings from [run 52919985003](https://github.com/taowang1993/tockteam/actions/runs/52919985003). The Windows test used the portable archive. Control Panel was unavailable. The test verified that administrator access requires confirmation without requesting it.

The focused tests reproduced both issues before the fix and passed afterward. The full local run passed all 76 Linear tests with the offline package, all 77 installation and release tests, TypeScript, package feasibility, version and both installation validators. Reproduce the focused tests with this command.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-commands.test.ts tests/user-raycast-linear-operations.test.ts
```

## Previous Verification at `0dd82f13`

**Update for [`0dd82f13`](https://github.com/taowang1993/tockteam/commit/0dd82f134eb8a63cb618d82d9024c1793d5daa23).** Both fixes are on the branch. [CI #95](https://github.com/taowang1993/tockteam/actions/runs/52920000641) passed all six jobs after two Apple silicon retries. The [installation workflow](https://github.com/taowang1993/tockteam/actions/runs/52919985003) passed on all three platforms. [`f5d0254e`](https://github.com/taowang1993/tockteam/commit/f5d0254e3aff77a5a9c662a351eb6aeae47b5281) records all 27 results. See the [follow-up checks](linear-fix-checks.json). Release approval remains withheld.

## Linear Fix Verification

This update verifies fixes for both confirmed findings from the original review.

1. **High — Repeat sign-in after unconfirmed sign-out.** The [OAuth client](../../../src/user-raycast-oauth-client.ts#L154) blocks a new request and authorization while sign-out is pending or unconfirmed. The regression test failed before the fix and passed afterward. With an uncertain sign-out, the simulated provider saw one grant and one cleanup attempt. A confirmed sign-out allowed the next sign-in.
2. **Medium — Stale counts and actions in Unread Notifications.** The [menu](../../../scripts/linear-commands.mjs#L159) now replaces the stale count with **Linear Warning**. It hides the actions that change notifications until a refresh succeeds. The command test failed before the fix and passed afterward. The signed build includes the updated client. Existing installations need a newly prepared and approved Linear package to see the menu changes.

The 12 offline scenarios exercised the Desktop controller with a simulated menu, confirmations and provider. The subsequent native check covered the same cases with real AppKit menus. It verified the two fixes and found two additional issues in how the menu describes the inbox. Neither run contacted Linear.

A fresh ad hoc Mac build matched the 208 candidate outputs. All 150 packaged files matched, including the eight changed files that ship. Strict signature verification and checks for 66 assets and the notices passed. The disposable copy was removed. The [installation records](../../../scripts/ueli/installed-evidence-catalog.json) cover macOS arm64 (12), Windows x64 (7) and Linux x64 (8). Linux restored the Debian package and settings from [run 52870994505](https://github.com/taowang1993/tockteam/actions/runs/52870994505). Windows Control Panel was unavailable. The test checked the confirmation requirement without elevation.

### Native Mac Menu Verification

All 12 action and lifecycle scenarios passed on the extended iPad display. The [native check record](linear-fix-checks.json) includes the 69 screenshot hashes, recorded menu bar titles and scenario results. I inspected all 16 distinct images. The other captures matched them byte for byte.

- A failed refresh replaced the count with **Linear Warning**. Only **Open Inbox**, **Refresh** and **Sign Out** stayed available. After a batch stopped partway through, a refresh restored **Linear 7+** and the expected seven loaded entries. Retrying the read did not repeat a change.
- A failed first load offered **Sign In to Linear** after cleanup. An unconfirmed sign-out showed **Check Linear to confirm sign-out.** and **Restart the command after checking Linear.** Neither row was actionable. The simulated provider recorded one grant. Confirmed sign-out allowed a second sign-in.
- The check covered both pages, individual and bulk changes, cancellation, lost replies, stale actions and quitting. It verified 63 menu openings and six separately opened notification submenus. All 12 status items were removed. The disposable apps, processes and profiles were cleaned up.

**The initial Mac review found two additional issues.** Both are [fixed in the follow-up](#unread-notifications-on-the-mac). Both affect what users see. The checks found no change to an unloaded item.

1. **Low — Missing empty inbox message.** Captures 008 and 019 were identical. **Linear 0** and **Linear 0+** both opened to three actions without an explanation. In the second case an unread sample was on page six, beyond the [250-item limit](../../../scripts/linear-operations.mjs#L144). The [command](../../../scripts/linear-commands.mjs#L222) puts **No Unread Notifications** in a section with no children. [Desktop](../../../src/user-raycast-desktop-menu.ts#L52) omits empty sections. Use a standalone message that distinguishes a complete inbox from a limited read. Reproduced on the Mac. This describes the original build.
2. **Low — Confirmation title overstates the scope of a partial batch.** The [menu](../../../scripts/linear-commands.mjs#L229) offered **Mark Loaded as Read**, but all three [confirmation requests](../../../scripts/linear-operations.mjs#L164) for that action said **Mark All as Read**. The body specifies the loaded count. The title can suggest a wider change than the action performs. Match the title to the action when more pages exist. Verified at the confirmation request, with simulated answers. This describes the original build.

**Scope.** A locally signed, isolated Electron app used the Desktop controller and a native menu binary identical to the one in the verified build. The check invoked AppKit actions programmatically. Linear and confirmation replies used sample data. The screenshots show only the native menu windows at 2×. The menu bar titles were read from the status items. The check did not drive the pointer, display a confirmation dialog or exercise a live account. The private gallery and PNG files stay outside Git.

### Apple Silicon CI Retries

The [first job](https://github.com/taowang1993/tockteam/actions/runs/52920000641/job/163837579166) reported a broken pipe while listing the Can I Use archive. The archive matched its expected hash. All 500 local listings, 12 runs of the affected case and six tests across both related files passed.

The [second job](https://github.com/taowang1993/tockteam/actions/runs/52920000641/job/163860496505) passed that case but failed the parent pipe cancellation and descendant shutdown tests. Both passed 14 times locally. In a disposable copy, delaying pipe closure and the shutdown handler reproduced the respective errors. Normal timing restored both passes. The exact causes on GitHub remain unknown. The [third job](https://github.com/taowang1993/tockteam/actions/runs/52920000641/job/163870534805) passed on the same source. The test assertions, time limits and product code stayed unchanged across attempts.

### Local Checks

On the records commit, 74 Linear tests and 77 installation and release tests passed. TypeScript, package feasibility, version and both installation checks passed. The full Linear suite used the reviewed offline package directory in `TOCKTEAM_LINEAR_OUTPUT`. The focused regression command was run before and after applying the fixes.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-signout.test.ts tests/user-raycast-linear-commands.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/ueli/installed-evidence.mjs --release
```

## Original Review of `0b1d2cd5`

The following observations and candidate instructions describe the original review before the two fixes landed.

December 31, 2026 · Version 0.1.14 · [Source `0b1d2cd5`](https://github.com/taowang1993/tockteam/commit/0b1d2cd5f2559c6c0ef3d0b024cbca0ba4b6ff39)

**Hold the release.** The recorded source, build and installed Desktop checks passed for this revision. Additional offline checks found two problems with Linear sign-out and notifications. Release approval remains withheld under clause 130. The owner previously accepted the documentation and credits for review purposes. No tag was created and no release was published. The [verification record](checks.json) identifies the tested revisions, jobs, command results and screenshot hashes.

## Confirmed Findings

This review found **two confirmed defects** in the pushed revision. Both reproduced with a simulated provider. Neither test contacted Linear. The [previous report](../2026-12-31-launcher-linear-actions/report.md#confirmed-findings) covers three earlier fixes.

1. **High — Signing in after an uncertain sign-out could leave a new grant without cleanup.** The [client](../../../src/user-raycast-oauth-client.ts#L166) allowed another sign-in after the first revocation failed. The [command](../../../scripts/linear-connection.mjs#L45) exchanged the new code before [token storage](../../../src/user-raycast-oauth-client.ts#L196) rejected the outstanding error. The simulated provider recorded two grants and only one pair of cleanup requests. A shutdown warning appeared. Both grants received their own cleanup requests when the first sign-out succeeded. The proposed fix blocks authorization during and after an unconfirmed sign-out. Local checks passed with both the existing package and the proposed update. This defect was present at `0b1d2cd5`.
2. **Medium — Unread Notifications could hide a failed refresh or a partial update.** The [command](../../../scripts/linear-commands.mjs#L162) routed failures to ordinary notices, which the [Desktop menu](../../../src/user-raycast-manager.ts#L681) suppresses. A failed refresh left the old count in place. In a separate batch, two updates succeeded before the next one failed. The visible count changed from **Linear 9+** to **Linear 7+** without explaining the interruption. A user could assume the operation had finished or retry without checking which changes took effect. The proposed menu shows a warning, hides stale actions and lets the user refresh. Local checks passed. This defect was present at `0b1d2cd5`.

## Source and Installation Checks

- [CI #94](https://github.com/taowang1993/tockteam/actions/runs/52881995477) passed all six jobs for `0b1d2cd5`. The local Mac run passed TypeScript, the build and 8,022 tests. Of 53 skips, 42 passed in separate Mac runs and 8 passed on Linux.
- All 250 named [coverage tests](../2026-12-27-launcher-coverage/cases.json) passed, with 237 in the main suite and 13 in focused runs. I checked all 131 clauses and traced 510 [source references](../2026-12-27-launcher-coverage/ownership.json) across 798 files. Of these references, 416 stayed at their previous lines and 90 moved with unchanged text.
- I reviewed the four changed references. The [worker shutdown helper](../../../scripts/trusted-raycast-process.mjs#L236) retains the two-second default limit. [Linear shutdown](../../../src/user-raycast-manager.ts#L988) allows up to 3.5 seconds. The [cleanup report](../../../src/user-raycast-contract.ts#L76) tracks direct revocation separately from warnings. The [worker](../../../src/user-raycast-manager.ts#L347) and [OAuth host](../../../src/user-raycast-oauth-host.ts#L13) bind each session to the selected installation and command.
- The [installation run](https://github.com/taowang1993/tockteam/actions/runs/52870994505) at `5e4ddc50` supplied all 27 [records](../../../scripts/ueli/installed-evidence-catalog.json). The subsequent changes were limited to references, reports and installation records. Both validators passed on `0b1d2cd5` for 12 macOS, seven Windows and eight Linux checks. This preserves the earlier run's scope, including portable Windows installation and Linux deb and AppImage checks.
- All 1,085 files in the ten sampled SDK trees matched the recorded inventory. The Mac package passed strict ad hoc signature, 66 asset and notice checks. All 208 outputs and the application archive matched the [signed Search Issues build](../2026-12-31-launcher-linear-actions/report.md#signed-mac-check) at `f1877d48`.

## Intel Mac Retry

The [first Intel job](https://github.com/taowang1993/tockteam/actions/runs/52881995477/job/163712731877) stopped two tests during the isolated batch. [Archive extraction](../../../src/user-raycast-manager.ts#L340) exceeded its 15-second limit during a form restart. [Command cleanup](../../../src/user-raycast-command-owner.ts#L455) reported an unconfirmed shutdown. The job did not report which cleanup step failed.

On the local Mac, both tests passed ten consecutive runs and all 52 tests in their two files passed together. In disposable test processes, I reproduced the messages by forcing an extraction timeout and delaying one process check. Both passed again with normal timing. These experiments show how a slow runner can produce the errors. They cannot establish the exact cause of the hosted cleanup failure. Only the failed job was retried. The source, test assertions and production time limits stayed unchanged.

## Mac Desktop

I ran the staged Desktop check and one installation test on the extended display. Five fresh installations ran one at a time, including the four follow-up command checks. All 7 installed sessions passed their interaction checks. None of the 43 staged or 27 installed focus checks found a focused test window. First use left the legacy preferences unchanged. After restart, the disabled Kaomoji entry displayed **Set Up Kaomoji Search** with the same accessible name.

All 15 commands matched the [per-command results](../2026-12-30-launcher-final-review/report.md#what-the-commands-did) and [recorded package digests](../2026-12-27-launcher-coverage/observations.json). I checked 142 files from nine approved packages before running their 12 commands with sample data and blocked external connections. The guarded commands and simulated color menu returned all 12 expected refusals. These refusals verify the restrictions. They do not establish successful external actions. In the bundled checks, **Can I Use** displayed 14 browser rows, **Google Translate** retained the French language set after restart and **Kaomoji Search** returned the requested result while copy was blocked.

I visually reviewed all 23 dark screenshots. Against the [previous review](../2026-12-30-launcher-final-review/checks.json), 15 matched byte for byte. The largest difference in the remaining 8 was 1 level out of 255 per channel. No interaction errors occurred. The [shutdown check](../../../scripts/launcher-installed-smoke.mjs#L74) recorded 7 incomplete resource messages during teardown. All owned processes exited and temporary installs, build directories and profiles were removed. Private logs and images remain outside Git.

## Mac Icon Evidence

I verified all 725 [historical file references](../2026-12-27-launcher-coverage/archive.json), including 428 Git references and 297 private files. The earlier [Mac icon checks](../2026-12-27-launcher-remediation/report.md#what-appeared-on-the-ipad) cover an open menu and a focused confirmation. The menu bridge, file icon helper and confirmation preload in this build match all three [recorded hashes](../2026-12-27-launcher-remediation/icons.json). The relevant menu and confirmation source files are unchanged. I did not take control of the foreground to repeat those checks.

## Additional Linear Checks

I exercised the first-party actions with fake data in a separate, freshly signed Desktop copy. **Create Issue** and **Create Project** kept their drafts after cancellation. Each submitted one simulated change after confirmation. **Create Issue for Myself** and **Quick Add Comment to Issue** each rejected an empty required field and completed one simulated change after valid input. The form and command details in the record come from the control logs.

The fifth interaction stopped while waiting for a menu action. The synthetic test sent a click without the normal menu tracking events. A second attempt stopped during its packaged runtime check. Neither run established native menu behavior. All temporary app copies and processes were removed. The independent menu checks used the actual first-party command files and Desktop menu controller with a simulated native menu and provider. The worker could accept its local callback. Outgoing connections were blocked.

## Candidate Verification

The proposed fixes are in a separate seven-file patch against `0b1d2cd5`. The patch applies cleanly. Its SHA-256 is `7975b22760daee5f3f01363ebc22da8079bbbe7d92f29b003af1712dcfcd630e`. It has not been applied to the branch or sent to GitHub. All candidate results below come from disposable copies.

- TypeScript and the local build passed. The full suite passed 8,024 tests with the same 53 skips and no failures. The two added tests cover failed and successful sign-out. Separate runs passed 74 Linear tests and 496 related tests across 55 files. Those runs overlap with the full suite.
- All 15 simulated menu interactions passed. The checks covered interrupted batches, lost replies, stale clicks, failed reads, mismatched permissions, quit and sign-out. Refreshing after a lost reply did not repeat a change. When cleanup failed, the proposed client blocked a second grant on both package versions. The old package still offered **Sign In to Linear**. The new one showed **Linear Warning** and asked the user to check Linear before restarting the command.
- Of 302 files in the proposed Linear package, the manifest and the five first-party command files changed. The nine read-only views were byte-identical. The package checks accepted 28 matching registrations and refused 56 mismatches and two damaged copies. Earlier installations could reopen. A replacement still required its own approval. Restoring the old copy kept it disabled until explicitly enabled.
- Clean builds reproduced all 208 outputs for each version. Nine files changed between versions. The main script and its source map contain the revised package identifiers. The shared API and three extension workers have the same sign-in changes. The three build records changed only their worker and metadata checksums. Both versions passed the integrity checks for all three bundles with unchanged extension archives.

A separate Mac build of the patch passed strict ad hoc signature verification. All 150 Desktop files selected by the packaging rules matched the build, including the eight changed files that ship. The ninth change was a source map excluded by the packaging rules. All 66 assets, the notices, license and three bundled archives passed inspection. I removed this copy without installing or opening it.

The updated client needs a new Desktop build. The menu warnings require a newly prepared and approved Linear package as well. GitHub CI, the 27 installation records and the previous live Linear results apply to the original build. The proposed version still needs its own CI, installation runs and native menu verification before release review.

## Verification Limits

The [Linear package instructions](../../../.agents/references/tocklauncher.md#linear-views-and-actions) and [third-party credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) still apply. The five [live Linear actions](../2026-12-31-launcher-linear-actions/report.md#live-linear-actions) used the Mac command manager and a simulated window. The subsequent [single reminder check](../2026-12-31-launcher-linear-actions/report.md#mark-as-read) verified **Mark as Read**. All six grants denied a repeat read after sign-out. This review made no new Linear requests.

Live Linear interaction in the installed Desktop window for those five actions, live bulk notification changes and general Store compatibility remain unverified. **Create Project** and **Unread Notifications** require broad write access. The earlier [keyboard and accessibility decisions](../2026-12-27-launcher-controls/report.md) still apply. H08 was skipped and the H16 visual check was waived. The three optional tests left unrun require live Google translation, audible speech or credentialed model calls. Ad hoc signing covers local verification only.

The first staging wrapper expected exactly 42 checkpoints. The event log contained 43. I checked all 43 against the three owned processes and confirmed clean shutdown. An initial offline test also blocked process inspection. The rerun restricted only the extension workers, kept external connections blocked and confirmed process exit. Neither adjustment changed the application.

## Repeatable Checks

Run these from the repository root with the project's prepared Node runtime. The full suite also needs the prepared test cache. The following commands leave the Linear account and release state unchanged. To check the proposed changes, use a disposable copy of the same source with the patch applied.

```sh
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-signout.test.ts
node --test --test-concurrency=1 --test-reporter=tap tests/user-raycast-linear-commands.test.ts
node scripts/check-release-version.mjs --tag v0.1.14
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The [earlier verification instructions](../2026-12-31-launcher-linear-actions/report.md#repeating-the-automated-checks) cover the focused checks. The release task `tockteam-qwzg.7` and its parent `tockteam-qwzg` remain open.
