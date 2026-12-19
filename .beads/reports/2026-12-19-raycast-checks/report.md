# TockLauncher Verification Status

December 19, 2026 · Mac and installed compatibility checks

**The 13 remaining items include nine feature checks, three reviews and one blocked investigation.** Eight parent issues track the same work. The feature checks can share preparation. Each result still needs its own record. The two proposed sessions below describe how to group the work. Some checks may need separate launches.

## Session 1 · Finder and Permissions

Use a normal Finder launch of the signed test app. The earlier supervised run attributed Accessibility access to Codex. A normal launch will show whether access works under TockTeam Desktop’s own identity.

| Check | Evidence to Keep | Remaining Evidence |
| --- | --- | --- |
| Selected Text · `.8.33` | The test selection matched once. | Confirm the app that receives the permission and the exact selection in the test document. |
| Paste · `.8.35` | The receiving document got the expected text once. | Confirm permission and one delivery from the same Finder launch. A real paste replaces the clipboard. |
| Finder Selection · `.8.34` | All three Finder highlights and **Selection Matched** for the pair. | Capture cancellation while a real Finder read is underway and verify that a late reply changes nothing. Run this separately from the successful read. |

The person using the Mac decides any permission prompts and whether to replace the clipboard. The cancellation check needs a timing record from the app. There is no reason to repeat the three reveals.

## Session 2 · Launcher on the Extended Display

Use one verified build for these checks. Capture the app’s state on the extended display and check cleanup after each run. Reserve hands-on time for physical keys, VoiceOver speech, and any system interaction that requires a person.

| Check | Evidence to Keep | Remaining Evidence |
| --- | --- | --- |
| Mac Command Shortcuts · `.10.4.5` | [Shortcut recovery](../2026-12-17-raycast-mac-shortcut-conflict/report.md), [menu ownership](../2026-12-17-raycast-mac-shortcut-menu/report.md) and the [fallback dialog](../2026-12-17-raycast-mac-shortcut-fallback/report.md). | Match the physical shortcut records to the formal extended-display requirements. Isolate any missing keyboard or notification case before requesting a keypress. |
| Mac Menus · `.8.14.2` | [Live 64-menu restore](../2026-12-18-raycast-menu-live/report.md), [icon captures](../2026-12-18-raycast-menu-icons/report.md), [signed timing](../2026-12-19-raycast-menu-first-timer/report.md) and [recovery](../2026-12-19-raycast-menu-recovery/report.md). | Check native Option alternates, row actions and lifecycle against installed evidence. Timing callback gaps does not establish physical input latency. |
| Installed Command Search · `.8.13.9` | The spoken label and Down Arrow selection were observed in different sessions. | Verify the outstanding normal and fallback search flows in a current installation. Keep the two earlier observations separate. |
| Preferences and Feedback · `.8.2` | All four field names were spoken. The five named preference and feedback subchecks are closed. | Match broader feedback and accessibility cases to the current build. Ask for live speech only where still missing. |
| Date Fields · `.8.3.6` | The calendar icon was visible. No second popup appeared. | Check the actual control and its focus state. Test Esc once only if a second popup opens. Check the remaining date-field speech. |
| Actions and Callbacks · `.8.9` | The physical **Continue Task** action matched one Return and one callback. | Verify native file and app actions on the current signed build using disposable targets. |

## Reviews and External Evidence

- **Coverage Review** (`.8.4`) reconciles the remaining observations with the frozen requirements and source changes.
- **Installed Release** (`.7`) needs matching Mac, Windows and Linux results. The 27 prior installation records describe `a6326d27`. A private Mac timing test cannot replace these records.
- **Overall Compatibility** (`.8.5`) depends on the source review, outstanding native checks and current installation results.
- **Linear Cleanup** (`.6.6`) remains blocked. The earlier record cannot distinguish a failed request from an interrupted worker exit. A new sign-in cannot recover that missing response.

## Evidence Checked

The issue numbers above use the `tockteam-qwzg` prefix. The December 19 local tracker had 20 entries in progress and one blocked, including the eight parent entries. The [earlier review](../2026-12-18-raycast-overnight/report.md#remaining-work) predates the signed menu timing results. All 11 historical reports and their 11 paired records matched the hashes in the [evidence index](../2026-12-18-raycast-overnight/follow-up.json) at the commits recorded there. Historical checks retain their original scope and cleanup qualifications.
