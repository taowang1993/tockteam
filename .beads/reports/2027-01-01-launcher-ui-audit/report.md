# TockLauncher UI Audit

January 1, 2027 · Mac layout · Product source `5af17fc0` · Audit checkout `113339b2`

**Seven confirmed findings. Two are high priority.** If you type another query and press Return quickly, the previous command can run. Opening Actions during the same wait can strand the menu. Fix the selection and focus rules first. For the biggest visual improvement, remove repeated buttons from extension rows and put the actions for the selected project in one footer and panel.

[Walk through the screenshots](index.html) · [Try the keyboard proposal](index.html#proposal) · [Open the supplied gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) · [Inspect the measurements](evidence.json)

## Design Read

People open a launcher to switch tasks without moving their hands from the keyboard. They need to see which result will run, what Return will do and how to get back. Keep the compact, dark, single-window layout. Apply the same visual hierarchy and keyboard rules to the root list and the views opened by extensions.

The reference is the supplied TockLauncher gallery. Its earlier frames show the previous TockLauncher design. I used the current frames for visual comparison. Raycast’s [Search Bar](https://manual.raycast.com/search-bar) and [Action Panel](https://manual.raycast.com/action-panel) describe the interaction model used for comparison. I did not run a live Raycast installation or estimate a pixel similarity score.

## Strengths to Preserve

- **Root search is already close to the intended shape.** The [home view](../../../.agents/uiux/tocklauncher/screenshots/home-dark.png) uses a 750 × 475 window with a 48-pixel search field, 42-pixel rows, a single tinted selection and a footer. Pinned and Recent give the list structure without boxing every item.
- **The keyboard works well once results settle.** With a stable selection, ⌘K focuses the first action. Home, End and the arrows move predictably. Esc closes the panel and restores search. Preserve that path while fixing late replies.
- **Keep Settings separate.** The gallery gives persistent preferences a 1,120 × 780 window with named sections. The extra width helps explain permissions and shortcuts. Retain the small launcher footprint for transient work. A [long alert](../../../.agents/uiux/tocklauncher/screenshots/alert-long-dark.png) scrolls with Page Down, so its partial first screen is intentional.

## Confirmed Findings

**7 total · 2 high · 4 medium · 1 low.** All seven remain open in the product. All experiments ran only in disposable copies.

1. **High · Defect · Return Can Run the Previous Result**

   [Follow the three screens](index.html#finding-1). With Sample Notes selected, change the query from “Sample” to “Atlas” and press Return while Searching… is visible. The test executor received the Sample Notes action. ⌘1 did the same. The new query is visible before the old selection stops accepting commands. This can send an action to the wrong item. The executor recorded the request without opening a real project.

   **Change and verification.** Tie every activation method to the query that produced its result. Invalidate the previous selection synchronously when the query changes, including the footer, number shortcuts and Actions. Require another keypress after fresh results arrive. The trial blocked the wrong command for Return, ⌘1, a footer click, an Actions choice, a double-click and Return after simulated composition. See the [activation checks](#activation-checks). [Search dispatch](../../../src/launcher.ts#L938) · [Query handling](../../../src/launcher.ts#L1525) · [Keyboard actions](../../../src/launcher.ts#L1725) · [Host boundary](../../../src/launcher-ipc.ts#L153)

2. **High · Defect · Actions Can Lose Focus and Change Targets**

   [Inspect the open menu](index.html#finding-2). Change the query as above and press ⌘K before the reply. The menu starts on Sample Notes. The new reply changes its target to Atlas Design and removes the focused control. Down Arrow and Esc then do nothing. The menu is still visible after Esc. Empty and failed replies also left focus on the document body. This interrupts keyboard recovery.

   **Change and verification.** Dismiss Actions when its result becomes invalid, return focus to search and never transfer an open menu to a different result. The trial prevented opening the stale menu. Late matches, empty results and errors kept focus in search. The control case with results arriving first still worked. A [background refresh of an unchanged query](#activation-checks) already preserves the focused menu. [Menu creation](../../../src/launcher.ts#L1244) · [Menu key handling](../../../src/launcher.ts#L1356) · [Results update](../../../src/launcher.ts#L1568) · [Keyboard entry](../../../src/launcher.ts#L1734)

3. **Medium · Defect · Extension Search Misses the First Letter**

   [Compare search-enabled and gallery states](index.html#finding-3). Five searchable views opened on Back to Search. Typing “a” did nothing, and Down Arrow did not move the selection in populated collections. Tab moved focus to Search Extension and the next letter registered. Raycast’s [search guidance](https://manual.raycast.com/search-bar) favors typing as soon as a view opens.

   **Change and verification.** On the initial ready event, focus an enabled collection search field if focus is still on the default back button. Keep an explicitly chosen control focused on subsequent updates. The first letter registered in all ten trial runs across list, list with detail, grid, loading and empty states. The experiment left forms, authentication and modal focus rules outside its scope. The standard sample puts its flag on a child. The second fixture used the root flag emitted by the [child serializer](../../../src/user-raycast-child.ts#L490). [View setup](../../../src/user-raycast-renderer.ts#L1552) · [Field](../../../src/user-raycast-renderer.ts#L1943) · [Focus decision](../../../src/user-raycast-renderer.ts#L2109)

4. **Medium · Defect · Shortcut Hints Fade Into the Selection**

   [Switch between light and dark](index.html#finding-4). Nine of 30 sampled text colors fell below the [W3C 4.5 to 1 target for normal text](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Seven were in light mode. The selected number key measured 3.08 to 1, and its row subtitle measured 3.68 to 1. In dark mode both Search Actions… and the empty file search prompt measured 3.74 to 1. The cues are hardest to read where a shortcut should be easiest to spot.

   **Change and verification.** Give secondary text, shortcut keys and placeholders explicit colors for each surface. I tried `#54545e` for secondary text and keycaps on light backgrounds and `#a5a5af` for dark-mode placeholders. In 14 new captures, all nine affected samples reached at least 4.76 to 1. The selected number rose from 3.08 to 4.77 and both placeholders rose from 3.74 to 7.05. All 30 samples cleared 4.5 to 1. The other 21 measurements, focus and text positions were unchanged. Use **Show Trial Colors** in the viewer to compare three of the changes. Check disabled controls and skins separately. A full conformance assessment would need broader coverage. [Keycaps](../../../src/launcher.ts#L241) · [Selection](../../../plugins/skins/src/client/tailwind.css#L515) · [Search prompt](../../../src/user-raycast-action-panel.ts#L74)

5. **Medium · Interaction Drift · Action Search Depends on Where You Start**

   [Compare root and extension Actions](index.html#finding-5). Open Actions in root search and type “copy”. All four actions remain. In an extension, typing “date” reduces three choices to Set Due Date. That filter appears at the bottom, far from the first row. Raycast documents a searchable field at the top of the [Action Panel](https://manual.raycast.com/action-panel). A user has to learn different behavior for the same shortcut.

   **Change and verification.** Use one searchable panel layout. Put the filter first, then the actions for the selected item. Keep shortcut hints aligned and preserve nested menus. Esc should return to the previous level with the same result selected. Verified the difference in both appearances. The proposal demonstrates keyboard filtering with sample data only. [Root menu](../../../src/launcher.ts#L1326) · [Root keyboard](../../../src/launcher.ts#L1356) · [Extension filter](../../../src/user-raycast-action-panel.ts#L74) · [Panel order](../../../src/user-raycast-action-panel.ts#L76)

6. **Medium · Visual Inconsistency · Repeated Buttons Crowd Extension Results**

   [Compare list, actions and root search](index.html#finding-6). Four projects repeat Open Project and Set Due Date eight times in total. In the four-action sample, controls span 407 of 716 CSS pixels, about 57% of a row. Project names and descriptions have less space, and Archive Project competes with the primary action. Compare the division of roles between Raycast’s [List](https://developers.raycast.com/api-reference/user-interface/list) and [ActionPanel](https://developers.raycast.com/api-reference/user-interface/action-panel).

   **Change and verification.** Use a quiet icon, name, optional subtitle and right-aligned metadata per row. Put Open Project and Actions in the footer. Keep every action accessible from the keyboard and pointer. Preserve confirmation for destructive actions. The button counts and width were the same in both themes. [Try the four-action proposal](index.html#proposal). [Action group](../../../src/user-raycast-renderer.ts#L1852) · [Inline buttons](../../../src/user-raycast-renderer.ts#L1856) · [Styling](../../../plugins/skins/src/client/tailwind.css#L712)

7. **Low · Copy Inconsistency · An Alert Uses an Internal Name**

   [Check the alert against Settings](index.html#finding-7). The sample failure says “BrowserBookmarks: unavailable”. Settings says Browser Bookmarks. A person following the alert may search for the wrong label.

   **Change and verification.** Resolve the display name through the same localized label used by Settings. Suggested wording is “Browser Bookmarks is unavailable.” Keep the identifier for internal lookups. Confirmed in the sample UI and formatter in both appearances. No browser data was queried. [Formatter](../../../src/launcher.ts#L419) · [Display name](../../../src/launcher-extension-settings.ts#L9) · [Provider status](../../../src/main.ts#L1913)

## Activation Checks

**While a different query loads.** The first finding also affects the [Open Command button](../../../src/launcher.ts#L1278), an [Actions menu item](../../../src/launcher.ts#L1350) and a [double-click on a result](../../../src/launcher.ts#L1491). All three sent Sample Notes to the simulated executor during the wait for Atlas. A single click only selected the row with the tested settings. During synthetic [text composition](../../../src/launcher.ts#L1655), Return correctly stayed with the input method. A second Return after composition ended could still run the old selection before the next reply arrived.

**After the reply.** The same actions ran Atlas Design as expected. The temporary change cleared the pending controls, prevented every stale invocation and preserved the settled behavior. Each variant ran five input paths before and after the reply in both themes, for 20 checks per variant. These were browser events confined to an offline test page.

**When the query stays the same.** The [background refresh](../../../src/launcher.ts#L626) is a useful control. Ten scenarios per theme covered updates before and during menu use and composition. Whenever a reply arrived while Actions was open, the menu kept its target and focus. If a fresh result set invalidated the open action, Return safely refused to run it and showed “Open Project could not be completed.” In separate trials, Esc restored focus to search. The experiment preserved that behavior. Keep this distinction when changing interactive search.

## System Recommendations

**Fix command identity before restyling.** Treat query text, visible selection, footer target and Actions target as one unit. A delayed reply must never make an action point to a new item. Keep search usable during slow replies. A muted loading line can preserve context while activation is disabled.

**Keep keyboard behavior consistent.** Use the same row heights, focused result, keycaps and footer across root and extension collections. Make sure the selected item is visible and announced. Let a user type straight into a searchable view, act on the selection and back out without hunting for focus. Check that handling IME composition does not trigger a command.

**Verify the high-risk paths in the signed app.** Replay a delayed search with Return, ⌘1, ⌘K, a click, no results, a failed reply and a same-query refresh. Then exercise an extension search with typing, arrows, Tab and Esc. Reject stale effects and focus loss. Recheck the affected gallery frames in both modes before adopting new baselines.

## Optional Visual Direction

[Try the proposal](index.html#proposal) in the local review. The sample keeps the 750 × 475 shell and uses a 52-pixel search strip, 42-pixel rows, 24-pixel project icons and a 44-pixel footer. These are TockLauncher design choices. A single tinted row carries selection. The panel opens above the footer, with its filter at the top and secondary shortcuts next to their actions. Archive Project has a distinct color and stays out of the list.

Type “Atlas”, open Actions with ⌘K, type “date” and press Esc. The project stays selected. Return previews the action in text. The demo uses sample data, never calls Linear and has no system, network, clipboard or account actions.

## Verification

- **Reference.** Checked all 153 current states in 16 groups against the supplied gallery, in dark and light. All 306 gallery hashes matched the prior capture receipts. The archived capture recipe used `666657eb` with tooling from `c0046e1e`. The replay used the current renderer at `113339b2`, unchanged from `5af17fc0`, and the same launcher CSS as the signed test build. Dark was primary, with no active skin.
- **Capture.** Bounded Playwright `1.66.0-alpha-2026-12-10` and headless Chromium `155.0.8059.12`, 1,512 × 949 CSS pixels at 2×. Every PNG is 3,024 × 1,898. Each appearance covers 103 launcher, 44 Settings, four alert and two HUD states. The viewer crops original files to the recorded window rectangle. Full Size opens the unmodified frame.
- **Comparison.** 290 of 306 images matched byte for byte. Replaying December 18 on a fixed clock reproduced the ten calendar differences exactly. Four changes stayed inside generated UUID output. The remaining two are the Google Translate failure state in both themes. Back to Results now has focus and the empty footer group is gone. These differences do not add to the finding count.
- **Additional appearances.** Navy, Jade and Ember each passed 306 layout checks. Those 918 checks covered layout and runtime errors. They did not assess all skin colors or every label.
- **Interaction.** 116 keyboard steps across 17 scenarios in two appearances, plus 70 steps in the ten search-enabled extension runs. Six delayed-reply scenarios ran in both appearances with identical traces. The real renderer, preload bridge, IPC registration and action store ran against in-memory services with a simulated executor. The trace records the action target separately from what the screenshot shows afterward.
- **Contrast.** Used opaque computed foregrounds, including placeholder styles, and the most common painted background inside each text box after excluding a two-pixel CSS inset. Calculated relative luminance from sRGB values. The sample in `evidence.json` includes coordinates, measured colors and ratios.
- **Experiments.** A failing check preceded each temporary change. Clearing stale selections and focusing ready collection searches passed their focused reproductions. All 123 existing tests below passed both before and after those two changes. TypeScript passed afterward. The production sources and the reference gallery were unchanged.
- **Reader.** Checked every screenshot step in both modes, 38 displays drawn from 30 named illustrations. Two pairs of post-Esc frames reuse identical pixels. Three extra comparisons switch between original and trial colors. The viewer passed keyboard, selection, reset and deep-link checks. Additional layout probes at widths of 320, 390, 768, 1,024 and 1,280 pixels found no horizontal page overflow.

From the checkout root, verify the stored measurements, image hashes and viewer data with the first command. The two Node commands repeat the existing regression checks on the current checkout with its staged dependencies. They do not reproduce the experimental patches.

```sh
python3 -IB .beads/reports/2027-01-01-launcher-ui-audit/verify.py
.stage/node-runtime/bin/node --test --test-concurrency=2 --test-reporter=tap tests/launcher-actions.test.ts tests/launcher-ipc.test.ts tests/launcher-renderer-invocation.test.ts tests/launcher-renderer-contract.test.ts tests/launcher-renderer-build.test.ts tests/user-raycast-renderer.test.ts tests/user-raycast-action-panel-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```

## SuperCmd, Tinycast and Linear

The two local projects are useful references for **which item an action belongs to**. I read both checkouts and the reviewed Linear extension source. I did not launch either reference app, run a third-party extension or access an account for this comparison.

**SuperCmd** at `2da7b9e5dec0` captures the selected command when Actions opens. The panel uses that captured command independently of the moving list selection. See `src/renderer/src/hooks/useLauncherActionModel.tsx` lines 491–498 and 625–631. The menu bar routes a click by extension and item ID in `src/renderer/src/raycast-api/menubar-runtime-shared.ts` lines 85–99. Its Linear sign-in helper uses a SuperCmd authorization endpoint by default. Its generic logout clears local state. See `src/renderer/src/raycast-api/oauth/oauth-service.ts` lines 37–54 and `src/main/main.ts` lines 14995–15004.

**Tinycast** at `6fc6aa1b909c` queues a click on a restored menu item only when it has a unique match. It checks the refreshed menu again before dispatch and rejects a missing or ambiguous match. The manager also checks the active session. See `Tinycast/Features/Extensions/UI/ExtensionMenuBarController.swift` lines 289–329 and `Service/ExtensionMenuBarManager.swift` under the same feature, lines 254–269. Its generic token removal deletes the local entry in `Service/ExtensionOAuthKeychain.swift` lines 103–118. Neither local removal path establishes that Linear has stopped accepting a credential.

**The Linear extension** owns the inbox update. I found no host implementation of Mark All as Read in either checkout. The reviewed extension filters out future reminders in `src/hooks/useNotifications.ts` lines 11–15. Its `src/unread-notifications.tsx` lines 60–82 update each unread ID in parallel, show the change immediately and recheck the inbox. TockLauncher [confirms the loaded IDs and updates them one at a time](../../../scripts/linear-operations.mjs#L139), then [refreshes the menu](../../../scripts/linear-commands.mjs#L206). A separate test helper stopped before confirmation because it could not match both reminders to the authorized pair. See the [live result](../2026-12-31-launcher-release-verification/report.md#live-result-on-the-mac).

**Offline comparison.** I ran the TockLauncher inbox operations with network access disabled. All 16 cases passed. The same two sample reminders were eligible with either a past delivery time or an empty schedule. Future reminders and previously read items stayed out of the list. In each combination I tried confirmation, cancellation, the first item disappearing during confirmation, and an unrelated item arriving during confirmation. The last case updated only the original pair. The new item stayed unread. These tests exercise the command. The live test helper has an additional check that stops the test if there are other unread items before confirmation.

**Recommendation.** Keep the selection that opened Actions, invalidate it when its query changes and reject any item that no longer matches uniquely. Preserve explicit confirmation and the check for unrelated unread items. A future live run should reuse only the two test reminders and verify both the inbox change and sign-out. Changing sign-in providers would leave the reminder check unresolved.

## Long-Running Checks

**Three hours idle.** With a simulated save error, the preferences dialog retained its draft, warning, enabled Save Preferences button and keyboard focus for three hours. Esc dismissed the dialog and returned focus to search.

**Extended keyboard session, incomplete.** The dark-mode run recorded 451 successful cycles over three hours and 45 minutes at 30-second intervals. The browser connection closed before final verification. The last recorded error occurred while disconnecting the test tools. The cause is unknown. I counted only the saved checkpoints. This run does not establish that the launcher can complete the full session at that pace.

**Two completed replays.** I repeated the sequence at one-second intervals in each appearance. Each replay completed 469 cycles and 938 searches. I held back the earlier reply on every cycle, let the newer results appear, then released the older request. Of the 469 outdated requests, 352 returned old data and 117 simulated errors. None replaced the new results. Each cycle verified End, ⌘K, Esc and Down Arrow, selection, focus and the link between the input and the active row. No command ran. Queries mixed scripts, accents, emoji and a long string. Result counts ranged from one to 50.

The median time from filling the new query to observing its first result was 4 ms in dark mode and 4 ms in light mode. The corresponding 95th percentiles were 6 ms and 6 ms. These times include browser automation with in-memory responses. They do not measure installed search speed. This test waits for the new results before pressing keys. Finding 1 covers what happens if you act **during** that wait.

## Limits and Unverified Behavior

These are offline browser observations using controlled examples. Native Electron focus, physical keyboard input, screen reader speech, system permissions, real extension execution and account changes were outside this audit. The trials still need checks for flicker, draft preservation and composition before a product change. The review does not approve a release.
