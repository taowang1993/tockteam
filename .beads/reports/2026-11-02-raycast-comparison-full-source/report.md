# Full Comparison Source Preparation

## Executive Status

The current full-composition source is a private preparation artifact, not a completed runtime or launch approval. Constructor capture and lifetime behavior have source-level test evidence, and fresh disposal has been verified. Actual setup, recipe composition, and runtime resources remain unexecuted. The current source remains uncommitted until Root publishes it.

## Pinned Inputs and Scope

The main harness source is 5,400 bytes (SHA-256 prefix 6800104f); the owner module is 15,440 bytes (prefix 80c080ed); the original recipe is 14,453 bytes (prefix 2c24). The recipe remains exact and has never been imported or invoked.

The current repository head is 4985abff. That checkpoint contains 107 additive files and preserves the earlier 18 passing tests and three controlled red tests. Current source preparation remains private and uncommitted. The legacy sourcePreparationOnly marker is a research-artifact label, not runtime status; retire or rename it before any full launch and use explicit status fields.

## Verification Snapshot

The latest aggregate, fd28b4, reports 26 of 26 passing tests with no skips, cancellations, todo tests, or async warnings. It covers nine exact MJS selectors, 31 proof leaves, and 28 copies.

Across all 17 retained profiles, TAP totals are 108 tests: 102 passes and six controlled reds. These are profile-run totals, not 108 distinct current tests. The nine new profiles retain 178 proof leaves; the earlier eight retain 93 separately. Before main wiring, the pure lifetime profile had 25 passes on source 37, and fresh disposal had 19 on source 08.

## Test-First Evidence

Three same-test red-to-green cycles captured missing seams:

- Fresh phase missing: ee8e82 to f52120; primary-test prefix bb5d.
- Lifetime export absent: 840f64 to 5d0d3d; primary-test prefix 9e054.
- Deferred setup method absent: 07dbf0 to 3fcb12; primary-test prefix f56cd6.

Each red stopped at the first expected assertion; later assertions were green-only. These are private test-first gaps, not outstanding product defects.

## Review Findings

Every source and result review applied all three review references and found no current source or product issue within its stated scope. Two owner P2 static performance and simplification findings were fixed before the first owner import: duplicate nested directory checks were removed from the recipe callback, and redundant full-root scans after sealing and before removal were removed. Witness, latest-receipt, seal, and trusted-remover checks remain. No performance gain or byte estimate was measured.

A withdrawn wrong-import-target reading is not counted as a product defect. One earlier review sentence misstated the byte label: the previous source was 5,510 bytes with prefix 37, while the current source is 5,400 bytes with prefix 6800; hashes and results were unaffected.

## Runtime and Cleanup Boundaries

The main source now exposes deferred setup, parity, case, and dispose operations over three owned options, captured ports, and a lifetime. Creator-bound cleanup code was inspected. The retained recipe records 64 keyed entries plus the legacy entry, 65 state folders, 8,125 subtitle records, 64 buttons, and its caps and sentinels.

Constructor, captured-port, and pure-lifetime behavior are verified; the physical owner paths are source-reviewed only. Actual setup, recipe creation, typed or public modules, physical partial-failure cleanup, native add-ons, host resources, clock and performance behavior, GUI, app, and account flows were not executed.

The shared cache may already be mode 0755 and nonempty; ownership is limited to a newly created 0700 child. The identity-only witness guard is separate from failed-work policy. Delete the owned fixture only against an already-issued complete receipt after draining and restoration; preserve uncertain state.

The unchanged seed helper uses Date.now for fixture metadata during a future full setup; that is separate from benchmark intervals.

## Dependency Revalidation and Evidence

The b95e39 data revalidation matched original hashes and full7 identities for 131 public source files, 46 package files, 14 aliases, 12 roots, and 51 recorded resolutions. One extra icon and three templates were pinned as inert copies. This records known sources only; completeRuntimeClosureClaimed, packageOriginAuthentication, and fullLaunchGo are all false. No module or package was executed during that audit.

The evidence note artifact is pinned as [evidence-notes.json](./evidence-notes.json) (14,531 bytes; SHA-256 prefix 66b09c44). A stale setupImplemented=false entry was corrected in a separate source-status note: setupSourceImplemented=true and setupInvoked=false. The original tool and inventory records remain unchanged. Ledger 09957 and product record e78 remain unchanged at 277 entries, 1,057 pins, 37 groups, 131 clauses, and exactly three exclusions plus approved extras.

## Remaining Status

Task .3.10 source preparation remains in progress until the owned commit and export. After that, only the finite child may close; parent comparison and full-runtime readiness are separate decisions. The full goal is incomplete, including the unresolved previously measured 735.324 ms saved-menu pause. No full-launch approval is implied by the passing source-level aggregate.

## Saved Evidence Check

The portable verifier reads this archive and the companion prior checkpoint. It checks 209 current archive files and 105 prior archive files using Node core modules. It joins all 68 preserved original API returns and checks the six controlled failures against their later passing results. It does not replay tests or evaluate the archived source modules.

From the exported folder, run:

```sh
node report/verify-evidence.mjs "$PWD/report" "$PWD/prior"
```

The prior checkpoint remains a historical partial result. This checkpoint finishes source preparation only. Actual setup, large fixture construction, resource admission, native work, timing, and the broader goal remain open. Portable hashes establish saved-byte consistency and do not establish origin or cleanup authority.
