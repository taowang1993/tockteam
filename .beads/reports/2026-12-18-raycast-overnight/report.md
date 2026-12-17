# TockLauncher Overnight Review

December 18, 2026 · Shanghai · Local `main`

[Capture Index](screenshots.json) · [Evidence Catalog](ledger.json) · [Test Results](checks.json)

**7,330 tests passed against the current code.** The broad Mac and Linux selection accounted for 7,220 cases. The other 110 ran separately. The release check remains blocked because its 27 installation records describe an earlier build. The next native check is a timing measurement in the current signed app.

## Visual Review

The companion gallery uses the same capture hashes as the [capture index](screenshots.json). It includes Unavailable Command Inputs, Preferences Save Error, Shortcut Failure and Review Before You Open.

The gallery covers **153 states in 16 groups**. The 306 current screenshots show every state in both light and dark mode. The baseline from `8270e799` supplied 302 valid screenshots. Target Date Suggestions and Text Editor — Invalid Pattern did not reach their intended states on that version, so they appear only as current images. Of 151 pairs, 146 changed in at least one appearance. The gallery reuses 14 identical images and stores 594 PNGs.

The starting build triggered 258 layout and interaction assertions across 169 captures. These included repeated checks of the same issues. All 306 current captures passed. In the contrast sample, 14 of 20 measurements initially missed the target. All 20 passed on the final renderer. The dark first-use heading improved from 2.78 to 13.05 against its background. Tab reached the recovered arguments without running a command, and Escape restored search focus after a shortcut dialog closed in both themes.

The gallery uses the real components in an isolated headless browser with sample content. Its keyboard checks, mobile widths, theme switching, comparison views, filters and zoom were exercised in Playwright. Native windows, physical input, VoiceOver speech and system permissions require separate observations.

## Confirmed Findings

**21 confirmed product findings.** All have fixes and focused automated checks. Their native and release limits appear below. The [test history](timeline.json) records the commands, results and input hashes. The local commit history connects each fix to the files it changed.

1. **High — Missing Command Inputs.** A failed lookup could leave the only result selected with no usable way to load its fields. Expired results now refresh once. The retry control preserves the query, reaches the form with Tab and never runs the command on its own. Fixed and checked in `d948cb2c`. Affected code includes `src/launcher-command-inputs.ts`.
2. **High — Lost Preferences Drafts.** A late close could dismiss a replacement editor. A failed save could also hide its explanation. Each editor now owns its close event, reveals the error and keeps the draft available. Fixed and checked in `51f8a9aa`. Affected code includes `src/launcher-user-raycast-preferences.ts`.
3. **High — Replacement Shortcuts.** A closing dialog could cancel a newer shortcut. The replacement stays active, and a failed command puts focus on Cancel. Fixed and checked in `03714e8c`. Affected code includes `src/launcher.ts`.
4. **High — Japanese Text Entry.** Refreshing results could replace uncommitted text or treat an input method key as a launcher command. Search, Actions and extension fields now wait for text confirmation and retain the current selection. Fixed and checked in `c0999ec5`, `b5c1b9d5`, `3bddf210`. Affected code includes `src/launcher.ts`, `src/user-raycast-action-panel.ts`, `src/user-raycast-renderer.ts`.
5. **High — Canceled Reads and Paste.** A canceled read could still reach the helper. More than one operation could try to deliver the same Paste. Ownership is rechecked before dispatch and the prepared paste may be delivered once. Fixed and checked in `34b4e38e`. Affected code includes `src/user-raycast-read.ts`, `src/user-raycast-paste.ts`, `src/user-raycast-workbench-selection.ts`.
6. **High — Long Confirmations.** A long prompt could leave text outside keyboard reach, with a focus outline that blended into its background. The message now scrolls from the keyboard and the selected control is visible. Fixed and checked in `9ef0b0e7`. Affected code includes `src/user-raycast-alert-document.ts`, `src/user-raycast-alert-renderer.ts`.
7. **High — Destructive Settings Choices.** Some confirmations blended into Settings and obscured which operation would run. They now have a dedicated surface and distinct actions. Fixed and checked in `32d88a8d`. Affected code includes `src/launcher-settings-confirmation.tsx`, `src/launcher-settings-draft-boundary.tsx`.
8. **High — Competing Dates.** An ambiguous expression with two times could choose an unintended date. Form and PickDate keep the ambiguous text editable. Fixed and checked in `a0ed75e5`. Affected code includes `src/user-raycast-date-expression.ts`.
9. **Medium — Form Date and Action Date.** The numeric field could scroll the month heading out of view. The popup now fits its available space and returns keyboard focus through the correct layer. Fixed and checked in `47bf9b1c`. Affected code includes `src/user-raycast-calendar-renderer.ts`, `src/user-raycast-field-popup.ts`.
10. **Medium — Search and History.** Some status messages and recent queries were clipped. Search feedback, file labels and history rows now fit with the footer visible. Fixed and checked in `711dfc83`. Affected code includes `src/launcher.html`, `src/launcher.ts`.
11. **Medium — Delayed Search and Back.** An older search, queued link or stale Back callback could affect the current command. The app checks the current request and view before applying updates. Fixed and checked in `63de4622`, `9b687227`. Affected code includes `src/launcher-core-search.ts`, `src/user-raycast-deep-link-queue.ts`, `src/user-raycast-renderer.ts`.
12. **Medium — Notifications.** Large extension messages could cover the launcher controls. The message stays above the footer and its actions can be reached by keyboard. Fixed and checked in `0e73620a`. Affected code includes `src/user-raycast-toast-renderer.ts`.
13. **Medium — Tools.** Errors could appear twice or leave generated output hard to read. Local tools now present a single error and preserve readable output. Fixed and checked in `6c84a7d6`. Affected code includes `src/launcher-local-tools.ts`, `src/launcher-theme.ts`.
14. **Medium — Extension Images.** Image loading and dark appearance could lose an icon, apply a wrong tint or conceal an unresolved error. The renderer now respects the extension’s artwork choices and preserves relevant failures. Fixed and checked in `0ef21ea2`, `b4ce7e2f`. Affected code includes `src/user-raycast-image-assets.ts`, `src/user-raycast-renderer.ts`.
15. **Medium — Extension Details.** Loading or a missing image could hide usable commands or detail text. Commands, formatted text and metadata remain visible as content loads. Fixed and checked in `1ee9391d`. Affected code includes `src/user-raycast-detail-markdown.ts`, `src/user-raycast-detail-metadata-renderer.ts`.
16. **Medium — Kaomoji and Bundled Search.** Some characters were hard to read, search labels were ambiguous and an action could arrive before the previous update. Search labels now identify their target and the next action waits for the current result. Fixed and checked in `ec2f44d4`, `8267f4ef`. Affected code includes `src/trusted-raycast-renderer.ts`, `src/trusted-raycast-child.ts`.
17. **Medium — Finder Access.** The explicit request was hard to find when the Dock was hidden. Request Finder Access… now appears in the app and menu bar menus. Reading the selection stays silent. Fixed and checked in `8a9ee0dc`. Affected code includes `src/main.ts`, `src/user-raycast-finder-access.ts`.
18. **Medium — Oversized Text.** An oversized selection could disable the next read. The same Mac helper now handles a smaller request after refusing an oversized one. Fixed and checked in `af6b95e9`. Affected code includes `src/user-raycast-applications.m`.
19. **Medium — Open Command Failures.** An extension that did not wait for an Open result could lose a failure. The failure is now reported and subsequent actions remain usable. Fixed and checked in `d23c502d`. Affected code includes `src/user-raycast-child.ts`.
20. **Medium — Linear Cleanup.** A redirected response could make cleanup look successful without confirmation. The client now requires a direct confirmation. Simulated responses cover this behavior. The original warning still has no confirmed cause. Fixed and checked in `5265a82e`. Affected code includes `src/user-raycast-oauth-client.ts`.
21. **Medium — First Use and Keyboard Focus.** The first-use heading and several focus outlines were difficult to see. Theme colors now keep labels, buttons and menu focus readable in both appearances. Fixed and checked in `666657eb`. Affected code includes `src/launcher.html`, `src/trusted-raycast-renderer.ts`, `src/user-raycast-action-panel.ts`.

## Verification

The product revision is `666657eb`. Revision `72ab26a2` changes only the language settings for one translation test. The app defaults to English, while the test required Chinese characters. The original check failed at `tests/trusted-raycast-manager.test.ts` line 137. Setting the test target to Simplified Chinese with automatic input off made the unchanged check pass. The public lookup used only the repository’s fixed sample text. Clipboard and browser actions were unavailable to the fixture. No account was used.

- TypeScript passed. Two builds from `72ab26a2` matched on all 208 outputs and matched the outputs from `666657eb`.
- The [broad suite](checks.json) ran 949 test files with Node 24.20.0. Of 7,220 tests, 7,173 passed on the first Mac pass. The 47 conditional tests passed in targeted runs. Those include 39 on the Mac and [eight in Linux ARM64](linux.tap). The Mac tests included an actual 305-second idle period. The successful translation run used the exact bytes committed in `72ab26a2`. The isolated guest used `666657eb` and never included the changed test file.
- The separate 19 checks cover two plain Node menu checks and 17 translation, clipboard and selection cases with offline fixtures. They passed twice. The collector initially mistook a skipped speech test for an executed one. The second run filtered it out and both raw logs have the same 19 passing titles. Counts include them only once.
- The first broad run exposed stale fixture assumptions and a temporary directory that inherited a different group. The corrected run used isolated paths, an appropriate directory for mode checks, and the actual input method events. The application metadata fixture now runs as CommonJS inside a module checkout. The [test history](timeline.json) distinguishes intermediate failures from successful runs.
- The broad selection omits the separate TockTutor Electron contrast check and live speech playback. The broad index lists three test files that are absent on this branch. The [additional checks](follow-up.json) cover all three in disposable copies. The totals exclude repeated runs and do not imply that every repository test ran.

### Additional Checks

- Another 86 tests passed in 15 files covering launch safeguards, Mac keyboard session setup, desktop settings, title case, package contents and third-party notices. The keyboard tests used simulated input. The notice test packed an offline fixture. It does not certify a shipping installer.
- Five archived tests ran against the current implementation. One covered three saved shortcuts replacing one another. Four checked recovery after a simulated Debian installation failure. The imported modules matched both revisions. A first attempt lacked a shared dependency and another stopped during setup. Both temporary directories were removed before the clean run.
- Another 26 passed against the older Preferences test helper. They cover the test procedure, so the 7,330 total excludes them.

The [additional results](follow-up.json) include the invocations and exact test names. The [focused tests](timeline.json) record earlier failures and fixes. The preferences checks ran with this command in an isolated copy.

```sh
.stage/node-runtime/bin/node --test --test-concurrency=2 --test-reporter=tap tests/user-raycast-preferences-dialog.test.ts tests/user-raycast-preferences-renderer.test.ts tests/launcher-installed-command-renderer.test.ts tests/launcher-command-shortcut-dialog.test.ts tests/launcher-control-styles.test.ts
```

### Preferences After Five Hours

The [idle check](verification.json) left the same browser page open for 5 hours, 2 minutes and 38 seconds after a simulated save failure. The editor kept the “Product Studio” draft and its error message. **Save Preferences** stayed enabled and focused. One Escape closed the dialog and returned focus to search. This checks a page left open, without restarting the app or simulating a clock change.

## Compatibility Evidence

The [test index](compatibility.json) covers all 250 named cases in 135 files. It preserves 37 groups, 131 requirements, 3 exclusions and 629 links to 510 reference IDs across 217 files. There are 508 distinct locations. Compared with the frozen index, 452 references stayed on the same line, 57 moved with identical text and one only changed a timeout. All 250 cases passed. These tests are already counted above.

The [historical catalog](ledger.json) matches all 104 archived record hashes for the December 14 index at `3446cf5f`. That index lists prior desktop and installed scenes for 124 requirements. The seven requirements without a historical scene cover the active app and cancellation (80 and 84), provider sign-in and cleanup (105, 106 and 108), and coordinated build and release review (128 and 130). The older ledger on this branch lists 90 desktop and 83 installed requirements. Neither ledger establishes current signed acceptance. The six adjacent approved controls and three exclusions are unchanged.

The [follow-up review](follow-up.json) checked eleven report and evidence pairs from December 14–17. Those records can overlap the older catalog, so they are counted separately. The two search sessions and the preferences report each include a failed internal cleanup check. The supervisor confirmed the temporary installations were removed. The shortcut warning appeared once. The menu handled one selection after a silent command. The operator identified the menu item and the final title remains unconfirmed.

Two artwork requirements (110 and 111) still carry a partial rating in the original index. Nine tests in the current run checked missing images, fallback choices, dark variants, action icons, focus and tint across palettes. They supply additional coverage without changing the original rating.

Shared storage, preferences, feedback and environment span 19 requirements, with 50 named tests and 15 historical records. All matched. The earlier Toast, confirmation, preference editor, chooser and command preference subchecks are closed. The current evidence preserves the scope and the original file-picker cleanup qualification.

## Release Status

The catalog and release commands both stopped for the same reason. All 27 rows are valid for `a6326d27`, but 1,315 runtime-related paths have changed since that build. Documentation and workflow checks passed, as did the 48 release tests. These 48 checks overlap the broader suite. No package was published or marked current.

[Saved Menu Restore Timing](../2026-12-18-raycast-menu-restore/report.md) documents a separate controlled comparison with 64 saved buttons. The longest pause per trial fell from 543.4–556.7 ms to 46.6–49.4 ms with the existing Mac batch reader. The comparison used simulated menu controllers. The earlier 735.324 ms native result still needs a measurement in the signed app.

## Remaining Work

The tracker has **13 open items** after grouping related parent tasks. Several share the same installation or Mac session. The earlier physical results are preserved. No repetition of the confirmed warning, the three Finder reveals or the two fallback sessions is needed.

- **Mac Command Shortcuts** (`.10.4.5`) — The fallback warning, menu item and silent command have records. The signed menu timing check and the formal extended-display check are still open.
- **Selected Text** (`.8.33`) — The helper worked under Codex. An ordinary Finder launch still needs to confirm which app macOS grants access to.
- **Paste** (`.8.35`) — The controlled target received the text. Permission under a Finder launch needs a separate check.
- **Finder Selection** (`.8.34`) — Keep all three reveal results and the combined selection. An in-flight Finder cancellation still needs native timing evidence.
- **Installed Command Search** (`.8.13.9`) — The spoken fallback label and Down Arrow selection were verified in two sessions. Keep those results. The broader installed search checks still need current release evidence.
- **Mac Menus** (`.8.14.2`) — The menu ownership check passed. The earlier slowdown still needs a timing measurement in the signed app with actual Mac menus.
- **Preferences and Feedback** (`.8.2`) — The five previously named subchecks are closed, including the spoken field labels. Keep the wider feedback and accessibility checks separate until they have matching evidence.
- **Date Fields** (`.8.3.6`) — The layout and simulated keyboard checks pass. Clicking the small native calendar icon previously opened nothing. The second popup and its Escape behavior remain unverified.
- **Actions and Callbacks** (`.8.9`) — Local tests cover failures, cleanup and ownership. The matching signed run must also cover native file and app actions.
- **Linear Cleanup** (`.6.6`) — Simulated replies distinguish redirects, refusal and success. The original provider response is unavailable, so the original warning remains unexplained.
- **Coverage Review** (`.8.4`) — All cited tests and historical record hashes match. The review still needs to reconcile the remaining native evidence with the frozen requirements.
- **Installed Release** (`.7`) — The 27 historical records describe an earlier build. Current signed packages and platform checks are still needed.
- **Overall Compatibility** (`.8.5`) — The final decision depends on the remaining native checks, source review and installed release evidence.

## Scope and Cleanup

All 152 recorded temporary directories were idle and removed. The [verification log](verification.json) covers 316 completed commands, including failed attempts. The browser and guest runs verified termination and removal. The gallery, selected records, hashes and logs remain available for review. No new application was installed. Three pre-existing source bundles retain their separate roles in recovery, selection and release verification. The run did not alter the Keychain, permissions, system clipboard, app profile or physical input.

The changes are committed locally on `main`. The separate development branch and remote were left unchanged. Rebuild and restart TockTeam Desktop to load these changes in Electron.
