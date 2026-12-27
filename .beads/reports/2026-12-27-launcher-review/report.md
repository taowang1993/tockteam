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
