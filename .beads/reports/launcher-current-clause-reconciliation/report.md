# Current Clause Reconciliation

## November 22, 2026

**20 individual work items remain across 11 of 39 compatibility families.** The tracker lists 28 families as closed, 10 in progress and one open. Four items remain in Actions and four in the shared SDK and preferences. Forms has three and command launching has two. Menus, Detail, project coordination, coverage reconciliation, Paste, Finder selection and selected text each have one. The JSON ledger lists the issue IDs for each family.

The date action now meets its callback and renderer requirements. All 20 current tests passed. In the signed Mac app, **Pick a Date** returned full-day, timed and cleared values, preserved milliseconds, and sent no callback on **Cancel**. All 43 tracked processes exited after the app quit. The remaining date and release checks cover physical keyboard use, VoiceOver and the macOS system date popover. [SDK Tests](../../../tests/user-raycast-pick-date.test.ts) · [Renderer Tests](../../../tests/user-raycast-pick-date-renderer.test.ts) · [Installed Date Check](../2026-11-22-raycast-installed-date-controls/proof.json)

Two related records have closed. The user accepted the later process-status comparison while the original failing test was missing. The October project archive subsequently yielded the original test output. It shows the test failing before the fix and passing afterward. The same archive establishes that both application-read runs stopped more than two minutes before their deadlines, with all 8 and 15 tracked processes accounted for. Closing the child and then its parent reduced all unfinished records from 32 to 30 and individual work items from 22 to 21. [Process-Status Decision and Original Test](../2026-11-22-raycast-process-status-decision/proof.json) · [Application-Read Verification](../2026-11-22-raycast-application-read-transport/proof.json)

The SDK Toast item closed after a review of its three installed-app checks and a fresh run of all 120 Toast tests. Those checks verified both action callbacks, dismissal, expiry, and suppression in background and menu commands. The final release check still covers physical keyboard operation and VoiceOver announcements. [Toast Actions](../launcher-current-sdk-toast/report.md) · [Expiry](../launcher-current-sdk-toast-expiry/report.md) · [Menu Suppression](../launcher-current-sdk-toast-menu-suppression/report.md)

Source `43f921db` fixes form submission when a field has an error. An isolated extension verified that the submit callback waits for correction and that a failed attempt preserves the saved choice. Headless Chromium verified that focus returns to the invalid field and that a corrected retry sends exactly one action. All 315 focused tests and TypeScript passed. [Verification](../2026-11-22-raycast-form-submit-validation/proof.json) · [Focused Field Screenshot](../2026-11-22-raycast-form-submit-validation/form-validation.png)

Source `c38e0209` hides **Actions** when a Form has just one action and shows the primary keyboard shortcut on its button. Forms with no fields can use that shortcut, and a sibling Form cannot intercept it. All 326 focused tests and TypeScript passed. Chromium also confirmed that adding a second action makes it reachable with ⌘K, Down Arrow and Return. The first full run exposed an artwork test that expected only the extension-declared shortcut. Commit `99e10446` updated it to check both advertised shortcuts, and all 36 related tests passed. [Verification](../2026-11-22-raycast-form-primary-action/proof.json) · [Single Action](../2026-11-22-raycast-form-primary-action/single-form-action-mac-dark-1512x949@2.png) · [Second Action Selected](../2026-11-22-raycast-form-primary-action/multiple-form-actions-secondary-selected-mac-dark-1512x949@2.png)

The private arm64 Mac app at `444cb494` contains both Form fixes. Its full eligible suite recorded 7,532 passes, 49 skips and zero failures. The installed app delivered nine callbacks across Form.DatePicker and Action.PickDate, including a full-day result for `3 days`, a timed result for `tomorrow 10am`, and millisecond precision. Cancel preserved the callback count. The app quit normally, all 43 tracked processes retired, and the temporary app was removed. The four screenshots show intermediate editing states at 1512 × 949 CSS pixels and 2× scale. [Signed Package](../2026-11-22-raycast-form-macos-package/proof.json) · [Installed Date Check](../2026-11-22-raycast-installed-date-controls/proof.json)

The signed Mac build at `927eccc5` includes the combined keyboard and VoiceOver check. Its full eligible suite recorded 7,543 passes, 49 skips and zero failures. Two builds matched across 208 files, and staging preserved all 292,383 entries. The shipped main process file matched the build byte for byte. The source map stays in the build output. Physical keyboard operation and VoiceOver announcements await a hands-on session. [Keyboard Check Package](../2026-11-22-raycast-keyboard-macos-package/proof.json)

The first physical keyboard and VoiceOver session reached the installed Form. The Mac locked, and the 20-minute input window ended with all 15 interaction counters at zero. All 61 tracked processes stopped and the temporary app was removed. The physical checks remain open. [Keyboard Session Result](../2026-11-22-raycast-keyboard-operator-session/proof.json)

A cold restart exposed a saved-choice defect under Forms item `.8.3.5`. When an extension revision first rendered two keyed sibling Forms in reverse order, TockLauncher restored each Form’s dropdown value into the other Form. Reordering them within a running session had passed.

The signed Mac app at `80bb0c87` ran a search fallback without opening a command view. The extension received the exact query and a separate argument. The run verified that neither input appeared in Launcher history and that the fallback created no refresh record. Clause 90 now links that run alongside the view fallback. Physical input and native acceptance for the command-launch item remain open. [No-View Fallback](../launcher-current-no-view-recurrence/report.md)

The ledger tracks 131 clauses across 37 groups. It contains 117 evidence entries, with desktop-app evidence for 90 clauses and installed-app evidence for 83. The scope includes three explicit exclusions and six adjacent launcher controls.

The November 13 snapshot counted 13 unfinished families. Two have since closed. Extension commands can close their own launcher window, and the clipboard family covering clear and structured copies has met its criteria.

## November 13, 2026

The ledger now links the accepted allowed-source check at **14a8bcbb** and five retained proofs for Form, Preferences, application lookups, finite Action behaviors and native SVG images. It has **95 receipts, 131 clauses, 90 clauses with bounded Desktop evidence and 83 with bounded installed evidence**. All existing implementation, source anchors, Desktop/installed states and full-acceptance states remain unchanged. The ledger's earlier head and signed-package labels describe their original evidence; they are not relabeled as a whole app built from current source.

The allowed-source inventory selected **1,035 of 1,038 files**. The default child reported 7,146 passes and 49 skips. Exactly 27 separately gated cases passed and replaced their matching source/name skips once, yielding **7,173 distinct passes, 22 conditional/platform skips and zero failures/cancellations**. Both child trees retired. Separate success-only cleanup receipts retain the original wrappers' residue exits. Full nonincremental TypeScript passed. No accepted test or producer was replayed to reconcile this ledger. The three held paths remain explicit.

The five retained proofs are supplementary otherReceipts links:

- Form: six retained captures and the saved assessment of its successful CLI; the original outer failure remains intact.
- Preferences: three captures across two app sessions for the management editor; conservative process-exit flags remain false. Command-initiated preference opening and native picker operation are outside that proof.
- Application lookups: fixed suitable/default-handler comparisons. The candidate-specific file-handler reconciliation and inconclusive original direct-comparison flags are preserved; no universal role filter or application-opening claim is added.
- Actions: eight finite historical source-fixture acceptances, with their original simulated-effect limits. The no-simulation-closure requirements on .9.10 and .9.20 remain.
- Native SVG: 20 fixed cases and 80 AppKit image samples with the menu closed. ImageLike clauses110/111 remain partial; open-menu paint and cross-consumer fidelity are not established.

The numeric clause attachments are a reconciliation of the existing clause text with those finite behaviors. The original reports did not assign these numeric clause mappings. The five links do not change Desktop/installed receipt lists or promote any full-acceptance state. Exact reverse comparisons reproduce the prior ledger, and the independent mechanical audit matched all19 explicitly pinned evidence files.

The November 13 issue snapshot recorded **26 of 39 broad families closed, 12 in progress and one open: 13 remain**. The earlier 15-family tracker summary is retained verbatim in the tracker amendment; no issue status was changed by this reconciliation.

Scope remains **37 groups, 131 clauses, exactly three exclusions and six adjacent controls**. Full requirement acceptance and whole-goal completion remain false. Wider native operation, physical input, accessibility, provider and human acceptance remain open. The November 13 review identified zero new product defects.
