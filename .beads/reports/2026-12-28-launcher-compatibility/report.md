# Tinycast Compatibility Review

December 28, 2026 · Mac app and source `59536210` · Test corrections `5346fae3` and `e4970034`

**The measured Mac compatibility review is complete. Release remains on hold.** All 41 direct subtasks and their descendants are closed. The 15 selected command outcomes match and both previously unresolved icons have live proof. The 27 installation records need a fresh hosted run. Approval for a release is separate.

The target is the [October 1 scope](../../plans/2026-09-29-user-installable-raycast-compatibility.md#expanded-owner-approved-target--2026-10-01) at Tinycast `6fc6aa1b`. It covers documented Mac behaviors for approved commands. Booting a command, drawing a view, accepting an action and completing an external effect are separate observations. There is no claim for the entire Store, every platform or every sign-in provider. The [shortcut review](../2026-12-27-launcher-controls/report.md) closed the shortcut and launcher control records separately.

## Confirmed Findings

**Three confirmed findings.** Two affected the tests and one affected the evidence. All three are resolved. The application code and installation limits are unchanged.

1. **Medium · Eight tests could not start helpers from the Mac application path.** The [relay](../../../tests/fixtures/user-raycast-command-relay.ts) and [runtime fixture](../../../tests/user-raycast-helper-runtime.test.ts) put the Node path in the interpreter line. A space in `TockTeam Desktop.app` split it. The same runtime passed at 51 and 225 characters without a space and failed with `ENOENT` at 51 characters with a space. [The replacement](../../../tests/fixtures/user-raycast-node-script.ts) quotes the absolute path and replaces the shell with Node. The [regression](../../../tests/user-raycast-node-script.test.ts) failed first and passed after the fix. It checks the interpreter, process ID and exact arguments with a restricted search path. The [signed runtime](worker.json) then passed all 551 original cases. Resolved in `5346fae3`.
2. **Medium · Desktop could receive the next query before the previous search finished.** The [smoke script](../../../scripts/launcher-electron-smoke.mjs#L261) twice timed out after a click on the enabled TockCoder control. The first redraw followed that click on both occasions. A diagnostic wait let the same sequence finish. Commit `e4970034` waits for a newer completed search before the next query. The [offline replay](routes.mjs) reproduces the failure, checks one click per route and requires a timeout when no result arrives. All 45 related tests passed. The [repeat in Desktop](route.json) passed without the separate diagnostic adapter and retained the reload and session checks.
3. **Low · A search test had been linked to extension recovery.** The [scene index](../2026-12-18-raycast-overnight/ledger.json) built from `3446cf5f` associated `current-installed-search-fallbacks` with clause 115. Its observed input checks cover 89 and 90. The [earlier receipt](../launcher-current-clause-reconciliation/current-clause-reconciliation.json) names those two clauses. Crediting it for 115 would hide an untested restart. This review excludes the extra link and uses the [direct recovery observation](recovery.json) instead. The frozen records are unchanged.

## Test and Build Results

The runs below overlap. [The original run](current.json) and [the run after fixing the test helpers](rerun.json) produced the same 208 files. The four changed paths were all under `tests/`. The second suite retained every earlier result by name and added one passing regression. The [final run](final.json) changed only the smoke script relative to the second run. It matched the 208 outputs, test names and outcomes of that run.

| Check | Observed Result |
| --- | --- |
| Local Mac suite | 7,935 passed in 1,088 files, then 7,936 passed in 1,089 files. The final repeat also passed 7,936. Each full run had 48 skips and zero failures. |
| Separate runs of skipped tests | 37 passed. Eight have [earlier hosted Linux results](../2026-12-27-launcher-coverage/report.md#source-checks-for-clause-128). The model cancellation, live translation and speech checks require optional services and were not run. |
| Source coverage | 250 distinct names from 135 files matched. The main run supplied 237, with 13 from separate checks. |
| Focused checks | 118 boundary checks and two [capacity checks](capacity.mjs) passed. The interpreter correction passed 42 focused tests and TypeScript. |
| Packaging | The Mac layout had ten changed files against the December 27 comparison. The alternate layout differed from this Mac build in 21 files. Both inventories cover 208 files. |
| Mac runtime | 60 suites and eight fixture files used the package’s Node 24.20.0 and verified copies of its API and worker. All 574 pairs matched. Four native helpers passed signature checks on both slices. Execution was on Apple silicon. |

An earlier preliminary run timed out waiting five seconds for the historical runner’s control journal. Three control-only reruns each recorded all three events. The unchanged preliminary suite then passed three times with 95 passes and one skip. The control-only command reports an inconclusive historical comparison. The preliminary failure remains in the record.

### What Ran in Desktop

The [Mac evidence](mac.json) separates an isolated Desktop launch from signed disposable installations. Three guarded Desktop processes closed cleanly. The 42 checks found zero focus changes and zero Finder requests. Six clipboard writes stayed in the test’s memory. Five installed sessions across four disposable installations checked 150 files and all 696 Google Translate entries. All test installations were removed and all tracked processes exited. The repeated console message about an incomplete response occurred during shutdown.

The ad hoc signed Mac build reproduced the [15 command results](../2026-12-27-launcher-release/report.md#command-results) for three bundled and 12 reviewed commands. Seven displayed views, two provided menu data and three ran without a view. Three stopped at credential lookup. The 12 guarded refusals include the denied copy for Search Recent Projects. Google Translate used fixed input. The [phase ledger](../2026-12-27-launcher-coverage/observations.json) keeps these results separate from live accounts and external services.

I reviewed all 15 command screenshots against the earlier captures. The displayed text matched throughout. Eight files were identical. In the other seven, 179 of the 86,093,280 total pixels differed by at most one channel level. I saw no layout change. The startup image also matched. The private images stay outside Git.

**Extension recovery, clause 115.** I seeded two versions, a separate installation and a legacy entry in a disposable profile. Through the [Desktop check](recovery.json), I compared app state with files after update, enable, disable, recovery, cold restart and removal. The earlier digest stayed disabled after restart. Only the selected entry disappeared on removal. Both neighboring entries stayed unchanged and the inactive commands never ran. In separate [capacity checks](capacity.mjs), 127 package files at 16 MiB less 4 KiB left room for selection metadata. One more byte or file was rejected without changing the staged, current or previous version or the private data.

**Explicit activation.** A separate run invoked only the [first-party Form](offline.cjs). It verified all 17 frozen shortcut pairs, seven unavailable service calls, a refused foreground lookup and two rejected requests for an unregistered provider. The view displayed the controlled values and error while withholding the private path. The same session moved from launch to ready to update and returned to search. It used no network or accounts. The final three Desktop processes passed 40 checkpoints, made zero native attempts and closed with no remaining test processes.

### How the Requirements Were Checked

[The ledger](../2026-12-27-launcher-coverage/coverage.json) contains 131 entries in 37 groups. The [source inventory](../2026-12-27-launcher-coverage/ownership.json) covers 798 paths. Eleven changed since `dcbe23f5`. Of 510 citations, 509 stayed on the same line and one moved without changing content in [the native menu](../../../src/user-raycast-menu-native.mm#L371).

All 725 [historical file references](../2026-12-27-launcher-coverage/archive.json) matched 678 distinct digests. Of these references, 428 point into Git history and 297 point to private evidence. The 104 original scene receipts include 60 in Git and 44 held privately. The larger archive contains 117 directly linked records marked installed, Desktop or native. These records contribute 312 links, including partial results. Excluding the incorrect search link leaves direct historical observations for 126 entries. The other five are 84, 105, 106, 108 and 115. A link by itself cannot prove all the behaviors named in a row.

### Scope of the Decision

I checked the implementation, named tests and the observation for each group separately. The table gives clause numbers in the [frozen ledger](../2026-12-27-launcher-coverage/coverage.json). Historical results remain tied to their own builds. They count for the behavior observed there. The current tests cover the changed code. Neither the signed worker tests nor the uninstalled Desktop checks by themselves establish a successful installation.

| Clauses | What the Checks Establish |
| --- | --- |
| 0–21 | List, Grid, filtering, selection, dropdowns, accessories, Detail and metadata had Desktop observations. The installed Detail check exercised loading, Markdown, tables, tag callbacks and Back. The [artwork checks](../2026-12-27-launcher-coverage/report.md#image-sources-masks-and-appearance) include both themes and fallbacks. |
| 22–40 | Forms covered text, choices, dates, file selection, validation and persistence. The [native picker checks](../2026-11-20-raycast-file-picker-reconciliation.md) cover the operating system separately from controlled field updates. Eight saved Forms were distinguished across two installations and four commands. |
| 41–58 | The [Action review](../2026-12-24-launcher-actions/report.md) separates acknowledgements and viewer deliveries. Current and legacy chooser deliveries reached the same test file. The paged catalog and Retry used a controlled list. The 17 common shortcut pairs are distinct from the six mutable bundled defaults. Installed menus showed five of those defaults. Source tests cover all six. Returning from Detail kept Form selections. |
| 59–77 | [Storage and feedback](../2026-12-27-launcher-coverage/report.md#storage-cache-preferences-feedback-and-environment) include cold storage, Cache, preference isolation, feedback, confirmation callbacks and command identity. Cancellation and native dialog layout have separate evidence. |
| 78–87 | [Paste](../2026-12-26-launcher-verification/clipboard-paste-live.json) made one insertion. [Finder](../2026-12-19-raycast-finder-sdk/session.json) matched both selections. The [hosted Copy check](../2026-12-27-launcher-review/report.md#native-copy-refusal) covers OS refusal. Tests of default file opening, foreground ownership, browser routing and recoverable Trash used different receivers. |
| 88–104 | Required arguments blocked execution, drafts survived selection changes, and one-time inputs stayed separate from recurring commands. [Command activation and controls](../2026-12-27-launcher-controls/report.md) retained command ownership. Earlier installed tests exercised opt-in, failure, retry, preemption, restart and cancellation. |
| 105–108 | The [independent callback results](../2026-12-27-launcher-remediation/report.md#live-linear-cleanup-result) and the installed refusal and uninstall cases cover different parts of the sign-in contract. The new Desktop Form also refused an unregistered provider. |
| 109–112 | The two partial entries, 110 and 111, have [later live observations](../2026-12-27-launcher-remediation/icons.json). The menu reported open then closed. The focused 520 × 420 confirmation matched all 873,600 device pixels. The same three measured components are in this build. Earlier installed checks covered image sources, tint, masks and both themes. |
| 113–119 | The preparation, build and installation approvals bind to distinct steps. Signed helper checks, the size limits and the current recovery sequence supplement the earlier approvals. No lifecycle scripts or unapproved binaries were run for this review. |
| 120–125 | The installed loopback checks and the package runtime tests cover real Node I/O, cancellation and child retirement. The unsupported services failed explicitly. Tool and AI entry points and the Raycast sign-in proxy remain excluded. |
| 126–130 | The 15 command outcomes and current local build, staging, Desktop and install runs support 126–129 within the measured scope. Clause 130 has a documentation decision only. The release decision and refreshed platform records stay with the release task. |

**Foreground ownership, clause 84.** The [packaged worker and native helper](../2026-12-24-launcher-actions/checks.json) used a separate dispatcher. The original view kept viewer A. The menu and a new view saw B. Canceled and obsolete reads were rejected, two helpers retired and the menu later followed A. The worker and four relevant application sources matched. The current guarded Desktop run tested refusal. I did not repeat the entire switch between viewers with a focused launcher or control the user's desktop.

**Provider ownership, clauses 105–108.** The [earlier approved sample](../2026-12-27-launcher-remediation/linear-revocation.json) used the same packaged worker and API. The read succeeded. Local credentials cleared and Linear confirmed refresh-token revocation. Direct access-token revocation returned HTTP 401 and the strict runner exited 1. A repeat of the previously successful read returned an authentication error with no data before expiry. This establishes loss of access for that grant. It leaves the cause of the 401 unconfirmed. Simulated cancellation, callback checks and the installed uninstall check cover different failure paths. I did not sign in again, read an account or change a callback handler.

### Menu Refresh and Cancellation

The [refresh exercise](refresh.mjs) uses the real scheduler and a temporary six-command profile with a simulated executor. Loading the profile never imports an extension or opens a native menu. I checked [the recorded start times](refresh.json) against the original scheduler inputs. The fixtures in the report use the same scenarios with local imports. The timed runs used isolated imports and a supervisor that verified process exit and cleanup.

Both the accelerated run and the eight-hour, one-minute run started 107 commands. The seven-minute task ran 64 times, the 13-minute menu ran 35 times, and the temporary opt-in ran six times. The manual-only command never ran. Three planned failures exercised increasing retry delays. The menu and the command without a view each ran once at the eight-hour mark, 584 and 737 milliseconds after it respectively. No calls overlapped. Reopening the saved state armed one timer. Canceling the remaining subscriptions cleared it.

There were 114 timer callbacks on the real clock and 107 in the accelerated run. A callback can check whether work is due and return without starting anything. The original log records each command start and only the total number of timer callbacks. It cannot attribute the seven extra callbacks to a particular cause.

In a separate 31½-minute test, I deliberately moved seven callbacks forward by 550 ms and one back by 2.1 seconds. The real clock delivered the early callbacks 548–550 ms ahead and the late one 2,068 ms behind. Fourteen timer callbacks occurred during the 30-second pause. No command started during that pause. The timed run and its simulation each recorded 70 callbacks and 49 starts. The two long-interval commands ran once each. All four scheduler runs stopped with no active calls, live timers or leftover test profiles.

## What Remains Open

The [installation check](gate.json) rejected all 27 records from `c206941f`. They cover 12 macOS, seven Windows and eight Linux checks. The menu, confirmation and OAuth source, smoke and reference changed afterward. A local package check cannot refresh these hosted results. Neither a new hosted run nor a push was authorized here.

The documentation decision covers the [feature limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands). The [keyboard decisions](../2026-12-27-launcher-controls/report.md) stand. H08 was skipped and H16 has a visual waiver. The sample grant does not establish general Linear sign-in or admission of the full upstream package. A broader compatibility claim and release are still withheld. No personal permissions were changed, and nothing was tagged, pushed or released.

## Reproduction

Run the offline receipt checks from the repository root with the cited Git history present. The default checks inspect Git and public receipts. The original logs, screenshots and private paths stay local. For a private replay, `--work` points at the original evidence directory named `work`, `--logs` supplies the named case logs, `--worker-log` supplies the packaged run, `--rerun-log` supplies the root log after the interpreter fix and `--final-log` supplies the one after the route fix. Both repeats require the original log. All 16 negative checks rejected the altered evidence, including retained processes, a missing restart safeguard and an unexpected adapter.

```sh
review=.beads/reports/2026-12-28-launcher-compatibility
python3 -IB "$review/verify.py"
python3 -IB "$review/test_review.py"
node --test --test-reporter=tap "$review/capacity.mjs"
node "$review/refresh.mjs"
node "$review/refresh.mjs" timing
node --test --test-reporter=tap "$review/routes.mjs"
```

Append `elapsed` to either refresh command to use real time. The first takes eight hours and one minute. The `timing` scenario takes 31 minutes and 30 seconds. Both use disposable local fixtures.

The launcher verification used the pinned Node runtime and isolated source copies. The relevant commands were

```sh
node --test --test-reporter=tap tests/user-raycast-node-script.test.ts
node --test --test-concurrency=2 --test-reporter=tap \
  tests/user-raycast-action-submenu.test.ts \
  tests/user-raycast-helper-runtime.test.ts \
  tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-toast-dismiss-runtime.test.ts \
  tests/user-raycast-window-custody.test.ts \
  tests/user-raycast-node-script.test.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false --pretty false
node --check scripts/launcher-electron-smoke.mjs
node --test --test-reporter=tap tests/launcher-integration.test.ts tests/launcher-renderer-build.test.ts tests/trusted-raycast-focus-proof-client.test.ts
node scripts/prepare-core-tests.mjs
node scripts/build.mjs
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```

The last two commands only check records. Both are expected to exit 1 while the installations are stale. Desktop runs used the guarded display driver, disposable profiles and app-scoped observations. The offline checks do not launch a browser or the app.
