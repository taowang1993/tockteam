# TockLauncher Compatibility Reconciliation

December 19, 2026 · macOS arm64 · Node 24.20.0 · `3947369cdbc1404fb8bb95e18ad0f0e41ecb7bfd`

**All 250 named tests passed in the files specified by the catalog.** Across the 221 files exercised separately, 2,531 tests passed. This includes nested tests. The 135 files with named tests accounted for 1,927 passes. The other 86 files covered related features, release checks and menu refresh. These results overlap the earlier full run. They do not increase its total.

## What the Evidence Covers

The [December 18 index](../2026-12-18-raycast-overnight/compatibility.json) and [clause ledger](../2026-12-18-raycast-overnight/ledger.json) still describe the same 37 groups and 131 clauses. I resolved all 629 links, including the two pairs of identifiers that intentionally share a line. The 510 identifiers point to 508 locations in 217 files.

- Against the December 14 catalog, 429 references still match at the original line, 80 moved and one test timeout went from 20 to 45 seconds. That existing change is on line 22 of `tests/user-raycast-cross-command.test.ts` and was already present on December 18.
- Against the December 18 index, six files changed and 32 references moved. Each moved line matched exactly once in its original file. No cited line needed a text change.
- All 104 original records were checked again against their recorded digests. Sixty are in Git and 44 were available only in the local archive. The historical Desktop and installed counts remain 90 and 83. A matching digest establishes that the record is unchanged. It does not prove current behavior.
- The original classification remains 121 implemented within the cited source scope, two partial, five requiring acceptance only and three explicit exclusions. The two partial entries are artwork clauses 110 and 111. Keyboard input, speech, system permissions and release evidence need their own checks.

## How the Tests Ran

I used an isolated source snapshot and the staged Node executable. The type check and build passed before the first run. All 221 test files matched the source hashes before and after testing. Each file ran in its own process.

```sh
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/build.mjs
.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=1 "$file"
```

The first attempts produced 2,502 passes, 28 skips and one failure. Six files were rerun from the same source snapshot revision.

- The compatibility matrix needed the pinned sample repository. Its revision was checked against the fixture before supplying `RAYCAST_EXTENSION_SAMPLES`.
- Appearance, launch, Open With and search dropdown needed disposable `TOCKTEAM_OWNED_CHECK_ROOT` directories.
- The catalog case checks the two macOS spellings of a path under `/var`. The original scratch root under `/private/tmp` could not exercise that alias. The reruns used distinct directories under `/private/var/tmp` for `TMPDIR`, `TMP` and `TEMP`.

```sh
.stage/node-runtime/bin/node --test --test-timeout=90000 --test-concurrency=1 --test-reporter=tap "$file"
```

All 73 cases in those six files passed, replacing 44 passes, 28 skips and one failure. The final count includes one successful run per file. The runner confirmed process exit and removal of both disposable snapshots and the additional test root.

## Offline Verification

```sh
python3 -I -B .beads/reports/2026-12-19-raycast-reconciliation/verify.py
```

The [run index](runs.tsv) retains all 227 attempts. A pair in the catalog column gives the one-based position in the December 18 test list and its top-level test number in that file. Superseded attempts carry no catalog credit. The verifier checks file contents, line references, record indexes and counts against local Git history. It reads the 60 Git records directly. The other 44 are represented by their recorded hashes.

I also ran the verifier with `--logs` and the original private run directory. This matched the hashes of all 227 TAP logs, launch and exit records, pass counts, exact named titles and positions. In-memory negative checks rejected a changed digest, a different test file, an inflated count and a different title. Raw logs remain outside Git.

## Confirmed Product Findings

None in this run. The setup failure and the conditional cases are documented above. No launcher code, system permissions or accounts changed during this verification.
