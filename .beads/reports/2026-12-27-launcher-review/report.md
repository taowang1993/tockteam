# TockLauncher Compatibility Review

December 27, 2026 · Candidate `c206941f` · Imported evidence `08fb7903`

**Coverage and final review are complete for the measured scope. Release remains open.** The owner accepted the [feature limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) as written. That decision covers the two files identified in [coverage.json](coverage.json). It grants no release approval. No additional VoiceOver work or notification retry was requested.

## Coverage Decision

This updates the [earlier review](../2026-12-27-launcher-coverage/report.md) for `tockteam-qwzg.8.4`. The [inventory](../2026-12-27-launcher-coverage/coverage.json) accounts for 131 clauses in 37 groups. It classifies 121 as implemented within the cited scope, two as partial, three as excluded and five as acceptance checks. Of 798 paths compared with the [ownership record](../2026-12-27-launcher-coverage/ownership.json), five changed since `dcbe23f5`. All 510 citations still refer to unchanged files. The five changes concern the notices and installation checks.

The claim covers the measured Mac commands. Linear sign-in remains restricted. The credits disclose the reconstructed Kaomoji license text and an unspecified source revision for part of Google Translate. Documentation acceptance does not establish broader compatibility or legal clearance.

## Installed Evidence

The [installation jobs](https://github.com/taowang1993/tockteam/actions/runs/52084440870) passed on the candidate. The [package check](../../../scripts/launcher-packaged-smoke.mjs#L1137-L1139) compared the bundled notice with the source. The imported reports store the results of those comparisons.

| System | Records | Checks With Matching Notices |
| --- | ---: | --- |
| [macOS](../../../scripts/ueli/evidence/installed-macos.json) | 12 | Install and reinstall |
| [Windows](../../../scripts/ueli/evidence/installed-windows.json) | 7 | Portable install and reinstall |
| [Linux](../../../scripts/ueli/evidence/installed-linux.json) | 8 | AppImage, Debian install and reinstall |

All three jobs reported that their process trees stopped and temporary installations were removed. Windows and Linux retained their smoke report roots. Linux restored the previous Debian installation and its saved 0.6 setting. The Mac package used an ad hoc signature. Windows Control Panel was unavailable. The Windows and Linux checks establish packaging and installation behavior only.

[Candidate CI](https://github.com/taowang1993/tockteam/actions/runs/52084408578) and [evidence CI](https://github.com/taowang1993/tockteam/actions/runs/52090934608) each passed six jobs. The installation checker accepted all 27 records. The [earlier full Mac suite](../2026-12-27-launcher-coverage/report.md#source-checks-for-clause-128) ran at `1594c80c`. Only reports changed between that revision and the candidate. Three optional live-service tests remain unrun.

## Mac Build and Desktop Checks

The [local receipts](checks.json) cover the same candidate used for the installations.

- **Builds.** Two independent clean builds and both refreshes agreed within each layout. The root layout covered 260,296 paths and the Mac layout covered 256,499. The layouts differed in 12 client scripts and source maps. Each produced 208 files. I compared the 208 paths and digests after sorting the JSON keys because the two inventories list them in different orders. All four relocation checks passed, with 251 command wrappers and 1,506 references per run.
- **Baseline change.** Both initial comparisons with `a365f6bd` stopped because they expected the old credits. A second check compared the old and new notice files against their respective Git revisions and every other entry against its previous value. Only `.stage/dsh-runtime/THIRD_PARTY_NOTICES.md` changed, from 22,816 to 24,351 bytes. Both layouts contain the accepted notice. The original comparison failures remain recorded.
- **Desktop.** Three launches exited normally. The guard recorded 50 checkpoints and eight connections with no focus changes or Finder requests. Six writes used an in-memory test clipboard. All owned processes and temporary profiles were removed.
- **Commands.** The fresh signed application archive matched the [inspected Mac package](../2026-12-27-launcher-coverage/followup.json). I matched 150 packaged files and checked the [15 selected commands](../2026-12-27-launcher-coverage/observations.json) in five sessions across four sequential installations. All 12 expected refusals matched their requests. The French language preference persisted across restart. The reviewed extension examples used controlled data. No new Google translation request or provider sign-in was made.
- **Screenshots.** I reviewed the startup image and 15 command captures. The text of each command capture matched its corresponding earlier observation. The captures used dark mode with no skin at 1512 × 949 CSS pixels and 2× scale. The five command sessions had no page or console errors during interaction. Each recorded one incomplete response during shutdown, as in the [earlier review](../2026-12-24-launcher-desktop/report.md). All five stopped with no processes left over. The screenshots and raw traces remain private.

## Native Icon Observations

The [separate Electron check](icons.json) captured the two missing visual states for clauses 110 and 111 on the iPad. I inspected both native images and the larger confirmation capture. This check used a synthetic folder and document with the production menu and alert code from `c206941f`. The menu bridge, file icon helper and confirmation preload matched the [package inventory](../2026-12-27-launcher-coverage/builds.json) byte for byte. The fixture ran separately from the installed application. It did not use the clipboard.

- **Finder Menu Artwork.** The mint folder appeared to the left of the title in the open Mac menu. AppKit recorded one opening and one close. The [menu delegate](../../../src/user-raycast-menu-native.mm#L432-L437) was tracking during capture and stopped afterward. The 362 × 68 image contains 582 pixels matching the tint. All three menu images have the same digest.
- **Finder Artwork Confirmation.** The visible modal had focus and its parent did not. The folder, title, message and both buttons were fully visible. The source matched the dark folder icon. The 1040 × 776 native capture and the 3024 × 1898 review capture each contain 5,384 matching icon pixels. All nine review samples matched `#c0ffee`. **Dismiss Finder Artwork** returned a negative answer with no saved choice and closed the dialog.

I verified the three original PNG digests and compared the entire native confirmation with the center of the larger review capture. All 807,040 pixels matched, including transparency. The comparison starts at (992, 561) in the larger image and uses the original pixel scale. The two modal images agree even though the window was shorter than requested.

**All three live attempts exited with code 1.** These are visual observations only. The first attempt attached the debugger before the confirmation loaded. A hidden diagnostic traced a preload error to the empty initial document. Attaching after load avoided it. The second attempt expected 420 pixels of content height. The third recorded both sizes and dismissed the dialog before its outer-height assertion failed. The [requested size](../../../src/user-raycast-desktop-alert.ts#L48-L58) was 520 × 420. Electron reported 520 × 388 for both frame and content, consistent with the browser viewport and the native capture at 2×. The cause of the 32-pixel difference remains unverified.

The JavaScript listener recorded no transitions during the synchronous popup. The native [notification queue](../../../src/user-raycast-menu-native.mm#L351-L358) can combine pending updates. The observations establish the AppKit state only. The final interaction recorded no renderer errors. Electron logged service shutdown messages during teardown. All test processes stopped and the temporary profiles and builds were removed. The original logs and images remain private.

I reproduced the empty log in a separate windowless test with the production delegate, Node callback queue and [JavaScript listener](../../../src/user-raycast-desktop-menu.ts#L134-L148). The test supplied stand-ins for the menu and status item and called the delegate methods directly. When both ran before JavaScript got control, the queue delivered only the final closed state. The listener already considered the menu closed, so it forwarded nothing. When the first callback ran before closing, the listener forwarded both transitions in order. This explains how the synchronous test can miss the opening. The actual popup still has no JavaScript transition record.

## Native Copy Refusal

The [hosted Mac check](https://github.com/taowang1993/tockteam/actions/runs/52115257158/job/161147255812) passed on macOS 15.8.3, Apple silicon and Node 24.20.0. The [receipt](copy.json) records the result for clause 81. The [test revision](https://github.com/taowang1993/tockteam/commit/6482332eb887602cd484b91a1eb4be9cb05617fd) added four test files to `08fb7903`. The six recorded production files, including the [native writer](../../../src/user-raycast-clipboard-native.mm#L48-L72) and [publication check](../../../src/user-raycast-mac-clipboard.ts#L49-L61), match the reviewed candidate.

1. An unrestricted writer copied a random marker. A separate receiver read it back.
2. macOS denied the second writer access to the pasteboard service. The service lookup returned `BOOTSTRAP_NOT_PRIVILEGED` (1100), and the native Copy failed. The receiver still read the first marker.
3. An unrestricted writer then copied the second marker. The receiver read it back successfully.

The test used the production clipboard bridge in a windowless AppKit process on a disposable GitHub Mac. The restriction applied only to the second writer. This establishes a real OS refusal of Copy. It leaves Clear, privacy prompts and the installed Desktop UI outside this observation. The user's clipboard was untouched.

All seven supporting tests passed. The Mac job confirmed process retirement and temporary build removal. A [separate cleanup job](https://github.com/taowang1993/tockteam/actions/runs/52115257158/job/161147685993) deleted the temporary branch after matching its revision. I verified the branch was absent, preserved the job logs and test sources privately, and removed the local test branch. The public test commit and logs remain accessible through GitHub.

## Review Decision

**Zero new confirmed findings.** The earlier report records four prior fixes. The three outstanding native observations for this review now have evidence. The historical classifications for clauses 110 and 111, the nonzero icon runner exits and the measured window size discrepancy remain recorded.

Final review (`.8.5`) is complete for the measured scope. Release (`.7`) stays open. The [release requirements](../2026-12-27-launcher-coverage/report.md#release-requirements) still apply. Linear sign-in remains restricted, real provider cleanup remains unverified, and the owner has not approved a release or a broader compatibility claim.

## Verification

From the repository root with the source and evidence commits available locally, run the following checks.

```sh
python3 -IB .beads/reports/2026-12-27-launcher-review/verify.py
python3 -IB .beads/reports/2026-12-27-launcher-review/test_review.py
node scripts/ueli/installed-evidence.mjs --release
```

The following focused checks also passed on the review branch, covering 79 menu and alert tests and seven clipboard tests.

```sh
node --test tests/user-raycast-alert-document.test.ts tests/user-raycast-alert-desktop.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts
node --test --test-name-pattern='^clipboard (snapshots|requests|wire)|^the native clipboard loader' tests/user-raycast-clipboard-write-native.test.ts
```

At the separate test revision, `node --test tests/launcher-clipboard-refusal.test.mjs` verified the test controls and compilation. Only the hosted Mac ran `node scripts/launcher-clipboard-refusal.mjs` to exercise the real pasteboard.

The offline verifier checks saved evidence against Git. It cannot repeat an owner decision, a live Mac observation or a hosted installation. To compare the original captures locally, append `--captures "$CAPTURES"` to the first command with `CAPTURES` set to the private folder containing `menu.png`, `native-modal.png` and `modal.png`. This optional step uses ImageMagick 7 to read the two modal images.
