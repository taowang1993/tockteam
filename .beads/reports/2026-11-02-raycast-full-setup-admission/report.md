# First-Setup Admission Check

The focused check passed: **1 test covering six denied setup calls**. Every call stopped at the first injected `ensureCurrent` rejection. The five falsy reasons and one private Error retained their exact identity. No fixture was created, and the full recipe was not imported or invoked.

## Source Change

The current owner differs from the source checkpoint at `154a1667` by one static label: `sourcePreparationOnly: true` became `researchArtifact: true`. Runtime status stays explicit in `snapshot()`. The main harness and setup/lifetime behavior are unchanged. The previous owner is included as inert text, and `source-label-diff.json` checks the exact replacement.

## Verified Behavior

The test checks constructor state, active-setup reentry and disposal refusal, failed work ownership, exact rejection identity, and no-fixture disposal outside failed work admission. Repeated disposal after settlement returns the same Promise and frozen result. Later setup and work remain refused.

In the dedicated test child, guards were installed before the work-module import and armed before constructing owners. They covered 19 synchronous filesystem functions, five filesystem promise functions, and `randomUUID`. No guarded native target was called while armed. Pending native Promise reactions were observed and drained before the guards were restored. The test verified the original core descriptors and called the ESM namespace refresh. No witness was created; owner witness restoration is not claimed.

The original freezer, checksum, test, and postflight API returns are preserved in `history.json`. The actual test return is `f60d58`; it has no skips, cancellations, todo tests, or async warnings. The source proof has 15 copies and 18 leaves; all 16 local and eight external checksum entries passed. The postflight checked all proof bytes and source identities.

## Review and Scope

The preexecution and result reviews applied simplification, security, and performance perspectives and found zero current findings. Unexecuted drafts are retained, including refinements to concurrent-disposal expectations, partial guard restoration, pending-operation drainage, and intrinsic Promise observation. These are private test-harness refinements made before the first run.

This checkpoint verifies the exact pinned implementation in Node 24.20.0. It does not approve successful setup, physical fixture creation/removal, public TypeScript or full-recipe imports, the native add-on, host-resource sampling, fixture clocks, timing, GUI, app, provider, account, or installed flows. Test-runner durations are not benchmark results.

The earlier 26/26 pure result belongs to source checkpoint `154a1667`; it is historical and is not added to this focused result. The full goal remains incomplete: 37 groups, 131 clauses, exactly three exclusions plus approved extras. The previously measured 735.324 ms saved-menu pause remains unresolved. Product `e78` and ledger `09957` are unchanged.

## Saved Evidence Check

From the exported folder, run:

```sh
node report/verify-evidence.mjs "$PWD/report"
```

The verifier reads this archive only. It checks saved bytes, exact membership, original API-return joins, source labels, and result consistency without rerunning the test or evaluating workload modules. Hashes do not establish source origin or cleanup authority. The prior source checkpoint remains a separate preserved deliverable.

This report records the result before its owned commit and export; the accompanying publication and local-check records establish those later steps. Only the finite setup-admission task may close after those steps. Parent comparison, full fixture, performance, and full-goal gates remain open.
