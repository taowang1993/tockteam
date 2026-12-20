# Mac Keyboard and VoiceOver

December 20, 2026 · `ef4e1181` · Apple silicon Mac with an extended iPad display

**VoiceOver announced Monday, December 21 as the calendar highlight moved forward one day.** The original date stayed selected. Search delivered the separate note once, and each notification button recorded one action. The operator confirmed speech for search and the date. The exact search wording and the notification announcement remain unconfirmed.

## Calendar

The **Form Date** text box opens suggestions beginning with **No Date**. The **Calendar** button at the right of the same row opens the month grid. The operator reopened the grid after seeing suggestions.

| Observation | Highlight | Selected Date | Keyboard Focus |
| --- | --- | --- | --- |
| Calendar reopened | Sunday, December 20 | December 20 | Form Date |
| After Right Arrow | Monday, December 21 | December 20 | Form Date |
| After Escape | Grid closed | December 20 | Form Date |

The operator heard “Monday December 21”. The active day’s accessible label and the outline in the screenshot agreed. The field still showed **Sun, Dec 20, 2026, 1:47 PM**. The counters for date changes and submissions stayed at zero. These observations cover the launcher's calendar grid. The native date picker has [separate evidence](../2026-12-19-raycast-automated-checks/report.md).

## Search and Notifications

- **Search.** The launcher recorded one Down Arrow, one Tab and one Return. Down Arrow selected **Packaged Fallback View** and the operator heard speech. Tab focused the empty **Proof Note** field. Automation filled `Separate Fixture Note`. Return produced **Fallback Seed Received Once** and preserved `Fallback Café 資料` with the two spaces on each side.
- **Notifications.** App automation opened **Session Toast** twice and activated **Record Primary** on the first and **Record Secondary** on the second. The first check timed out waiting for automatic dismissal after the action had already run. The separate **Dismiss** button cleared each notification and left the counts unchanged. The final screen showed **Toast API Returned 2** and **Primary 1 · Secondary 1 · Requests 2**. This verifies the callbacks. A screenshot cannot establish what VoiceOver said.

## Verification

The [run record](proof.json) includes the event counts, calendar observations, screenshot hashes and cleanup results. All 317 focused tests and type checking passed. The local ad hoc signature and the isolated test copy were verified. The build was unpublished and unnotarized.

The two sessions captured 26 launcher images, including repeated states. Eighteen used the 750 × 475 launcher viewport and eight used 1512 × 949 CSS pixels. Both ran at 2× in dark mode without a skin. All recorded hashes and pixel dimensions matched. The driver sent no global keyboard or mouse input. No renderer errors or failed requests were recorded. Both sessions exited normally. Cleanup removed both profiles, the installation and the build. Default URL handlers stayed unchanged.
