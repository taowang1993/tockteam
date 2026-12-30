# TockLauncher Compatibility Review

December 30, 2026 · Mac arm64 · Version 0.1.14 · Source [ee361306](https://github.com/taowang1993/tockteam/commit/ee361306d6fb67a7ff63b448108c0460c717a406)

**Release remains on hold.** 12 of 15 pinned command outcomes were fully reproduced. Google Translate and Kaomoji Search both opened. Two additional actions still need a repeat. The color-menu test stopped before launch. All 27 installation records are current. The [check results](checks.json) distinguish the fresh installation from earlier live results. The review used no live accounts and changed no permissions.

## Confirmed Findings

**Zero new confirmed product defects.** The disabled **Kaomoji Search** result showed **Set Up Kaomoji Search** after restart, and the accessible name matched. The [earlier footer and sign-out fixes](../2026-12-30-launcher-sign-out/report.md#confirmed-findings) remain in effect.

## Evidence for This Build

- **GitHub.** [CI](https://github.com/taowang1993/tockteam/actions/runs/52731110112) passed all six jobs at `3c9cc89c`. [Installation](https://github.com/taowang1993/tockteam/actions/runs/52729059582) passed 12 macOS, seven Windows and eight Linux checks at `3a73fcd9`. Only two test files changed between them. The two commits after CI updated the [records](../../../scripts/ueli/installed-evidence-catalog.json) and documentation. Both local validators accepted the pushed records. These results supersede the [December 28 stale records](../2026-12-28-launcher-compatibility/report.md#what-remains-open).
- **Platform coverage.** Windows used the portable archive. Control Panel was unavailable, so the test verified that elevation required confirmation and stopped before elevation. The Linux test deliberately failed validation and restored the Debian package from [run 52704432308](https://github.com/taowang1993/tockteam/actions/runs/52704432308). Installation results do not establish extension support outside macOS.
- **Source.** The [frozen ledger](../2026-12-27-launcher-coverage/coverage.json) has 131 clauses. All 250 named tests passed. The Mac suite at `3c9cc89c` supplied 237 of them with 7,962 passes, 52 skips and zero failures overall. Four isolated runtime suites at `ee361306` supplied the other 13. Across overlapping focused runs, 332 tests passed, including 10 registration checks using the installed code. TypeScript, package feasibility and version validation passed.
- **Package.** Two independent Mac builds at `ee361306` matched on all 208 outputs. Against `582ee99b`, only the launcher script and its source map changed. Both match the test build at `3c9cc89c`. The local ad hoc signature passed strict verification. The app verified 66 assets and its notices, then ran the bundled Node 24.20.0. This was an internal build.
- **Desktop.** The staged check started three processes, recorded 43 focus checks and made no Finder requests. Six copy operations stayed in the test’s memory. The first review script expected 42 checks and stopped after the app passed. I verified each event against the log, including the extra checkpoint. All 43 reported zero focused windows.
- **Installation.** 4 installed sessions produced 21 checks with zero focused windows. There were no page or console errors during interaction. 4 incomplete network responses appeared only during shutdown, as permitted by the [installed check](../../../scripts/launcher-installed-smoke.mjs#L59). All observed processes exited. The disposable installations, profiles and build directories were removed. Private screenshots and logs remain outside Git. The original signed test session expired while the Mac remained locked. Its supervisor exited with code 1 after cleanup.

## What the Commands Did

C02 and C03 have partial results on this build. C15 could not start. The other 12 outcomes match the [earlier installed runs](../2026-12-28-launcher-compatibility/report.md#what-ran-in-desktop). The [command list](../2026-12-27-launcher-coverage/observations.json) separates startup, display, action and effect. Each result below uses the listed command and archive digest. The 12 commands selected for separate installation come from nine approved packages. All 142 files and their modes matched before execution. The test limited these workers to sample data and blocked external connections. Production extensions run with the user’s local account privileges.

| Case | Command | What Opened | Action and Result |
| --- | --- | --- | --- |
| C01 | Can I Use | Node.textContent with 14 browser rows | **Open in Browser** was blocked. Preferences persisted. |
| C02 | Google Translate | Bundled view, including after restart | Opened twice and again after restart. The [French language set check](../2026-12-27-launcher-release/report.md#command-results) has earlier evidence only. |
| C03 | Kaomoji Search | Search results, then setup | Disabling restored setup on restart. The [Copy refusal](../2026-12-27-launcher-release/report.md#command-results) has earlier evidence only. |
| C04 | Search Tabs | Fixture Tab | **Create Quicklink** reported the unsupported Raycast service. |
| C05 | Translate | Sample translation 你好 | **Copy Translation** was refused. |
| C06 | Kill Process | FixtureProcess | **Reload** refreshed the list. No real process was targeted. |
| C07 | Search Recent Projects | Fixture Project | **Copy Name** was refused. Live app discovery was disabled. |
| C08 | Services Menu Bar | Menu data for a sample service | **Start** sent one sample request. The status message was blocked. |
| C09 | Pick Color | Started without a view | Closing the window was refused. |
| C10 | Create New Window | Started without a view | Closing the window was refused. No Chrome window was verified. |
| C11 | Instant Translate Copy | Started without a view | Reading the selection was refused. |
| C12 | Search Notion | Stopped before the view opened | No Notion credentials were available to this command. |
| C13 | Open Channel | Stopped before the view opened | No Slack credentials were available to this command. |
| C14 | Menu Bar Player | Stopped before supplying a menu | No Spotify credentials were available to this command. |
| C15 | Menu Bar Color Picker | No current run | Repeat the [saved color Copy check](../2026-12-27-launcher-release/report.md#command-results) in an unlocked session. |

The Mac locked during the first C15 attempt. The package had passed signature verification. Its Node version probe returned no status before Electron started. The monitor stopped the run, and all four tracked processes exited. The test copy was removed. No current C15 result is claimed. The separate [live icon checks](../2026-12-27-launcher-remediation/icons.json) verified the native menu and confirmation. Their three measured components matched this build byte for byte.

I inspected 20 dark screenshots at 3024 × 1898 pixels, using a 1512 × 949 viewport at 2× with no active skin. Of 8 matching views from the [earlier installed run](../2026-12-28-launcher-compatibility/report.md#what-ran-in-desktop), 7 were byte-identical. All displayed text matched. The largest change was one level on a 0–255 color channel. The [existing lookup warning](../2026-12-22-launcher-mac/report.md) below **Fixture Project** also appeared in this isolated profile. Both project images matched the earlier captures exactly.

## Review of the Changes

Of 510 [source references](../2026-12-27-launcher-coverage/ownership.json), 436 stayed at the same line and 70 moved with identical text. I reviewed the four changed references separately.

- **Security and ownership.** The [launcher](../../../src/user-raycast-manager.ts#L345) checks the selected command, installation and [public registration](../../../src/user-raycast-oauth-host.ts#L13) before passing the read-only client identifier to the worker. The [diagnostic validator](../../../src/user-raycast-contract.ts#L211) checks the reported token pair against the counts and reasons. An interrupted shutdown cannot support a claim of confirmed revocation.
- **Simplicity.** The [footer](../../../src/launcher.ts#L1263) uses the catalog entry for both the label and the action. The [shutdown path](../../../src/user-raycast-manager.ts#L978) uses the existing child and session cleanup functions. The installed checks used these same components.
- **Performance.** The [stop helper](../../../scripts/trusted-raycast-process.mjs#L236) keeps the ordinary two-second ceiling. Linear has 3.5 seconds for two 1.5-second requests and shutdown. The two simulated [menu refresh runs](../2026-12-28-launcher-compatibility/refresh.mjs) started 107 and 49 commands, with one active call at most and no remaining timers. The earlier elapsed-time runs retain their own dates.

## Remaining Limits and Decisions

**Linear.** The previous [signed Desktop search](../2026-12-28-launcher-linear/verification.md#signed-mac-check-after-sign-out) and [eight other live views](../2026-12-28-launcher-linear/verification.md#eight-live-read-only-views) used the same read-only package. The latter used a real worker with a simulated window. All nine previously successful reads were denied after sign-out. Each refresh token revocation returned HTTP 200. The separate access token requests returned HTTP 401, so the warning remains accurate. The cause of that response is unresolved.

**Scope.** The four commands that change Linear data and **Unread Notifications** remain outside this package. The latter can mark items as read. General sign-in and compatibility across the entire Store remain unverified. The [keyboard decisions](../2026-12-27-launcher-controls/report.md) still apply. H08 was skipped and H16’s visual check was waived. Earlier native results apply only to their recorded actions and builds.

**Next check.** On an unlocked Mac with an extended display, use a fresh signed copy to repeat C02, C03 and C15 with test data. None requires a live account.

**Decision.** The owner accepted the [limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) for documentation. Release approval under clause 130 is still withheld. The release task `tockteam-qwzg.7` and parent `tockteam-qwzg` remain open. No tag or release was created.

## Repeating the Offline Checks

The [earlier review](../2026-12-28-launcher-compatibility/report.md#reproduction) describes the historical evidence verifier. The [sign-out review](../2026-12-30-launcher-sign-out/report.md#repeating-the-checks) lists the renderer, package and registration commands. From the repository root, these checks neither launch Desktop nor connect to Linear.

```sh
review=.beads/reports/2026-12-28-launcher-compatibility
python3 -IB "$review/verify.py"
python3 -IB "$review/test_review.py"
node --test --test-reporter=tap "$review/capacity.mjs" "$review/routes.mjs"
node "$review/refresh.mjs"
node "$review/refresh.mjs" timing
node --test --test-concurrency=1 tests/launcher-renderer-build.test.ts tests/launcher-renderer-invocation.test.ts
node scripts/ueli/installed-evidence.mjs
node scripts/ueli/installed-evidence.mjs --release
```
