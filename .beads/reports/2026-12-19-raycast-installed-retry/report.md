# TockLauncher Installed Checks

December 19, 2026 · Signed Mac app · Source `89b093c7`

**All 11 remaining checks passed on the first attempt.** Combined with the [13 earlier passes](../2026-12-19-raycast-automated-checks/report.md), the installed Mac suite is complete at **24 of 24**. All 208 build outputs matched the earlier run byte for byte. The two runs used separate local test packages.

[Review all 87 screenshots](review.html) · [View the 41 new screenshots](review.html#current) · [Inspect the run records](results.json)

## Results

| Installed Check | Observed Behavior |
| --- | --- |
| [Keyboard Search](review.html#keyboard-search) | Down Arrow selected **Packaged Fallback View**. Tab reached an empty **Proof Note**. Return delivered the original search text and separate note once. The accessibility tree marked the correct option as selected. |
| [Saved Fallbacks](review.html#saved-fallbacks) | The blank required field blocked submission. The saved order, visibility and unavailable entry survived a restart. Removal left the other selection intact. Search history omitted the inputs. |
| [Command Arguments](review.html#command-arguments) | Required input validation, draft restoration, passing context to another command and independent subtitle changes all passed. |
| [Preferences Editor](review.html#preferences-editor) | The editor kept focus on an invalid path and preserved the draft after a conflicting save. Reopening restored the saved state, kept the sample password hidden and allowed a reset. |
| [Preference Dialogs](review.html#preference-dialogs) | **Owned Preferences Proof** and **Owned Command Preferences Proof** displayed the correct headings and saved their own values after the command processes exited. |
| [Actions and Callbacks](review.html#actions-and-callbacks) | List, grid, detail, empty and form actions reached the expected callbacks. The single-action form retained focus on ⌘K. After the first save added **Reset Scope Form**, the menu opened and the second submission completed. |
| [Command Nicknames](review.html#command-nicknames) | The saved nickname opened the intended command, survived a restart and could be cleared. Searching by the original title still worked. |
| [List and Grid Filters](review.html#list-and-grid-filters) | The chosen filter survived a fresh command process. The previous process exited before the replacement opened. |
| [List Navigation](review.html#list-navigation) | Rapid navigation, delayed responses, scrolling, Back and recovery after an intentional failure passed. |
| [Grid Navigation](review.html#grid-navigation) | The list selected its row visibly. Back restored the grid highlight and scroll position. Paging and recovery from an empty grid passed. |
| [Detail View](review.html#detail-view) | Formatted text, narrow layout, local artwork, tag retry and stale responses passed. The loaded renderer matched the build hash. The detail view made no external requests. |

## Verification and Cleanup

- The focused suite passed 857 tests from 106 files with zero skips. TypeScript passed. These repeated checks are excluded from the earlier regression total.
- The original and installed copies passed signature checks. The installation used a temporary app identifier and omitted URL handlers. The archive, application helper and native bridge matched the earlier signed package.
- The 11 scenarios needed 14 app launches, including three restarts. The launcher ran on the extended iPad display. No app window had system focus at any of 42 checkpoints. Input stayed inside the test app. All launches shut down normally with exit code zero and no remaining test processes.
- Every scenario used a disposable profile and a mock keychain. The profiles, test installation and disposable build were removed. The system link handlers were unchanged.
- All 41 new screenshots were visually inspected. They show the dark theme with no custom skin at 1512 × 949 CSS pixels and 2× scale. The gallery links to the 46 earlier signed captures in their existing folder. Its **Latest Run** and **Earlier Run** filters separate the two sets.

**This run produced no confirmed findings.** The previously corrected test scripts worked against the installed app. There were no new launcher code changes.

## Scope

This result covers the 24 installed Mac scenarios. Keyboard input was automated inside the app. VoiceOver speech, physical global shortcuts, system permission prompts, external file or application effects and release testing on other platforms are separate checks.

## Offline Verification

Run this command from the repository root to verify the saved totals, launch and cleanup records, gallery paths, image hashes and dimensions. It does not launch the app.

```sh
python3 -IB .beads/reports/2026-12-19-raycast-installed-retry/verify.py
```

The [earlier report](../2026-12-19-raycast-automated-checks/results.json) records the same focused test file list and type-check command under `verificationCommands`. [This run](results.json) records the exact source revision, comparison, setup log hashes, per-check assertions, app shutdown and screenshot metadata.
