# Current TockLauncher Acceptance Handoff

All seven live-check groups use signed build 1bcea8cf and cover 13 of the 18 open items. Four staged launcher copies remain closed and unclaimed. Both owned external test receivers are present. Each live launch requires its existing fresh approval. The two iPad checks have separate test copies.

## Prepared Live Checks

| Check | Open Items | Setup | Remaining Verification |
| --- | ---: | --- | --- |
| iPad Date, Confirmation and Pickers | 4 | iPad with the Mac desktop visible | Check Calendar and Escape focus, confirmation return focus, and picker key routing. Carry forward the nine recorded choices and the VoiceOver result accepted by the user. [Evidence](../2026-12-05-raycast-current-ipad-standby/report.md) |
| iPad Native Menu | 1 | iPad with VoiceOver available | Check native menu keys, returned focus, spoken labels, and popup placement and readability. Carry forward the six October 29 steps, including file choice and Cancel. Popup capture requires its own approval. [Evidence](../2026-12-05-raycast-current-sidecar-menu/report.md) |
| Mac Preferences and Search Fallback | 3 | Mac with keyboard and VoiceOver | Check both command-owned preferences dialogs, Cancel and focus return, then choose the search fallback. Carry forward the file, folder, and app choices. [Evidence](../2026-12-05-raycast-current-mac-preferences/report.md) |
| Actions Search on an Extended Display | 1 | Usable extended display | Check physical action search and text composition, parent-search focus, and normal quit. [Evidence](../2026-12-05-raycast-actions-copy-before-approval/report.md) |
| Mac Command Links | 1 | Mac | Deliver the closed-app link, quit and clean up, and compare default handlers. Then verify the running-app test copy before requesting separate fresh approval. [Evidence](../2026-12-05-raycast-warm-command-link-copy-preparation/report.md) |
| Mac Finder Selection and Reveal | 1 | Mac with Finder available | Verify selected items and Reveal using the fixtures. Record any macOS Automation consent requirement. [Evidence](../2026-12-05-raycast-current-native-receiver-readiness/report.md) |
| Mac Selected Text and Paste | 2 | Mac with the owned receivers | Read the selected test phrase and verify Paste in the test document. The Paste scope includes clipboard replacement. A selection permission denial stops the runner before Paste. [Evidence](../2026-12-05-raycast-current-native-receiver-readiness/report.md) |

The command-link checks have a required order. The closed-app delivery, quit, cleanup, and handler comparison must pass before the running-app check proceeds. The running-app approval is tied to its verified test copy.

## Remaining Dependencies

- **Guarded Desktop shortcuts.** One item requires the connected Extended Display tool and its supported route for physical shortcuts and failure presentation. [Guarded Desktop Check](../2026-12-01-raycast-live-check-readiness/report.md)
- **Linear cleanup.** One item still lacks the original September warning cause and live provider revocation evidence. The signed runtime matches the eight passing offline checks. [Linear Evidence](../2026-12-05-raycast-current-linear-offline/report.md)
- **Compatibility reviews and release.** Three items require the remaining acceptance receipts and fresh hosted macOS, Windows, and Linux reports. The Linux bootstrap must produce the 66-asset baseline, then the full run must verify rollback. Actual Developer ID signing and Apple notarization remain pending. The two checked commits returned no workflow-dispatch runs. [Baseline](../2026-12-05-raycast-linux-baseline-eligibility/report.md) · [Hosted Readback](evidence/hosted-readback.json)

The pinned scope and item statuses are recorded in the [verification index](proof.json).
