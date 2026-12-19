# TockLauncher Automated Checks

December 19, 2026 · `tockteam-qwzg` · Signed Mac build from `6c366038` · Test changes through `d1dcfdb0`

**13 of 24 scenarios passed in the signed Mac app.** The other 11 have supplemental browser coverage and still need an installed run. The Mac locked during the nickname check. The app quit and the temporary installation and profiles were removed.

[Review 104 screenshots](review.html) · [Inspect results and commands](results.json) · [Verify the evidence offline](verify.py)

## Signed Mac App

The 46 images cover 13 scenarios across 16 launches on the extended display. Each completed launch had a clean shutdown, no remaining test processes and no reported runtime errors. The app had zero focused windows at the recorded checkpoints. The test used app-scoped input in isolated profiles.

- **Date fields, three scenarios.** [Before opening](screenshots/calendar-before.png), [the second calendar](screenshots/calendar-indicator.png) and [after one Escape](screenshots/calendar-one-escape.png) show the sequence. Clicking the indicator opened a light native picker within the dark app. Escape dismissed only that picker. The outer calendar remained open, the numeric **When** field retained focus and the value stayed unchanged. The accessibility tree confirmed the change. Date expressions, keyboard navigation, presets and callbacks also passed.
- **Feedback and data, five scenarios.** Notification updates and expiry, persistence and isolation between commands and extensions, appearance changes and feedback from commands without a view passed. Storage was read again following a restart.
- **Forms and preferences, four scenarios.** Nested menu choices, editing and validation, form restoration and preference preview passed. The preview stopped before opening a system file picker or launching the command.
- **Command visibility, one scenario.** Hidden commands, a disabled extension and saved ordering were checked across a restart.

The Mac package used an isolated copy of the signing tool with the repository patch from `12511ede`. The test retained the normal home directory, used a mock keychain and verified that link handlers stayed unchanged. The cleanup check confirmed the temporary root was gone.

## Remaining Installed Checks

The 58 browser images use the launcher renderer with isolated sample data. These flows exercised local extension workers where applicable. The browser bridge supplied desktop dependencies. The browser results establish partial coverage for each remaining scenario. They do not establish installed integration, speech or physical input.

- **Keyboard fallback and saved fallback searches.** The first two Mac attempts supplied a readiness timeout above the test driver's limit. The corrected driver was used for later launches. In the browser, Down Arrow selected **Packaged Fallback View**, Tab reached **Proof Note** and Return submitted `Separate Fixture Note`. The original query `  Fallback Café 資料  ` retained its leading and trailing spaces. The worker received it once in each theme. A separate run checked order, availability, removal and preservation of the other selection after reopening.
- **Command arguments and the preferences editor.** The early Mac driver tried to show the launcher while the workbench was still starting. Later runs waited for the workbench. Browser checks covered a handoff to another command, metadata updates, required inputs, saved values, competing changes and recovery of a draft.
- **Command preferences and extension actions.** Two outdated expectations stopped the installed checks. Browser checks with the corrected drivers covered both dialog titles using sample preference data, plus command workers for the list, grid, detail view, empty state and form. The new drivers still need a signed rerun.
- **Command nicknames.** The session guard stopped the Mac check. Browser coverage included saving, searching, reopening, changing search engines and removing the nickname.
- **Collection choices, viewport, grid and detail.** The four Mac scenarios had yet to start at lock time. Browser checks covered filtering and persisted choices, scrolling, recovery after stale responses, grid paging and selection, narrow layouts, artwork and tags.

## Automated Regression Results

The run accounted for **7,273 tests across 951 distinct files**. Of these, 7,234 passed on the first completed set of runs. All 39 conditional skips matched later passing test titles, including eight Linux cases in a disposable virtual machine. The translation test passed on retry after a timeout. Two files contributed only selected cases. This pass excluded live speech output and an unrelated TockTutor contrast check. Separate reruns of 244 and 106 tests passed after the proof changes and are excluded from the total.

The TypeScript check passed. Two isolated builds at equal directory depth matched for all 208 output files. A separate build at a different depth produced 21 differences involving paths in source maps. This comparison covers build output only.

The launcher gallery was recaptured in light and dark modes using the renderer at `6c366038` and the capture harness from `c0046e1e`. Of 306 images for 153 states, 292 matched the baseline byte for byte. Visual inspection of the remaining 14 showed four generated UUID changes and ten date or calendar changes. The original gallery was left intact. Recovery from an input loading error and simulated composition handling were checked separately. Simulated composition does not establish live macOS input method behavior.

## Confirmed Findings

**Four test issues were confirmed.** No launcher code changed.

1. **Medium.** `tests/user-raycast-fallback-prefill.test.ts` could read an empty callback file and report a JSON failure. An injected delay reproduced the race. Commit `6c366038` waits for a complete line. The delayed and normal checks then passed.
2. **Medium.** `scripts/raycast-extension-actions-proof-scene.mjs` expected a menu before a secondary action existed. Commit `9c51f9f0` checks that a lone submit leaves focus in place, adds a reset action after saving and checks a second submission. Both browser themes passed.
3. **Low.** `scripts/raycast-command-preferences-proof-scene.mjs` waited for an obsolete extra word in each heading. Commit `9c51f9f0` checks the exact headings **Owned Preferences Proof** and **Owned Command Preferences Proof**. Both browser themes passed.
4. **Low.** `scripts/raycast-collection-grid-proof-scene.mjs` expected a tinted list row and a selected grid tile to share a fill color. Commit `d1dcfdb0` verifies a visible list highlight and compares the tile before and after returning. Both browser themes passed.

## Scope and Next Run

The next run needs an unlocked Mac and the iPad connected as an extended display. Retry the 11 named scenarios with the corrected drivers, starting with the two fallback searches. No repeat of the earlier [Finder selections](../2026-12-19-raycast-finder-sdk/report.md), [Finder cancellation](../2026-12-19-raycast-finder-cancellation/report.md), [selected text and paste](../2026-12-19-raycast-mac-permissions/report.md) or [four menu actions](../2026-12-19-raycast-mac-menu-actions/report.md) is needed for this run.

The [tracking list](../2026-12-19-raycast-checks/report.md) counts broader work. Its 13 open items include nine feature areas, three reviews and one blocked investigation. This run adds evidence for installed search, preferences and feedback, date fields and actions. The formal [Mac Command Shortcuts](../2026-12-19-raycast-mac-shortcuts/report.md) check still needs its designated launch tool. Live VoiceOver, native file and app actions, cross-platform release checks and the missing original Linear cleanup response remain separate. No issue was closed on partial results.

## Verification

From the repository root, run the following command to check the recorded totals, gallery entries and PNG dimensions and hashes. It reads only local files.

```sh
python3 -IB .beads/reports/2026-12-19-raycast-automated-checks/verify.py
```

The regression and type checks used these commands in isolated source copies.

```sh
.stage/node-runtime/bin/node --experimental-strip-types --test --test-reporter=tap tests/user-raycast-fallback-prefill.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

The `verificationCommands` array in [results.json](results.json) gives the exact file lists and arguments for the focused run, type check and both follow-up runs. The record also includes the test log hashes, matched conditional titles, baseline image hashes, signed launch results and separate browser results. The offline verifier checks consistency and file integrity. It does not rerun the Mac app.

All published screenshots are original 3024 × 1898 PNGs captured at 1512 × 949 CSS pixels and 2× scale. The gallery check decoded every image with networking disabled, then verified filtering, search, zoom, keyboard navigation, sidebar collapse and the narrow layout. The browser exited and its disposable data was removed.
