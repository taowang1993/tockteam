# TockLauncher on the Mac · January 2, 2027

**The signed Mac verification passed at [5e62243f](https://github.com/taowang1993/tockteam/commit/5e62243fff34e681172159d24f59317a4b59c8b8).** All 15 installed command checks matched their expected outcomes. This includes commands that had to refuse a request. The ad hoc signature is for internal testing. Nothing was published.

## What Ran

- [CI](https://github.com/taowang1993/tockteam/actions/runs/53151919566) passed all six jobs. The first [Intel Mac job](https://github.com/taowang1993/tockteam/actions/runs/53151919566/job/164592838343) timed out unpacking an extension with `/usr/bin/tar` during the [saved form test](../../../tests/user-raycast-form-persistence.test.ts#L240). All 29 tests in that file passed locally, and the affected case passed 11 more times. [The retry](https://github.com/taowang1993/tockteam/actions/runs/53151919566/job/164614699218) passed on the same source with the original 15-second limit. The reason for the slow extraction is unknown.
- The clean local Mac run had **8,040 passes, 53 skips and zero failures**. I matched 41 skipped cases to separate passing local tests and eight to the [Linux job](https://github.com/taowang1993/tockteam/actions/runs/53151919566/job/164592838375). Four remained outside this run. They cover live Google translation, speech playback, a search-index test with real model calls and a TockTutor browser test. The [complete list of 250 compatibility cases](../2026-12-27-launcher-coverage/cases.json) passed, with 237 in the main run and 13 in four separate suites.
- All [27 installation records](../../../scripts/ueli/installed-evidence-catalog.json) passed validation. The [hosted run](https://github.com/taowang1993/tockteam/actions/runs/53140654310) tested `01175bd5` on macOS (12), Windows (7) and Linux (8). The two commits since then changed one test, documentation and installation evidence. The application code stayed the same. The Windows check verified the confirmation requirement with Control Panel unavailable.

## What Appeared on the Mac

Both Mac builds matched on all 208 outputs. The installed archive matched all 150 expected distribution files. The strict signature check passed, and the app verified all 66 assets and its notices. Three staged launches and seven launches across five disposable installs ran on the extended display. The app never took focus during the recorded checks. The temporary apps, profiles, build folders and child processes were removed.

- **Kaomoji Search** showed **Set Up Kaomoji Search** after disabling the command and restarting. The label matched its accessible name. The separate list and grid check used simulated clipboard operations.
- **Google Translate** retained its French language set after restart. Its separate preview started and stopped with network access blocked for the child. Applying that restriction to the whole test first blocked the Mac process check, so I verified cleanup and repeated the preview with the restriction on the extension alone.
- **Can I Use** displayed 14 browser rows and kept its preferences.
- All 12 requests that a reviewed command had to refuse were blocked as expected. The [results](checks.json) distinguish the three bundled commands from the reviewed samples.
- I reviewed **23 screenshots** at 3,024 × 1,898 in dark mode. Compared with `0b1d2cd5`, ten files were identical and ten more differed by at most one level per RGB channel. The three visible changes were **Google Chrome**, **Kill Process** and **Visual Studio Code**. The search field now has focus when these views open. Previously, **Back to Search** had focus. The images stay in the local gallery. The record includes hashes for all 23.
- All 10 installed Linear registration checks and 77 offline Linear tests passed. The [two-reminder check](../2026-12-31-launcher-release-verification/linear-reminder-result.json) belongs to its earlier signed build. No new Linear sign-in or account change took place.

My local verification script first flagged the staged run because it expected at least 42 focus samples. That count varies with the polling interval. This run recorded 41. I checked the event order for each launch and verified a fresh focus check before each of the eight page connections. The installed runs had 27 focus checks and no interaction errors. Seven incomplete resource messages appeared only while windows closed.

## Keyboard Checks

Two background browser runs exercised the launcher with simulated replies. **931 rounds and 3,724 searches** covered delayed results, errors, Return, Command–K, Command–1, Escape and arrow navigation in dark and light mode. No shortcut ran a stale result. Each open Actions menu retained focus, and closing it applied exactly one deferred refresh. These tests measure behavior under controlled delays. They do not measure live provider speed or physical keyboard input.

## Review Status

**New confirmed product findings · 0.** The two earlier [Actions design proposals](../2027-01-01-launcher-ui-verification/report.md#confirmed-findings) remain open. They concern a consistent search field for actions and where to put repeated row buttons. The [measured compatibility limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) still apply.

The evidence covers source, build and native checks in clauses 128 and 129 of the [coverage review](../2026-12-27-launcher-coverage/coverage.json). Release approval under clause 130 remains withheld. The final review (`tockteam-qwzg.7`) and its parent (`tockteam-qwzg`) stay open.
