# TockLauncher Compatibility Review

December 27, 2026 · Candidate `c206941f` · Imported evidence `08fb7903`

**Coverage is closed. Final review and release remain open.** The owner accepted the [feature limits](../../../.agents/references/tocklauncher.md#bundled-trusted-compatibility-features) and [credits](../../../THIRD_PARTY_NOTICES.md#bundled-raycast-commands) as written. That decision covers the two files identified in [coverage.json](coverage.json). It grants no release approval. No additional VoiceOver work or notification retry was requested.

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

## Findings and Remaining Checks

**Zero new confirmed findings.** The earlier report records the four prior fixes. Three observations remain unverified.

- Clause 81 requires an actual macOS refusal of Copy or Clear. The [native writer](../../../src/user-raycast-clipboard-native.mm#L48-L72) clears the general clipboard before writing. The prior policy, simulated and Accessibility refusals do not exercise this case. Use a disposable Mac session for that test.
- Clauses 110 and 111 still need observations of icons in an open native menu and a full modal confirmation. The [existing checks](../../../scripts/raycast-owned-finder-presentations-proof-scene.mjs) inspect the attached menu item and a nonmodal window.

Final review (`.8.5`) and release (`.7`) retain those requirements. Release also requires resolving the compatibility and sign-in prerequisites and obtaining the owner's release decision. The sign-in restriction is unchanged.

## Verification

From the repository root with both commits available locally, run the following checks.

```sh
python3 -IB .beads/reports/2026-12-27-launcher-review/verify.py
python3 -IB .beads/reports/2026-12-27-launcher-review/test_review.py
node scripts/ueli/installed-evidence.mjs --release
```

The offline verifier checks saved evidence against Git. It cannot repeat an owner decision, a live Mac observation or a hosted installation.
