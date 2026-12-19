# TockLauncher Morning Review

December 20, 2026 · Mac · `tockteam-qwzg`

**13 work items remain.** Nine concern individual features, three cover compatibility and release, and one is blocked. Eight parent items group this work and are excluded from the count. The [24 installed Mac scenarios](../2026-12-19-raycast-installed-retry/report.md) all passed before the overnight change. The [87 screenshots](../2026-12-19-raycast-installed-retry/review.html) document those runs.

**Start with Mac Selected Text and Paste on a fresh signed build.** Use two temporary documents and wait for the operator’s signal. **Run Check** replaces the clipboard with sample text. Confirm the selected text stayed intact and the second document received the sample exactly once. Keep the physical keyboard and VoiceOver checks together for the next session. The three Finder reveals already have individual confirmation.

## Confirmed Findings

One new product defect was confirmed and fixed.

1. **P2 · Late Paste After the Focus Deadline. Fixed in `6cf24d18`.** The [Paste policy](../../../src/user-raycast-paste.ts#L77) could write to the clipboard and send Paste if the original target first regained focus after the one-second limit. A new [regression test](../../../tests/user-raycast-paste-policy.test.ts#L119) failed on the old code. The fix checks the deadline even when focus returns. The simulated target received one paste at 999 ms and none at 1,000 or 1,001 ms. [The real-time comparison](../2026-12-20-raycast-paste-timing/report.md) reproduced the original failure and verified the fix in memory. Native confirmation remains open.

## Overnight Results

- **7,276 tests passed across 951 files** on the corrected source, including all 250 named compatibility tests. Type checking and the build passed. At the same folder depth, all 208 outputs matched a repeat build. Only `main.js` and `main.js.map` differed from the earlier build. One earlier build lacked a recorded exit status. I excluded it, confirmed its process group and both temporary folders were gone, and used the completed reruns.
- **The 64-menu scheduling test ran for eight hours and three minutes.** With simulated callbacks, the [scheduler](../2026-12-20-raycast-refresh/report.md) handled 13,742 calls, with at most one active. It recovered from two injected failures and five restarts. The eight-hour menu ran 258 ms after it became due. Shutdown left no callback or timer active. The long run used `3947369c`. Its scheduler is unchanged after the Paste fix.
- **960 of 960 interrupted restores recovered.** The [restore exercise](../2026-12-19-raycast-menu-recovery/exercise.mjs) ran on `b056b2e1`, which has the same application source as `6cf24d18`. It used the launcher’s controllers, a compiled Mac file reader and simulated menu buttons. The test exercised eight changes at each delayed position, including editing a menu, disabling it, replacing a restore in progress and closing all menus. It covered 56 positions on the current schedule and 64 with an experimental 1 ms delay. The production schedule still starts with eight buttons. [The results](restore.json) cover 2,040 restore attempts. All 33 checkpoints showed 12 open file descriptors and no pending timers. The test group stopped and the temporary files were removed.
- **5,509,431 calendar checks passed** across [419 time zones](../2026-12-19-raycast-calendar-zones/report.md), including two skipped dates. The test changed the time zone only inside its own process.

The public translation test used the existing synthetic phrase. The overnight checks left the system clipboard and app permissions alone. No sign-in was needed.

## Remaining Evidence

Each suffix below follows `tockteam-qwzg`. Several checks can share a session. An open item does not imply a failed test.

| Item | What Still Needs Verification |
| --- | --- |
| `.8.33` and `.8.35` · Selection and Paste | [Both worked on the earlier Mac build](../2026-12-19-raycast-mac-permissions/report.md). Verify native insertion on the fixed build and keep permission refusal separate from success. |
| `.8.13.9` · Launcher Search | [Down Arrow, Tab and Return](../2026-12-19-raycast-installed-retry/review.html#keyboard-search) delivered the original query and separate note once in automation. Verify the physical keys and spoken selection together. |
| `.8.2` and `.8.3.6` · Feedback and Dates | The four preference labels were heard earlier. [The native picker and one Escape](../2026-12-19-raycast-automated-checks/report.md) passed. Live feedback, date announcements and external picker behavior remain separate. |
| `.8.14.2` · Mac Menus | [Four menu actions](../2026-12-19-raycast-mac-menu-actions/report.md) each ran once. Check keyboard equivalents and spoken feedback. The [99.8 ms median longest callback gap](../2026-12-18-raycast-menu-live/report.md) measures scheduling. The earlier 735.324 ms observation still needs a comparable live measurement. |
| `.10.4.5` · Command Shortcuts | [Earlier physical checks](../2026-12-19-raycast-mac-shortcuts/report.md) covered conflicts, menu ownership and the fallback warning. The controlled extended-display run and exact notification remain open. |
| `.8.9` · Actions | The installed callback checks passed. Real file and application effects still require separate evidence. |
| `.8.34` · Finder Selection | [24 files and then four](../2026-12-19-raycast-finder-sdk/report.md) matched in one session. [Cancellation](../2026-12-19-raycast-finder-cancellation/report.md) passed. Retain this evidence for final permission and release checks. |
| `.8.4`, `.8.5` and `.7` · Compatibility and Release | [All 131 clauses](../2026-12-19-raycast-reconciliation/report.md) were reviewed. Within the recorded scope, 121 are implemented, two artwork clauses are partial, five require acceptance and three are excluded. The artwork gaps concern image sources and how colors, masks and themes apply across views. The 48 release workflow tests passed. Both release checks stopped because the 27 Mac, Windows and Linux records belong to `a6326d27`. They need a coordinated rerun on the final revision. |
| `.6.6` · Linear | The [offline comparison](../2026-12-18-raycast-overnight/report.md) distinguished failure modes. The original warning lacks diagnostics to identify its cause. No account request was made. |

## Recheck the Evidence

Run from the repository root. The restore verifier checks the input files, case counts and resource samples. With the original private run directory as an argument it also replays the individual events and checks process cleanup. The saved evidence checks do not start TockTeam. The verifier rejected separate copies with a stray timer, missing input, missing log, changed count, shortened run, missing checkpoint, repeated checkpoint time or incomplete cleanup.

```sh
.stage/node-runtime/bin/node --test --test-reporter=tap tests/user-raycast-paste-policy.test.ts
python3 -IB .beads/reports/2026-12-19-raycast-reconciliation/verify.py
python3 -IB .beads/reports/2026-12-20-raycast-paste-timing/verify.py
.stage/node-runtime/bin/node .beads/reports/2026-12-20-raycast-refresh/verify.mjs
.stage/node-runtime/bin/node .beads/reports/2026-12-20-raycast-acceptance/restore.mjs
```
