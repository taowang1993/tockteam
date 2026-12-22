# Launcher Source and Screenshot Checks

December 22, 2026 · Local revision `88786886` · [Results](checks.json) · [Test Runs](runs.tsv) · [Skipped Tests](skips.json) · [Command Sessions](commands.json)

The launcher passed the local source checks. The [Desktop review](../2026-12-22-launcher-desktop/report.md) covers the quit, search and theme fixes. The results below describe the same product code. A signed installation and live account access are separate checks.

## Scope

- **Source suite** · TypeScript passed. The 1,109 test files produced 7,899 passes, 49 skips and no failures. Separate runs on the Mac passed 38 of those 49 skipped tests. Eight require Linux. The remaining three involve live translation, audio playback or model credentials. These counts overlap.
- **Compatibility** · All 250 named tests were found in 135 files. Their complete runs passed 1,928 tests. All 510 source and test references for 37 groups and 131 clauses were checked against 217 files. The 52 references that moved still point to their original text. The three existing exclusions remain in place.
- **Commands** · Nineteen controlled sessions used 142 files across nine reviewed builds. Nine commands started, seven follow-up sessions exercised actions and three commands stopped at the expected provider registration check. A changed digest was rejected before launch. All 20 worker groups stopped. The sessions used sample data and simulated effects.
- **Packaging** · All 54 checked files matched the previous inventory. The [archive review](../2026-12-22-launcher-package/report.md) still applies. The three archives and the independent 697-file Google Translate list match the earlier verification. The incorrect internal Google Translate list is still unresolved.

## Screenshot Comparison

The renderer ran 153 states in Light and Dark. All 306 images met the 3024 × 1898 size check at 2×, with no recorded runtime errors, broken images or empty groups. Against `cba61551`, 302 images matched byte for byte. I inspected the four differences in **UUID / GUID Generator**. The differences were confined to the generated values. The controls stayed in place.

The previous [gallery](../../../.agents/uiux/tocklauncher/tocklauncher.html) is an older baseline. Its comparison includes 16 differences. The [Desktop screenshots](../2026-12-22-launcher-desktop/review.html) show the changes in the app.

## Recheck the Evidence

Run this command from the repository root. It reads the recorded files and Git revisions without launching Desktop. Add `--ledger` to print the clause table.

```sh
python3 -IB .beads/reports/2026-12-22-launcher-recheck/verify.py
```
