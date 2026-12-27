# TockLauncher Coverage Reconciliation

December 27, 2026 · [Source catalog](../2026-12-18-raycast-overnight/compatibility.json) · [Test results](cases.json) · [Verification record](../2026-12-26-launcher-verification/report.md)

**All 250 named source tests passed at `dcbe23f5`.** The [catalog](../2026-12-18-raycast-overnight/ledger.json) defines 131 clauses in 37 groups. Passing a test supplies evidence for its stated behavior. Desktop use, installation, human acceptance and release each need their own evidence.

## Named Tests

I checked each exact title against the retained December 26 results. The main suite accounted for 237 titles. Nine focused files had 158 passing tests, including the other 13 named titles and nine already counted in the main suite. The two runs shared an identical 208-file build manifest. The main suite reported 7,926 passes and 48 skips. The [earlier review](../2026-12-26-launcher-verification/results.json) accounts for 45 skips in separate checks and leaves three optional service checks unrun.

The [extract](cases.json) records the originating log digest and one-based line number for each pass. Match the exact title to the catalog to find its test file. The main suite reports titles, so the file association uses title uniqueness across the catalog. Focused results also match the file passed to the test runner. Raw logs remain private.

## Source Ownership

The [file inventory](ownership.json) follows the Tinycast scope pinned at `6fc6aa1b`. It combines 758 frozen paths with 217 cited paths. They share 177 paths, for **798 distinct files**. I compared all 798 working files with the tested revision. All matched. This review only adds records under `.beads/reports`. It grants no ownership of other work in the checkout.

- **October freeze → source review.** At `dcbe23f5`, 425 paths differed from `46463044`, including 403 of the original 758 pins. Two additions were absent in October, `src/user-raycast-bundle-files.ts` and `src/user-raycast-build-tools.ts`. For each difference, `fromFrozen` lists the earlier Git blob and the latest first-parent commit integrating that path. An absent file has a null blob.
- **December 18 → source review.** Of 83 changed files, 21 held citations. I relocated 81 references using matching lines and their surrounding blocks. All 510 identifiers still match their December 18 text at 508 distinct locations. Compared with the earlier catalog at `2e901729`, only `e315` differs. Its test timeout increased from 20 to 45 seconds.
- **Hosted installations → source review.** Two of the 798 paths changed after `a365f6bd`, both tests. The complete comparison outside reports adds two documentation files and four installation evidence files. The 27 hosted records retain their original revision.
- **Source review → signed Paste check → tracker decision.** All 798 blobs match at `dcbe23f5`, `3e7be110` and `a6107367`. The source review and the tracker decision differ only in reports. This comparison establishes file identity. Each run retains its own scope and date.

Use the `lines` map under each path to look up the one-based location of a reference in the tested revision. `fromDecember18` and `fromHosted` contain previous blobs only for paths that changed.

## Confirmed Findings

**0 confirmed product defects** in this reconciliation.

## Verification

Run `python3 -IB .beads/reports/2026-12-27-launcher-coverage/verify.py` from the repository root with local history available. It checks the saved evidence and its relationships. It cannot recreate the private logs, rerun CI or grant release approval.
