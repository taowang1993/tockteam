# Independent Saved Archive Review

## Scope and result

Applied all three requested review references: simplification, security/hardening, and performance. Read the archived verifier, report, proof schema, phase receipts, build inputs, and archived build source. Ran only the saved-evidence verifier; it does not inspect the live stage, launch code, or query processes.

Exact command:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-ownership-mac-build/verify-ownership-postbuild-archive.mjs /Users/taowang/projects/tockteam
```

Result: exit 0; `passed: true`, 30 pinned artifacts, 3,109 input pins, 225 dist entries, 292,383 stage entries, 17 observed actors, four changed outputs, three static bundles / 15 fixed bundle pins, `readsSavedEvidenceOnly: true`.

Raw stdout: `ownership-postbuild-archive-independent.stdout.log`, SHA-256 `849e9907381591a89fd5cd412e360f252bdd4113585ff98e22ca4a6e839c6c5a`.

Verifier SHA-256 `56892abc53734bf1b78b359d34000985cd5f1477e700c844241f5ef1c3fe527e`; `proof.json` SHA-256 `077c495ab26cddee7ce6f20abcee93ec77a43d146a6738e7b0b202be89f15d14`; archive report and sibling report copy both SHA-256 `28a35cb84d2cd3e5b03e3cb31d6ea3e011c732ee463a4a4be6d2fc943227b329`.

## Report and schema checks

No material inaccuracies found in the primary report. The verifier checks the exact artifact set and hashes, report-copy equality, proof counts and incomplete-goal envelope, saved phase result/launch correlation, root terminal result, empty cleanup/failure arrays, temp cleanup, frozen tool-input hashes, byte-exact reconstructed before/after inventories, Node/stage identity, exactly four changed dist paths, and all 15 static bundle pins against both inventories and the previous admitted record.

The phase receipts record `terminal` and `childTerminal` as objects `{ "code": 0, "signal": null }`. They also report all cleanup, final census, terminal inspection, HOME, and temp cleanup checks passed, with no remaining or unresolved actors. The report's “all terminal” statement is supported by these fields and checks. No retired identifier was queried by me.

The claim that native outputs were rebuilt with unchanged bytes is consistent with the archived build invoking both native build functions and the exact inventory diff showing no native output changes. The build functions compile temporary binaries and do not load them. Static admission records three bundles and 15 pins, with extension execution false. The proof correctly leaves requirement audit and full-goal completion false.

## One minor supporting-note erratum

The separately pinned `postbuild-review.md` prose calls `childTerminal` a boolean. In the archived phase JSON it is the successful terminal object above. This is a wording error in that supporting note; it does not change the receipts or the primary report. Preserve the pinned bytes and carry the correction in any new review text.

The report's source-map statement was confirmed in the earlier static review by reading the generated maps. This archive verifier pins the map inventory hashes but does not parse the map contents itself. This review performed no build, tests, application/native loading, stage scan, or process/PID query.
