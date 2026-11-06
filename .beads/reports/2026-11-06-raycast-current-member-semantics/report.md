# Current Member Semantic Review

The 127 changed evidence records now have a source-context comparison against the original 131 clauses in 37 groups. Five misplaced source references have a reviewed correction layer. This is a finite evidence review; full implementation, runtime and requirement acceptance remain open.

## Source Findings

The independent review of 85 changed source references found 33 directly supported anchors, 47 partial anchors and five misplaced anchors. An import, type, comment or one branch supports only part of a broader clause. These limits remain explicit.

The five misplaced references already pointed to unrelated code in the historical audit. Corrected primary references are:

| Evidence | Current Source | Role |
| --- | --- | --- |
| e231 | src/trusted-raycast-compat-api.ts:317 | Freezes the validated environment snapshot |
| e251 | src/trusted-raycast-compat-api.ts:603 | Declares the development value; related getters expose text size and launch metadata |
| e267 | src/main.ts:3382 | Captures selection before the launcher is shown |
| e278 | src/user-raycast-manager.ts:371 | Routes application cancellation to the pending read |
| e282 | src/user-raycast-applications.ts:95 | Chooses captured view versus current menu frontmost lookup |

The correction file includes supporting references, exact current file hashes and identities, and individual limits. Root read the relevant implementation context and independently matched all literals and six physical files to current Git bytes. Independent final review found zero material issues in the correction layer. No runtime regression is inferred.

## Test Findings

All 42 changed test references were compared in 19 files. Thirty-three test blocks are unchanged; nine retain their assertions while accounting for asynchronous restoration or the inspected inert settings-preview fixture. Of the 120 stored historical assertion snippets, 119 remain exact; the changed e2 snippet uses the helper that exempts only the exact pre-existing unused preview and retains other media guards.

Root matched all 42 IDs, locations and stored assertion counts and verified all 19 physical hashes and Git blobs still match the pinned 788efa2 comparison at source checkpoint71d02f79. This review executed no tests and makes no current execution claim.

## Applying the Correction Layer

Use the unchanged historical 2026-10-29-raycast-current-member-evidence.json (612730 bytes; SHA-2561575c0a057827eca32790d709fe94819633dec6fc59664c598a5c548694606cd), then apply the source and test reference overlays from the 2026-11-06-raycast-current-member-reference-refresh report. Finally replace the five evidence IDs with launcher-current-member-source-semantic-corrections-01.json from this report. Clause wording and the 610 original links/497 evidence IDs are retained. Supporting references do not add new requirement claims.

The prior 370 byte-identical evidence records are inherited with their historical execution dates; they were not reviewed anew here. Historical clause dispositions remain121 finite source-covered, two source-partial fidelity, five acceptance-only, and exactly three exclusions.

## Limits

Current full-member, requirement and whole-goal acceptance remain false. Current packaged storage verification, broader image fidelity, native/provider/human acceptance and the735.324ms saved-menu pause are separate work. This report does not turn source references into runtime proof or change the agreed scope.
