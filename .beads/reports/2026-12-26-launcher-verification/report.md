# TockLauncher Compatibility Review

December 26, 2026 · [Reviewed source](https://github.com/taowang1993/tockteam/commit/dcbe23f5da1769af112eb5f614721ed7b3c98ce3) · [Results](results.json) · [Offline verifier](verify.py)

**Eight of nine keyboard and shortcut checks are verified.** The [six earlier passes](../2026-12-24-launcher-keyboard/report.md) and two matching signed Mac results leave one system banner to capture. The [72 observations](../2026-12-23-launcher-acceptance/review.json) now include 67 with evidence for their stated scope. All 27 installation records passed.

Eight tracker entries remain open under five parents. Several depend on the same final review. Of the five observations outside the verified count, H16 is the pending test, H08 was skipped by request, X01 lacks a diagnostic, X02 retains an account restriction and R06 awaits release approval.

## Confirmed Findings

I confirmed and corrected one reporting error. I found no new product defects.

1. **Low · Duplicate citation.** The [December 21](../2026-12-21-raycast-reconciliation/report.md) and [December 22](../2026-12-22-launcher-source/report.md) reports overstated the distinct link count by one. Clause 54 cites `e121` twice. The verifier compares both directions of the index and checks for 629 entries covering 628 distinct links. All 510 reference IDs still resolve to 508 locations. In the 21 changed files, 81 references moved with their original text. The [131 clauses](../2026-12-18-raycast-overnight/ledger.json), 37 groups and three exclusions are unchanged.

## What Blocks Closure

- **Global shortcuts** (`.10.4.5`). The owner approved matching signed Mac results for shortcut acceptance. H13 and H17 count once each. The restricted display tool still blocks keyboard focus, notifications and warning dialogs. Its original record is unchanged. H16 needs an actual macOS banner. H08, the VoiceOver check, remains skipped by request.
- **Selected text, Finder selection and Paste** (`.8.33`, `.8.34`, `.8.35`). Clause 81 covers actual results and permission failures. The earlier signed successes, later permission checks and controlled cancellation tests each cover part of that requirement. The issues also require final acceptance. The current Finder check stopped before a read. It established that consent would be needed.
- **Linear cleanup** (`.6.6`, X01). The [September 30 record](../2026-09-30-linear-readonly-ready-now.md) preserved the warning flag without the reason or child exit status. The [later HTTP 401](../2026-10-01-linear-readonly-cleanup-status.md) cannot establish the earlier cause. The provider restriction stays in force under X02. No account action is requested.
- **Coverage, final review and release** (`.8.4`, `.8.5`, `.7`). These share the outstanding native evidence and the coordinated source, build, Desktop, installed, notices and human review requirements in clauses 128–130. R06 remains withheld. No public release or universal compatibility claim is approved.

## Signed Mac Observations

- **H13.** In a separate hands-on run at `44ef8e2c`, Test Passphrase opened empty and focused three times. Esc and reload cleared the drafts before one successful submission. I verified 93 events and ten captures. The running arm64 app was ad hoc signed. The unused Intel slice of a helper was unsigned in that older build.
- **H16.** In a fresh ad hoc signed build at `dcbe23f5`, the registered callback ran once. macOS reported notification delivery as denied. One **Command Could Not Run** dialog appeared with an OK button. The **Check Shortcut Failure** panel belongs to the launcher. Neither proves that a system banner appeared.
- **H17.** The same deliberate failure also exercised the fallback. The warning closed on a timer. **Cancel** retained focus for 5.484 seconds and for another 5.638 seconds after switching to a temporary app and back. The captures confirm the focus ring. About 18 seconds after the ready signal, focus moved to the dialog. The original recorder required **Cancel** at keydown and left the dismissal unclassified. I checked the raw events separately against H17. One trusted Esc in the focused dialog returned to search in 113 ms without a retry or leftover error. The reason for the later focus change is unknown. The test generated no keystrokes. The launcher quit and released its shortcuts. The runner removed the test copy and profile.
- **Finder.** The [fix for larger selections](../2026-12-19-raycast-finder-budget/report.md) passed cancellation, late reply and fresh read checks with four and 24 files. Its native selection header still matches the reviewed source. The [public SDK](../2026-12-19-raycast-finder-sdk/report.md) later returned 24 and then four items in one session. The current permission check returned `-1744` (consent required). No request was sent to Finder and no user decision was observed.
- **Selected text and Paste.** A [separate signed run](../2026-12-20-raycast-installed-access-retry/report.md) preserved selected text and inserted the sample once. An [earlier refusal](../2026-12-20-raycast-mac-paste/report.md) occurred before Paste. The current ad hoc signed build refused selected text and Paste for a controlled target before any write. The test used a temporary target and left the clipboard and permissions unchanged.

## Automated Verification

- **Cancellation.** With a real extension worker and simulated native operations, 21 cases cleared, replaced or closed a pending selection. The new target reused the process ID with a different start time. All 63 old requests were rejected, all 21 new requests succeeded and only the 12 fresh Paste cases wrote to the simulated clipboard.
- **Paste.** The public API and Paste action gave the same outcomes for all 38 old and current policy pairs. Each policy allowed 16 insertions. The current one avoided eight late focus probes and two after cancellation.
- **Timing.** All 16 accelerated checkpoints passed. Two real-time runs passed the five-minute expiry check. A safety monitor stopped the planned 400-minute run after 229 minutes and 49 seconds. The trigger is unknown. All nine checkpoints through minute 180 passed. I ended the optional repeat after seven minutes to prioritize the live checks. Neither run proves the full planned duration. The test processes stopped and the temporary files were removed.
- **Package.** Restoring the package dependency layout reproduced all 208 files from the signed build inventory. Changing only the shared UI dependency location reproduced the differences in six Desktop bundles and their maps. The launcher files stayed identical. All 13 focused checks passed. The three bundled archives matched 877 files, 74 source checksums and 52 notice files. The launcher runtime contained 47 notice entries, including one supplemental notice. Licensing review remains open.

## Existing Source and Installation Results

The [six CI jobs](https://github.com/taowang1993/tockteam/actions/runs/51863240119) passed at `dcbe23f5`. The recorded local suite passed 7,926 tests with 48 skips and zero failures. Separate checks account for 45 skips. Three opt-in cases need model or translation services. The local run covered 237 of 250 named cases and focused runs covered the other 13. These counts overlap.

The [hosted installation run](https://github.com/taowang1993/tockteam/actions/runs/51842762906) tested `a365f6bd`. All 12 macOS, seven Windows and eight Linux records still validate. Only test files, evidence and reference documentation changed through `dcbe23f5`. This review verified existing installation records offline. It did not perform new installations.

## Replay

Run these commands from a checkout with local Git history and Node 24. The first verifies recorded measurements and local Git inputs. The second validates installation evidence against the current checkout. Private captures and machine-specific logs remain outside Git. The `physicalEscape` timeline records elapsed milliseconds from the ready signal, the event, the focused control and whether the relevant focus checks passed. `cancelSamplesMs` lists the times when Cancel held focus, relative to each phase.

```sh
python3 -IB .beads/reports/2026-12-26-launcher-verification/verify.py
node scripts/ueli/installed-evidence.mjs --release
```
