# TockLauncher Compatibility Decision

December 23, 2026 · [Reviewed Code](https://github.com/taowang1993/tockteam/commit/19cd44d79ae9cd00b3b911bf81558f6c75dd7135) · [Decisions and Evidence](review.json)

**Release approval is withheld.** Three parent items closed. The tracker went from 17 open entries to 14, including one blocked investigation. Nine of the [original 13 items](../2026-12-21-raycast-acceptance-review/report.md) remain open. The three closures are outside that fixed list. No operator action or new sign-in is requested.

## Closures

The tracker prefix is `tockteam-qwzg`. Each closure was read back after checking the component’s requirements and all its descendants.

- **Form editing (`.8.3`)** · All 17 direct children closed. The [first-party controls](../2026-10-01-raycast-basic-form-editing/README.md) and [signed editing run](../launcher-current-form-editing/report.md) cover typed submission, validation, stale events, draft and caret preservation, reset and focus. I verified four original 3024 × 1898 captures at 2× and the [native picker records](../2026-11-20-raycast-file-picker-reconciliation.md). The [date check](../2026-12-20-raycast-keyboard-voiceover/report.md) verified navigation, speech and Escape without a change or submit.
- **Launching installed commands (`.8.13`)** · All 16 direct children closed. [Same-extension launches](../2026-10-17-raycast-command-owner.md) and [two separate installations](../launcher-installed-selection-main-display/report.md) cover target identity, fresh consent, refusal, retry and storage isolation. All 42 recorded files matched. The latter run simulated consent replies and verified process retirement. [Signed search](../2026-12-21-raycast-launcher-search/report.md) and [targeted command links](https://github.com/taowang1993/tockteam/blob/7cc9241cce3b4401ec9aed15fa0b2ed41de46cb6/.beads/reports/2026-12-15-raycast-mac-command-links/report.md) have separate evidence. System-wide default URL routing remains unverified.
- **Menu activation and refresh (`.8.14`)** · All 16 direct children closed. Signed tests covered [inert installation](https://github.com/taowang1993/tockteam/blob/3446cf5fc84987b58f69b87ff4d1d1bec0ad6788/.beads/reports/2026-11-24-raycast-installed-menu-review-controls/report.md), [sequential refresh and quit](https://github.com/taowang1993/tockteam/blob/3446cf5fc84987b58f69b87ff4d1d1bec0ad6788/.beads/reports/2026-12-01-raycast-current-scheduled-menu-startup/report.md), [scheduled commands](../launcher-current-no-view-recurrence/report.md), [pointer actions](../2026-12-19-raycast-mac-menu-actions/report.md), [keyboard actions](../2026-12-21-raycast-menu-keyboard/report.md) and [64-button restoration](../2026-12-21-raycast-automatic-checks/report.md). The [960 recovery cases](../2026-12-19-raycast-menu-recovery/report.md) ran twice with simulated menu handles. Global shortcuts have their own open item.

## Decision on the 72 Entries

| Disposition | Count | Evidence |
| --- | ---: | --- |
| Evidence within the tested scope | 59 | H01–07, A01–05, C01–15, I01–27 and R01–05. These include earlier builds and expected refusals. |
| Physical keyboard checks paused | 9 | H09–11 cover the two Session Toast actions and focus after dismissal. H12–17 cover [global shortcuts](../2026-12-19-raycast-mac-shortcuts/report.md). The required display tool was unavailable. |
| VoiceOver skipped | 1 | H08 covers the Session Toast announcement. Skipped at the operator’s request. |
| Historical evidence missing | 1 | X01 needs the [September 30 Linear cleanup diagnostic](../2026-12-18-raycast-overnight/report.md). A new sign-in cannot recover it. |
| Provider restriction retained | 1 | X02 permits retaining the documented limitation. No authenticated functionality is claimed. |
| Review completed with approval withheld | 1 | R06 records the decision. The compatibility goal remains open. |

The last two rows record decisions. Neither counts as a passing test. The 11 paused, skipped or blocked observations do not count the work needed to bring earlier evidence onto the same build.

## Evidence Checked

- **Source** · [All six CI jobs](https://github.com/taowang1993/tockteam/actions/runs/51243803482) passed on `19cd44d7` after an Intel Mac retry. The Mac suite passed 7,905 tests with 48 skips. Type checking passed. I matched 237 named cases to that run. A separate run in a disposable source copy passed 158 tests in nine files, including the other 13 named cases. The runs overlap. Together they cover all 250 names in 135 files.
- **Coverage** · The [ledger](../2026-12-18-raycast-overnight/ledger.json) still has 37 groups and 131 clauses. Implementation evidence covers 123 clauses in their recorded scope, including [artwork](../2026-12-21-raycast-automatic-checks/report.md). Three exclusions and five acceptance clauses remain distinct. All 629 links to 510 references resolved. Against the [December 18 index](../2026-12-18-raycast-overnight/compatibility.json), 17 of 217 files changed and 57 references moved. The data file records the changes, hashes, source commits and 34 linked issue statuses.
- **Packaging** · The [Translate correction](https://github.com/taowang1993/tockteam/commit/c993cc9acff8714b2d820c6512c7aae87fe05b9d) changed the checksum list while preserving all 696 other files. All 877 checksum entries and 74 source checks across the three bundled archives matched. Notices, command names, licensing and the prior [33-package dependency audit](../2026-12-22-launcher-package/report.md) agree. The earlier discrepancy is resolved.
- **Installation** · The [hosted run](https://github.com/taowang1993/tockteam/actions/runs/51225434970) passed 12 macOS, seven Windows and eight Linux checks on `c993cc9a`. All 208 output files matched the review build. The changes through `19cd44d7` affected tests, documentation and recorded evidence. Both installation audits passed. Each platform confirmed removal of temporary installations and process exit. Windows and Linux retained upload folders at reporting time. Later removal of those folders is unverified.

## Why the Remaining Items Stay Open

**Nine original items remain.** Four have already closed for SDK data and feedback, typed dates, Launcher Search and Mac menu actions. Five higher-level items also remain open for the overall plan, authorization, compatibility, launcher controls and global shortcuts.

- **Release evidence, coverage and final acceptance (`.7`, `.8.4`, `.8.5`)** · The source reconciliation is complete. The coverage item explicitly retains the scope until required proof is present, including shared clause 130. [Repeat staging](../2026-12-23-launcher-review/report.md), [Desktop](../2026-12-22-launcher-desktop/report.md) and the [15 signed Mac command cases](../2026-12-22-launcher-mac/report.md) span different versions. The signed bundled Google Translate case C02 used `7a27b1a7`. The corrected package `5445d02e` passed the fixed-input test. A coordinated run on that package is still needed. C05 and C11 use a separate reviewed build. C12–14 verified the expected refusal for Notion, Slack and Spotify.
- **Actions (`.8.9`)** · The [file opens](../2026-12-20-raycast-file-actions/report.md) and [default viewer, foreground identity and cancellation](../2026-12-21-raycast-automatic-checks/report.md) passed. The latter used a separate dispatcher. The written criteria require the current Desktop flow and installed action matrix together.
- **Selected text, Finder and paste (`.8.33`, `.8.34`, `.8.35`)** · The [selected-text read and single insertion](../2026-12-20-raycast-installed-access-retry/report.md) and [24 then four Finder items](../2026-12-19-raycast-finder-sdk/report.md) remain verified. These items explicitly require full acceptance. Prior permission refusals stay separate. No repeat is requested.
- **Global shortcuts and Linear (`.10.4.5`, `.6.6`)** · H12–17 and X01 remain as listed above. The [provider limits](../../../.agents/references/tocklauncher.md), native permission requirements under clause 81 and the three agreed exclusions remain in force.

## Confirmed Findings and Limits

**Zero new product defects were confirmed.** The earlier Intel timeout remains unexplained. The checks used local test signatures. This review opened no app, accessed no account and changed no permissions. The temporary build and test directories from this review were removed, including two preliminary runs stopped by incorrect expectations in the review scripts about catalog wording and when test directories are removed.

## Offline Verification

From the repository root with the recorded Git history available, these commands validate the saved decisions, source links, package inventories and installation records. They do not replay the Mac sessions or contact providers.

```sh
python3 -IB .beads/reports/2026-12-23-launcher-acceptance/verify.py
node scripts/ueli/installed-evidence.mjs --release
```
