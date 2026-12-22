# TockLauncher Source and CI Review

December 22, 2026 · [Tested revision](https://github.com/taowang1993/tockteam/commit/2b940000fbb506518c98934fecd8a3e1dceb3fe0) · [Compatibility index](../2026-12-18-raycast-overnight/compatibility.json) · [Signed Mac screenshots](../2026-12-22-launcher-signed-ui/report.md)

The Mac suite passed 7,892 tests and skipped 49. Separate runs covered 46 of those skips. The [records](checks.json) include both reproductions, every corrected run and the controls. The two commits after the signed UI review change tests only. All 208 files in a fresh build with the packaged dependencies matched the signed review build.

## Confirmed Findings

**Three confirmed findings.** One existing package discrepancy remains open. Both timing defects in the CI tests are fixed.

1. **Medium · Google Translate still ships an inaccurate file list.** The [earlier package review](../2026-12-22-launcher-package/report.md) found that `SHA256SUMS` inside `plugins/trusted-raycast/vendor/google-translate.tar` reports incorrect or missing files. The archive is byte-identical to the [initial repository snapshot](https://github.com/taowang1993/tockteam/commit/10379259ed57c0150ff8c550c5945e81e449902d). I compared all 55 React, react-reconciler and scheduler files across Translate, Kaomoji Search and Can I Use. Every path and byte matched, including 17 files that the Translate list flags incorrectly. Can I Use also records the Translate archive digest in its provenance. Repairing the internal list would change that digest and require a coordinated review. **R04 remains open.**
2. **Medium · A fast permission probe could break the test pipe.** The [first Mac run](https://github.com/taowang1993/tockteam/actions/runs/50937249890) failed with `EPIPE` in [tests/user-raycast-applications-build.test.ts](../../../tests/user-raycast-applications-build.test.ts). A standalone helper could exit before the parent wrote an empty string. A 280 ms delay reproduced the failure twice. [946ae78d](https://github.com/taowang1993/tockteam/commit/946ae78d5f1028b2ecd939da366b32f3f8f25cbe) closes empty input without sending a chunk and preserves the request when present. Three delayed runs and the hosted Apple silicon job passed.
3. **Medium · A menu assertion could read an unfinished result.** The [next Linux run](https://github.com/taowang1993/tockteam/actions/runs/50943096623) read an empty file in [tests/user-raycast-window-child.test.ts](../../../tests/user-raycast-window-child.test.ts). The menu command had correctly refused the request and left the native provider untouched. Pausing a write for 180 ms reproduced the false failure twice. [2b940000](https://github.com/taowang1993/tockteam/commit/2b940000fbb506518c98934fecd8a3e1dceb3fe0) writes a sibling file and renames it after the write finishes. Delays of 175, 290 and 670 ms passed. Both an empty result and an unexpected success still failed the assertion. [Linux passed](https://github.com/taowang1993/tockteam/actions/runs/50950095323/job/157287065489).

Neither repair changed a production deadline, permission rule or expected result. The [Intel Mac checkout](https://github.com/taowang1993/tockteam/actions/runs/50950095323/job/157287065610) lost network access while fetching a submodule. It stopped before testing. GitHub retried that job at the same revision.

## What Ran

- **R01** · The complete Mac run and TypeScript passed. [Skip reconciliation](skips.json) matches 38 Mac skips to supplemental Mac runs and eight to the original successful Linux job. Live translation, speech playback and a test using two model tasks remain unrun on this revision. The [previous translation result](../2026-12-22-launcher-stability/report.md) belongs to its original build.
- **R05** · All 250 named compatibility tests passed. The [135 files](runs.tsv) contained 1,928 passes and one optional skip, which passed separately. The 217 indexed files still cover 37 groups, 131 clauses, 510 reference IDs and 629 clause links. All 48 relocated references point to their original text. Historical screenshots and manual results remain attached to their original revisions.
- **Additional checks** · All 44 optional checks passed, including the 305-second idle interval. Another 21 packaging, 26 bundled and one configured preview check passed. These runs overlap the other totals.
- **Controlled commands** · [Nineteen sessions](commands.json) used nine reviewed builds and 142 verified files. A deliberately altered digest was rejected before launch. Nine commands started and seven follow-up action sessions passed. Notion, Slack and Spotify correctly stopped because provider registration was unavailable. All 20 worker groups exited. Sample data and simulated effects limit these results to the controlled environment.
- **R04** · All 54 package files and all 74 source checks in the three archives matched. The [independent Google Translate index](../2026-12-22-launcher-package/google-translate.sha256) reproduced all 697 file hashes.

An earlier local run stopped when macOS SecurityAgent appeared. The cause was undetermined. No Keychain interaction took place. All seven process groups stopped, and the temporary directories were removed. The complete retry tracked 1,089 process IDs and found no remaining test processes. The first optional run passed its tests but compared the revision against the wrapper’s script text in the final check. A repeat with the corrected comparison passed, including cleanup.

## Verification

Use Node 24.20.0 with the [CI setup](../2026-12-21-launcher-ci/report.md#commands) at the tested revision. The paired command passed all nine tests. The offline report reader verifies the source links, command digests, skips and archive contents. It rejected changed copies of all four data files. Its `--logs` option also checks the 135 original TAP logs when supplied.

```sh
node --test --test-reporter=tap tests/user-raycast-window-child.test.ts tests/user-raycast-applications-build.test.ts
node node_modules/typescript/bin/tsc --noEmit --pretty false
node scripts/ci-root-tests.mjs
python3 -IB .beads/reports/2026-12-22-launcher-checks/verify.py
python3 -IB .beads/reports/2026-12-22-launcher-checks/verify.py --ledger
```
