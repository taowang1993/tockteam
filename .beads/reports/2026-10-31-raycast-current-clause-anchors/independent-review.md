# Current Compatibility Anchor Index Review

## Scope and result

Read-only review of the f71 anchor-index generator, the Luna test-anchor resolver/output, the current index and the new primary report. Applied the three requested review references: simplification, security/hardening, and performance. No tests or product modules were executed. The independent verifier used Git `show` at the pinned source commit and TypeScript only as a parser.

**Confirmed location/index blockers: 0.** The verifier passed against index SHA-256 `0e12ba2f46114a26a349039da76cf3ceaeadae57e158a1fc22c3466289a73b39` at source `f71f447db6f397723c7f97917be4acb942a5b53f`.

Verifier: `verify-compatibility-current-anchor-index-f71.mjs`, SHA-256 `cb3c87f602b8dde2ce80bc07be9a017052c0f7cd184368ed49aa18998c24195d`.

Exact invocation:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/verify-compatibility-current-anchor-index-f71.mjs /Users/taowang/projects/tockteam /Users/taowang/Documents/Codex/2026-10-31/read/work/compatibility-current-anchor-index-f71.json
```

Final raw stdout: `verify-compatibility-current-anchor-index-f71-v5.stdout.log`, SHA-256 `96a711204577ced990938a979e77da27286da7a3b9490862e45e4484617c3fbe`.

The verifier preserves the requested optional repository/index arguments and also accepts source-root/reference-directory overrides. It byte-compares all 216 indexed files with Git f71 and the selected source root. It checked 510 full historical evidence objects and all 131 historical clause records by deep equality, plus the false semantic/coverage flags. Counts matched: 215 original files plus `src/user-raycast-build-tools.ts`, 189 unchanged and 26 changed historical file hashes, 270 source anchors, 240 test anchors, and 809 assertion anchors. The records retain 37 groups and exactly three exclusions; the envelope also retains approved launcher controls.

## Anchor checks

All nine explicit source mappings match the exact f71 line and excerpt, including the supplemental ownership context for e469/e470:

- e20: `src/trusted-raycast-compat-api.ts:195`; the duplicate line is 225. The selected line is tied to the unchanged historical file hash and original line.
- e401: `src/user-raycast-oauth-client.ts:111`; the duplicate line is 186. The selected PKCE method is tied to the unchanged historical file hash and original line.
- e612: `src/main.ts:2923`; the duplicate is 3775. Context at 2919 identifies the menu-refresh scheduler.
- e359: `src/main.ts:2646`.
- e390: `src/main.ts:2771`.
- e449: `src/user-raycast-source-build.ts:14`.
- e466: `src/user-raycast-source-build.ts:49`, retaining `ci`, `--ignore-scripts`, `--no-audit`, and `--no-fund`.
- e469: `src/user-raycast-source-build.ts:65`, with `src/user-raycast-build-tools.ts` lines 20, 32, and 90 checked as supplemental anchors.
- e470: `scripts/trusted-raycast-process.mjs:152`, with lines 7 and 159 checked as supplemental anchors.

The three duplicate source excerpts are explicitly anchored by original file/line identity or enclosing context; the verifier does not choose their first textual match as its location rule. Non-manual source excerpts are unique in the pinned f71 file. Test calls and callback ranges were parsed at their exact recorded lines, and every indexed assertion line and trimmed excerpt matched.

The e2 renderer assertion replacement is exact: historical `f.document.querySelector('img')` at line 41 is recorded as `f.media.querySelector('img')` at line 42 in the pinned callback. It is marked as a reviewed location replacement with `semanticProof: false`; this index does not assert behavior.

The resolver script/output pins are `compatibility-test-anchor-resolutions-f71.mjs` SHA-256 `751a8d7b94d49b2793bee2b0b825caf5bb9d3550ee49bdc990778b4b4d76ef7f` and JSON SHA-256 `a190f6a08cf654b117845ae48ac59786083a21aa3c70d59bec6349d1fa570fe3`. The pinned diagnostic input is `0c87f4a0683f89e934b951e171a250e60766dfff11400eb33b505304dfd46c83`. All six dynamic templates / 17 assertions and all 13 ambiguous assertions resolve without template expansion or semantic proof. For e307/e311, the historical Git blob SHA is `cf543115bd2fded1ae2e67cce2e42bf598d8b806b7432b5b2506a0d6a80d5f3c`; both callback AST texts are unchanged and five assertions move by exactly 56 lines.

## Report wording and limits

The primary report's location counts match the pinned diagnostics: 195 exact source lines, 66 uniquely moved, three duplicate source markers and six explicitly replaced source markers; 204 exact test names, 30 moved names and six dynamic templates; 778 exact assertion lines, 17 dynamic assertions, 13 ambiguous assertions and one reviewed e2 replacement. Its wording correctly keeps semantic reconciliation, source-index completion, requirement audit, root-selection membership and full acceptance false. It does not claim that anchor locations establish semantic or product coverage.

No semantic review of all 131 clauses was attempted. No tests, application, process/PID query, native code, GUI, or stage scan was run. The verifier script reads Git blobs and source files only; TypeScript is used to parse test ASTs, not execute them. The archive is a 14-file evidence directory; the later export is expected to add the 216 source copies. This review did not treat their absence from the evidence directory as a blocker.

The archived initial builder failure is preserved. The corrected builder differs only by changing `historical.assertions.map(...)` to `(historical.assertions ?? []).map(...)`, matching the documented optional-array issue. No repository files were changed by this review.
