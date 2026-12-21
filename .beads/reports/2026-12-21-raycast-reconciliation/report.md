# TockLauncher Compatibility Reconciliation

December 21, 2026 · R05 · Source `0499511a` · `tockteam-qwzg.8.4`

**All 250 named tests passed.** The [December 18 index](../2026-12-18-raycast-overnight/compatibility.json) still maps to 37 groups and 131 clauses. This review separates current source evidence from prior Desktop and installed observations. It does not establish release acceptance.

## What Changed

| Evidence | Result |
| --- | --- |
| Source and test references | 10 of 217 files changed since `72ab26a2`. 34 references moved. All 510 referenced lines retained their exact contents. |
| Clause links | 629 distinct links to 510 IDs at 508 locations. Clause 54 lists `e121` twice. It counts once. |
| Individual test runs | 135 files, 1,927 passes, zero failures or cancellations. One optional upstream sample comparison was skipped in this run. All 250 named titles appeared as passes. |
| Historical receipts | 60 Git records and 44 local archive records matched their recorded hashes. This checks the preserved evidence only. |
| Issue ownership | All 34 primary and related issues resolved to tracker entries at 13:10 local time. 23 were closed, ten in progress and one blocked. This is a wider set than the [original 13](../2026-12-21-raycast-acceptance-review/report.md). |

The two artwork clauses previously marked partial now have [signed Mac observations and 37 captures](../2026-12-21-raycast-automatic-checks/review.html). Clause 110 covers bundled, inline, local URL, light and dark variants, fallback and file icons. Clause 111 covers rendering changes across the tested views. The three installations included ten Finder icon placements per theme and 59 sampled pixels that matched fresh dark launches after a theme switch. The evidence applies to these scenarios and builds.

## Scope and Gaps

- **123 clauses** have implementation evidence in their cited scope. Passing a named test establishes only what that test checks.
- **Three exclusions** at indices 123–125 retain their explicit behavior for unsupported services, calls and entry points. The project claims no takeover of Raycast URL schemes, no support for the Raycast sign-in proxy and no universal Store coverage.
- **Five acceptance clauses** at 126–130 cover the command matrix, effects, source and build checks, the coordinated Desktop and installed check, notices and human review. They remain separate from implementation coverage.

The [historical ledger](../2026-12-18-raycast-overnight/ledger.json) records scenes for 90 clauses on Desktop and 83 installed. Its earlier archive lacked seven scenes. [Foreground ownership and cancellation](../2026-12-21-raycast-automatic-checks/report.md) now supplement 80 and 84. Provider callbacks, exchange and cleanup at 105, 106 and 108 have controlled evidence only. A [reproducible local build](../2026-12-21-raycast-portable-build/report.md) contributes to 128. Coordinated release evidence and the outstanding human review at 130 remain open. Skipped checks retain their unverified status.

## Verification

From the repository root, run the commands below with Python 3.10 or later. The second prints the full table with individual source locations, named test counts, historical evidence, issue ownership and remaining acceptance status.

```sh
python3 -IB .beads/reports/2026-12-21-raycast-reconciliation/verify.py
python3 -IB .beads/reports/2026-12-21-raycast-reconciliation/verify.py --ledger
python3 -IB .beads/reports/2026-12-21-raycast-automatic-checks/verify.py
```

[results.json](results.json) stores only the changes to the existing index and the issue snapshot. In [runs.tsv](runs.tsv), each pair maps the one-based index in the December 18 test array to its top-level TAP number. Each file ran separately with `node --test --test-reporter=tap --test-concurrency=1` and its recorded path, using temporary fixtures for conditional tests. These passes overlap the wider regression run. They should be counted once.

The verifier checks the recorded data against local Git objects. With `--logs` and the original individual run directory, it also compares all 135 TAP digests, process results, exact passing titles and cleanup. Raw logs and local archives stay outside Git.
