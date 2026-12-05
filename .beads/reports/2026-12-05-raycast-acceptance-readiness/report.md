# TockLauncher Acceptance Readiness

The Mac Preferences and Search Fallback check is ready again. Its previous profile receipt was missing. A fresh private profile passed all six fixture checks across 92 paths with signed build 29422c83. The prepared app was reused and remains closed and unclaimed. The file-only runner refused a launch without an interactive terminal. Earlier file, folder and app choices carry forward.

The first recovery attempt used a directory outside the fixture’s required namespace and stopped during file preparation. Both processes retired and the partial profile and scratch directory were removed. The second attempt used the existing fixture namespace. All four observed processes retired and the new profile is retained for the live check. [Recovery Evidence](proof.json)

## Remaining Checks

The 18 open leaf items can be scheduled by the setup they need. Each physical session keeps its existing permission requirements. The iPad date and menu checks use separate disposable apps. The current date, confirmation and picker app and the native menu app are both closed and unclaimed.

| Check | Open Items | Verified Build and Evidence | Still Needed |
| --- | ---: | --- | --- |
| iPad Date, Confirmation and Pickers | 4 | e52fc640 · da1ea6f4 / e18abde1 / 91a70d4a | Physical Calendar and Escape focus, confirmation and picker key routing. Carry forward the recorded choices and dates and the user-accepted VoiceOver result. |
| iPad Native Menu | 1 | 29422c83 · 5e36ba50 | Menu key routing, focus return, spoken labels and live popup placement. Carry forward the six accepted interactions. |
| Mac Preferences and Search Fallback | 3 | 29422c83 · recovered profile in this report | One combined keyboard and VoiceOver session for both command-owned dialogs, the editor’s Cancel focus and fallback choice. Carry forward the file, folder and app selections. |
| Mac Actions Search | 1 | 6e3f2cbf · b8ddcae9 | Physical keyboard acceptance, including composition and return to the parent search. The older iPad setup predates the Actions composition fix. |
| Mac Command Links | 1 | 29422c83 · abd080ca | Deliver the closed-app link, record cleanup and compare handlers. A verified cold receipt and matching handlers enable the separate running-app check. |
| Mac Native Integrations | 3 | e52fc640 · ac10815d / e6d7cd31 / 0cd76995 | Verify Finder selection and Reveal, and use an owned receiver for selected text and Paste. Earlier permission queries returned Accessibility denial or Finder consent required. |
| Guarded Desktop Shortcuts | 1 | ca191eed · 031f38bf / 53f93dc8 | The Extended Display tool connection and a guarded route for physical shortcut registration, error presentation, and focus. |
| Linear Cleanup | 1 | c6c4b2d3 · d767cf59 / 5c8ca8d0 | The original September warning has no retained cause. Live revocation and any authorized provider audit record remain open. |
| Compatibility Reviews and Release | 3 | d7d9d15f · 9260a05e / 2e4bf836 | Reconcile the remaining acceptance receipts against the pinned scope and finish the coordinated release, including Developer ID signing and Apple notarization on an authorized runner. |

The current Mac candidate d7d9d15f passed 7,697 source checks, two matching 208-output builds, offline staging, 51 notice checks and all 15 controlled installed commands. The earlier iPad and Mac operator copies keep their own version pins. [Current Source and Build](../2026-12-05-raycast-artwork-release/report.md) · [Installed Matrix](../2026-12-05-raycast-artwork-installed-matrix/report.md)
