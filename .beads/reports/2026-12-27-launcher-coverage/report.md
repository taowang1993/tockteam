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

## Clause and Tracker Inventory

The [coverage ledger](coverage.json) keeps the original clause numbers, 0–130. For a clause, use its source and test IDs in [ownership.json](ownership.json). Its `passedCases` numbers are one-based positions in the `passed` array in [cases.json](cases.json). The 629 citation entries represent 628 distinct pairs. Clause 54 repeats `e121`. The verifier checks both directions, including that duplicate.

The frozen catalog lists **121 implemented within the cited scope, two partial, three excluded and five acceptance checks**. Those classifications describe the original inventory. The current source tests exercise all 131 entries, including the expected refusal paths. The separate scope limits still apply to reserved sign-in handlers, unsupported Raycast services and claims of general Store or platform support.

I compared all 104 historical records with their SHA-256 digests and observed lengths. Sixty were available from Git and 44 from the local evidence archive. One early record for clause 90 omitted its original size. The preserved Git file has 6,596 bytes and matches the original digest. The offline verifier rereads the 60 Git files and checks the other 44 against the pinned metadata.

The two historical columns answer different questions.

- `earlierBranch` preserves listed scenes for 90 Desktop and 83 installed clauses on the earlier branch. They overlap on 83 clauses.
- `archivedScenes` includes the broader December 14 review, with listed Desktop and installed scenes for 124 clauses. Its seven gaps were 80, 84, 105, 106, 108, 128 and 130. Neither column is a new run on December 27.

I matched the [December 23 inventory](../2026-12-23-launcher-acceptance/review.json) against the tracker on December 27. Of 34 directly linked issues, 30 are closed. Three tasks and one parent are in progress. The six adjacent controls are tracked separately. Five are closed and the shortcut parent remains open. The full tracker has five open parent records, counted separately from the three tasks.

### Decisions Since December 23

Six changes affect 22 distinct clauses. `laterDecisions` links the applicable records for each clause. A decision applies only to the behavior it describes.

- [Action behaviors](../2026-12-24-launcher-actions/report.md) closed at `161efa41`. The report distinguishes packaged command execution from physical input.
- [Selected Text and Finder Selection](../2026-12-26-launcher-verification/selection-decisions.json) closed with owner approval. The isolated permission checks sent no Finder selection requests. The SDK selection runs used separate evidence.
- [Clipboard Paste](../2026-12-26-launcher-verification/clipboard-paste-live.json) closed after the signed Mac check at `3e7be110`. The first document retained its selection, the second received the expected text in one paste, and cleanup succeeded. This applies to the Paste and selection portions of clauses 41 and 78–81.
- [Global Shortcuts and the Linear investigation](../2026-12-26-launcher-verification/decisions.json) closed under different conditions. H16 accepts notification delivery with visible presentation waived. X01 closed inconclusively. Revocation remains unverified and the X02 provider restriction stays in force. H08 remains skipped by request.

### Outstanding Evidence

Three tasks remain open. Coverage (`.8.4`) needs the evidence assessment for supported behavior, including the partial artwork entries 110 and 111. Final review (`.8.5`) needs a combined assessment of implementation, native checks, installations and cleanup. Release (`.7`) retains coordinated source, build, Desktop, installation, notices and human review under clauses 128–130. R06 remains withheld.

## Confirmed Findings

**0 confirmed product defects** in this reconciliation.

## Verification

Run `python3 -IB .beads/reports/2026-12-27-launcher-coverage/verify.py` from the repository root with local history available. It checks the saved evidence and its relationships. It cannot recreate the private logs, rerun CI or grant release approval.
