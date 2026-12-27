# TockLauncher Compatibility Review

December 26–27, 2026 · [Reviewed source](https://github.com/taowang1993/tockteam/commit/dcbe23f5da1769af112eb5f614721ed7b3c98ce3) · [Original results](results.json) · [Mac follow-up](followup.json) · [Earlier decisions](decisions.json) · [Selection decisions](selection-decisions.json) · [Offline verifier](verify.py)

**Three of the eight review items remain open.** The owner accepted Clipboard Paste, Selected Text, Finder Selection and notification delivery and waived the visible banner check for Global Shortcuts. The Linear cleanup investigation closed as inconclusive. The tracker also contains five parent records, counted separately.

The evidence count remains **67 of [72 observations](../2026-12-23-launcher-acceptance/review.json)**. Closing Clipboard Paste does not change that separate count. All 27 hosted installation records and the fresh local Desktop and Mac installation checks passed. Release approval remains withheld.

## Confirmed Findings

I confirmed and corrected one reporting error. I found no new product defects.

1. **Low · Duplicate citation.** The [December 21](../2026-12-21-raycast-reconciliation/report.md) and [December 22](../2026-12-22-launcher-source/report.md) reports overstated the distinct link count by one. Clause 54 cites `e121` twice. The verifier compares both directions of the index and checks for 629 entries covering 628 distinct links. All 510 reference IDs still resolve to 508 locations. In the 21 changed files, 81 references moved with their original text. The [131 clauses](../2026-12-18-raycast-overnight/ledger.json), 37 groups and three exclusions are unchanged.

## Owner Decisions

- **Selected Text** (`.8.33`, closed). The signed Mac check returned the selected sample without changing the document. A separate run verified refusal when Accessibility was unavailable.
- **Finder Selection** (`.8.34`, closed). The public SDK returned 24 items and then four. The cancellation check rejected late replies, and the isolated signed app confirmed that denial persisted after relaunch.
- **Clipboard Paste** (`.8.35`, closed). The owner accepted the [December 27 live check](clipboard-paste-live.json). The target document received the expected text in one paste after the focus deadline fix.
- **Global Shortcuts** (`.10.4.5`, closed). The [six earlier passes](../2026-12-24-launcher-keyboard/report.md) and two signed Mac results (H13 and H17) verify eight of the nine keyboard and shortcut checks. macOS recorded the notification and suppressed the popup during screen sharing. The owner accepted delivery and waived visual capture for H16. No keyboard retry is pending.
- **Linear Cleanup** (`.6.6`, closed as inconclusive). The [September 30 record](../2026-09-30-linear-readonly-ready-now.md) preserved the warning without its cause or the child process exit status. The [later HTTP 401](../2026-10-01-linear-readonly-cleanup-status.md) cannot establish the earlier cause. X01 stays inconclusive. Revocation remains unverified and the provider restriction stays in force under X02.
- **VoiceOver** (H08). The Session Toast announcement stays skipped at the owner's request.

## Three Remaining Items

1. **Coverage** (`.8.4`). Reconcile the supported behaviors, their source owners and the evidence for each.
2. **Final Review** (`.8.5`). Check the implementation and the Desktop and installed results together. Keep any gaps explicit.
3. **Release** (`.7`). Clauses 128–130 still require coordinated source, build, Desktop, installation, notices and human review. R06 remains withheld. No public release or universal compatibility claim is approved.

## Signed Mac Observations

- **H13.** In a separate hands-on run at `44ef8e2c`, Test Passphrase opened empty and focused three times. Esc and reload cleared the drafts before one successful submission. I verified 93 events and ten captures. The running arm64 app was ad hoc signed. The unused Intel slice of a helper was unsigned in that older build.
- **H16.** With notifications denied at `dcbe23f5`, the registered callback ran once and the **Command Could Not Run** fallback dialog appeared with an OK button. The **Check Shortcut Failure** panel belongs to the launcher.
- **H16 follow-up.** At `62b7f3b3`, the operator allowed notifications for **TockLauncher Banner Check**. The test invoked the registered callback once without a keystroke. macOS recorded **Command Could Not Run** once in notification history and suppressed the popup because the display was shared (`displayShared`). The history entry cleared on quit. The test captured no visible banner. The system-wide sharing setting stayed unchanged.
- **H17.** The same deliberate failure also exercised the fallback. The warning closed on a timer. **Cancel** retained focus for 5.484 seconds and for another 5.638 seconds after switching to a temporary app and back. The captures confirm the focus ring. About 18 seconds after the ready signal, focus moved to the dialog. The original recorder required **Cancel** at keydown and left the dismissal unclassified. I checked the raw events separately against H17. One trusted Esc in the focused dialog returned to search in 113 ms without a retry or leftover error. The reason for the later focus change is unknown. The test generated no keystrokes. The launcher quit and released its shortcuts. The runner removed the test copy and profile.
- **Finder.** The [fix for larger selections](../2026-12-19-raycast-finder-budget/report.md) passed cancellation, late reply and fresh read checks with four and 24 files. Its native selection header still matches the reviewed source. The [public SDK](../2026-12-19-raycast-finder-sdk/report.md) later returned 24 and then four items in one session. The original permission check returned `-1744` (consent required) before any request to Finder.
- **Selected text and Paste.** A [separate signed run](../2026-12-20-raycast-installed-access-retry/report.md) preserved selected text and inserted the sample once. An [earlier refusal](../2026-12-20-raycast-mac-paste/report.md) occurred before Paste. The earlier December 26 ad hoc signed build refused selected text and Paste for a controlled target before any write. The test used a temporary target and left the clipboard and permissions unchanged.

### December 27 Live Paste

**[Clipboard Paste passed](clipboard-paste-live.json) on the fresh signed Mac build at `3e7be110`.** All 208 outputs matched the December 26 build. Both architectures of the native components passed signature verification. The live check ran on Apple silicon with the iPad as an extended display.

Seven checks found no access. The eighth confirmed access to both commands. The operator clicked **Run Check** at 9:13:32 AM (UTC+08:00), and the ninth check confirmed access again before any input.

The first test document retained its contents and selection. The launcher showed **External Selected Text Matched**. The second document started empty and received exactly `TockLauncher External Paste Check Complete 李` in one paste. The test replaced the clipboard with the sample. It did not save or restore the previous contents.

The launcher hid after Paste. The receiving document confirmed the insertion. Six private screenshots show both ready states and the selection result at 750 × 475 and 1512 × 949 CSS pixels at 2×. No runtime errors or failed requests were recorded. All test processes exited. Cleanup removed both documents, the test profile, the installed copy and the disposable build.

### December 26 Access Checks

**The [fresh signed Mac check](clipboard-paste.json) stopped before input.** After the change to the focus deadline in `c84ec4ee`, I built `ada06adc` for Apple silicon. All 208 outputs matched the previous build. The private installation matched its source, and both native architectures passed signature checks. The test app ran on the extended iPad display.

The first live run reported missing access on all 14 checks. The next signed copy also reported that neither selection nor Paste had access. I stopped waiting when the operator left. Neither run reached **Run Check**, opened the sample documents, read a selection, or attempted a paste. The runner left permissions and the clipboard unchanged.

The 199 focused tests, 16 receiver tests and ten driver checks passed. They include cancellation before the next focus query and a single simulated commit to the original target. Two earlier preparation attempts stopped before launch because the private runner misread the signature format and rejected its updated filename. I fixed both checks and verified the runner rejected mismatched inputs. The runner retired its processes and removed all temporary copies, profiles and builds.

The [December 20 check](../2026-12-20-raycast-installed-access-retry/report.md) inserted the sample once on `aa24c36b`. That build predates the change to the focus deadline.

### Isolated Paste Checks

The [native Paste test](paste-dispatch.json) passed 62 direct cases. The public calls to `Clipboard.paste` and `Action.Paste` each matched the same 39 scenarios from that set. The test compiled the launcher's actual target validation and dispatch code for Apple silicon and Intel and ran the Apple silicon build. It simulated the Mac services, receiver and clipboard. No system input was sent.

Each route accepted a normal paste, a delayed activation and a successful retry. In ten cases per route, the target or permission changed or the command was canceled after the sample reached the simulated clipboard. The launcher stopped before sending the paste and reported failure. **A failed paste can still replace the clipboard.** In both simulated input exceptions the dispatcher attempted key release. All 78 worker groups stopped and their test directories were removed.

### Finder Permission Follow-Up

At `d9b32484`, [TockLauncher Finder Check](finder-grant.json) used the launcher's native permission and selection code under a separate app identity. macOS returned `-1744` before the prompt and `0` after the operator chose **Allow**. The same signed executable confirmed the grant on relaunch without prompting. A test function blocked the one attempted read before it could reach Finder. The check sent no Finder events and read no selections.

**The [live denial retry](finder-denial.json) passed.** The test app was missing from **Automation**. At `3647fefd`, the first reset attempt could not find the app in temporary storage. The runner registered a verified copy under Applications, confirmed a single matching app and reset only its AppleEvents permission with the operator's approval. The executable matched the one that received the grant.

After one prompt, macOS returned `-1743` (access denied). The selection reader reported a permission error twice after denial and again after relaunch without another prompt. The test never reached the send function. It read no Finder selections and left **TockTeam Desktop** permissions unchanged. The runner stopped the test processes and removed all temporary copies and builds.

All 61 Finder tests and 78 selected-text and Paste tests passed. Three additional checks replayed the actual retry responses. The access menu selected **Finder Access Is Off** in English and **访达访问权限已关闭** in Chinese. The SDK reported permission errors, then accepted an empty selection and a sample file in the same view. The recovery reads used sample data. This separate check carries no release approval.

## Automated Verification

- **Cancellation.** With a real extension worker and simulated native operations, 21 cases cleared, replaced or closed a pending selection. The new target reused the process ID with a different start time. All 63 old requests were rejected, all 21 new requests succeeded and only the 12 fresh Paste cases wrote to the simulated clipboard.
- **Paste.** The public API and Paste action gave the same outcomes for all 38 old and current policy pairs. Each policy allowed 16 insertions. The current one avoided eight late focus probes and two after cancellation.
- **Earlier timing runs.** All 16 accelerated checkpoints passed. Two real-time runs passed the five-minute expiry check. A safety monitor stopped the planned 400-minute run after 229 minutes and 49 seconds. The trigger is unknown. All nine checkpoints through minute 180 passed. I ended the optional repeat after seven minutes to prioritize the live checks. Neither run proves the full planned duration. The test processes stopped and the temporary files were removed.
- **Package.** Restoring the package dependency layout reproduced all 208 files from the signed build inventory. Changing only the shared UI dependency location reproduced the differences in six Desktop bundles and their maps. The launcher files stayed identical. All 13 focused checks passed. The three bundled archives matched 877 files, 74 source checksums and 52 notice files. The launcher runtime contained 47 notice entries, including one supplemental notice. Licensing review remains open.

### December 27 Overnight Checks

The [overnight record](overnight.json) covers isolated launcher code. The timers used real elapsed time. The tests simulated clipboard writes, target changes, keyboard events and notifications. Both test processes exited normally and their temporary directories were removed.

- **Shortcuts.** The repeat completed 400 minutes. All 16 checkpoints matched the accelerated run, including the first nine reached before the earlier interruption. Five late failures were ignored. Six focus checks returned to **Cancel**. The test ended with search focused, one valid submission and no history writes.
- **Paste.** The 495-minute run passed 14 checkpoints. It rejected 118 stale requests, denied all 811 attempts to reuse callbacks and released all 100 prepared items and 100 target handles. Quit waited for the last pending preparation.
- **Concurrent Copy and Paste.** All 720 combinations matched the expected outcome across 60 event orders, four ways to revoke a request and three preparation outcomes. In 160 cases Paste stopped after activation began. All 960 acquired items and 720 target handles were released.
- **Permission checks.** Of 25 simulated scenarios, 13 stopped before the prompt and seven stopped at or after it. Five reached the point where the test could proceed. Highlighting the app without granting access left the check blocked.

## Mac Build and Installation

Only review files changed between `dcbe23f5` and `62b7f3b3`. The signed control, Desktop build and installation build matched across all 208 compiled files. The separate banner check used a test entry point and an observer. Its comparison with the control found 3,895 identical entries and unchanged notification handlers. All 18 simulated cases passed separately. The packaged Mac apps used ad hoc signatures for local testing. Public signing and notarization remain outside this check.

- **Desktop.** All three app launches exited normally. The run passed 43 checkpoints covering search, actions, reload, settings, second-instance handling and quit. The isolated test prevented focus changes and blocked Finder actions. Visual review of the 3024 × 1898 startup capture confirmed that **Choose a Workspace**, **Choose Folder** and **Skip** fit without clipping. This capture covers startup only.
- **Installation.** On Apple silicon, the installed launcher opened and closed **Base64 Conversion Tool**. A second launch toggled the existing window and left a single app running. A reinstall retained the search setting of 0.6. A deliberate validation failure restored the previous application archive, which matched the signed control. The runner stopped the test processes and removed the temporary installations, profiles and builds.
- **Package contents.** All 150 files selected from the build matched both before and after reinstall. The application archive contained 77 of them and the other 73 shipped alongside it. All 66 launcher assets matched. The installed Google Translate, Kaomoji Search and Can I Use archives matched the pinned files in Git.
- **Notices.** I verified 51 installed files. The packed license, third-party notices and image provenance matched Git. The installed inventory matched all 47 package versions in the lockfile. Of the 47 dependency notices, 46 matched their original license files byte for byte. `@nodable/entities` has no standalone license file. Its clearly labeled supplemental MIT text matched the text used by the build. This verifies file contents. Licensing approval remains open.

The [December 24 command runs](../2026-12-24-launcher-desktop/report.md) covered three bundled commands and 12 commands from nine reviewed builds. All three bundled packages still match. The bundled Google Translate package and the separately reviewed version have distinct hashes. Of the 150 files compared across the two Mac installations, 143 matched. The launcher, its source map, the main process bundle and four native binaries changed. The 15 command results apply to the December 24 build.

## Existing Source and Installation Results

The [six CI jobs](https://github.com/taowang1993/tockteam/actions/runs/51863240119) passed at `dcbe23f5`. The recorded local suite passed 7,926 tests with 48 skips and zero failures. Separate checks account for 45 skips. Three opt-in cases need model or translation services. The local run covered 237 of 250 named cases and focused runs covered the other 13. These counts overlap.

The [hosted installation run](https://github.com/taowang1993/tockteam/actions/runs/51842762906) tested `a365f6bd`. All 12 macOS, seven Windows and eight Linux records still validate. Only tests, evidence and reference documentation changed through `62b7f3b3`. All three hosted reinstall records show the same value written and restored (0.6). The local Mac test is separate from these records. Windows and Linux were verified from their existing reports.

## Replay

Run these commands from a checkout with local Git history and Node 24. The first verifies recorded measurements and local Git inputs. The second validates installation evidence against the current checkout. Private captures and machine-specific logs remain outside Git. The [Mac follow-up](followup.json) lists each dependency by name, version, notice filename, original filename (null for the supplement) and installed SHA-256. The verifier rebuilds the notice inventory and the expected list of 150 packaged files, then compares their hashes with the installation record. The `physicalEscape` timeline records elapsed milliseconds from the ready signal, the event, the focused control and whether the relevant focus checks passed. `cancelSamplesMs` lists the times when Cancel held focus, relative to each phase.

```sh
python3 -IB .beads/reports/2026-12-26-launcher-verification/verify.py
node scripts/ueli/installed-evidence.mjs --release
```
