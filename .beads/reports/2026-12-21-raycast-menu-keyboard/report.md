# Mac Menu Actions

December 21, 2026 · `tockteam-qwzg.8.14.2` · [Run Record](proof.json) · [Acceptance Checklist](../2026-12-21-raycast-acceptance-review/report.md)

All four shortcuts ran their intended actions. VoiceOver identified the refreshed circle, submenu and selected action. **The spoken name reported for the circle was “Mac Menu”.** The full name exposed to macOS was **Mac Menu Actions**. Whether VoiceOver spoke the final word remains unverified.

## Physical Shortcuts

The operator used the Mac keyboard with [Menu Check](images/open.png) open on the extended iPad display. The [first menu](images/standard-menu.png) listed **Standard Action**, **Another Action** and **More Actions**. The launcher stayed hidden. Each of the first five menu openings produced one action and a different worker. The other four openings produced no actions.

| Check | Shortcut | Result | Evidence |
| --- | --- | --- | --- |
| H03 | ⌘K | **Standard Action** ran once on each of two openings. The operator confirmed using ⌘K at least once. | [First highlight](images/standard.png) · [Second highlight](images/standard-again.png) |
| H04 | ⌥⌘K | **Option Action** replaced **Standard Action** and ran once. | [Before Option](images/before-option.png) · [While held](images/option.png) |
| H05 | ⌃⇧J | **Another Action** ran once. | [Selected row](images/another.png) |
| H06 | ⌃⌘M | **Nested Action** ran once with the parent menu open. | [Parent before the shortcut](images/before-nested.png) · [Stored choice](proof.json) |

The first two openings ended about nine seconds apart. Both delivered **Standard Action** once. The two results came from separate openings. The [native handler](../../../src/user-raycast-menu-native.mm#L361) reports keyboard selections and primary clicks as `left-click`. The operator’s responses supply the keyboard evidence. The test did not record system keystrokes.

## H07 · VoiceOver

After the fourth distinct choice, [Menu Check](images/ready.png) became [a hollow circle](images/circle.png). The refreshed menu displayed **VoiceOver Check** at the bottom. The operator heard “More Actions” and “Nested Action”. The accessibility tree showed both rows selected while the submenu was open.

![More Actions expanded with Nested Action selected](images/nested.png)

[Open circle](images/circle-open.png) · [Refreshed menu](images/refreshed.png) · [Standard Action](images/focus-standard.png) · [Another Action](images/focus-another.png) · [More Actions](images/more.png) · [Closed circle](images/circle.png)

The operator heard “menu, 4 items” on opening the list and reported “Mac Menu” on hover. The five live accessibility snapshots all exposed **Mac Menu Actions** for the button and the popup. The button’s visible title was empty. VoiceOver was running during openings six through nine. The observer did not log a separate hover or record audio.

H07 covers identifying the refreshed control and the two nested names. We counted “Mac Menu” as identifying the refreshed circle in this test. This result makes no claim about word-for-word playback or why the reported wording was shorter. No new product defects were confirmed.

## Verification and Cleanup

- The locally signed arm64 build used `f550bd27`, TockTeam Desktop 0.1.14 and Electron 42.3.0. The TypeScript check and all 225 tests in 20 files passed. All 208 compiled outputs matched the [Launcher Search build](../2026-12-21-raycast-launcher-search/proof.json).
- An initial rehearsal read the serialized shortcut as an object. After correcting the test reader, the SDK rehearsal delivered all four choices and refreshed the icon. The live results above came from a separate run on the signed app.
- The observer captured 51 images of the test menu and button at 2×. This report includes 16 distinct images. The circle looked identical before opening and after closing. The expanded submenu and its parent were captured together at 738 × 234 pixels. One further capture failed as the last menu closed. Its opening and close were logged. The native menu used its actual dimensions on OpenDisplay — iPad.
- All five workers stopped. Disabling the extension removed the menu. The app exited normally with zero recorded errors. The signature passed verification again. The installation, profile and build were removed and link handlers stayed unchanged.

## Remaining Checks

The [pointer tests](../2026-12-19-raycast-mac-menu-actions/report.md), [native menu tests](../2026-12-21-raycast-mac-menu-actions/report.md) and [64-menu restore measurements](../2026-12-21-raycast-automatic-checks/report.md) cover the other parts of this item.

The operator opted out of further VoiceOver checks. **H08 · Session Toast** was the last planned listening check. It is **skipped** and does not count as a pass. No more listening sessions are scheduled.

The other hands-on checks are paused. Three cover the **Session Toast** keyboard actions and six cover **Mac Command Shortcuts**. The [original checklist](../2026-12-21-raycast-acceptance-review/review.json) therefore has 58 unverified checks and reviews, including the skipped check, nine paused checks and 48 release checks and reviews. The two external dependencies remain separate.
