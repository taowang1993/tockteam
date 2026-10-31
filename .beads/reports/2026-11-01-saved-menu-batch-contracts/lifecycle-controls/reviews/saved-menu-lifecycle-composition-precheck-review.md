# Saved Menu Lifecycle Composition Precheck

## Decision

**Static result: GO for the six frozen, small private-filesystem composition controls only.** There are **0 current confirmed findings**. The composition test itself has not been run; this is not a runtime pass or approval for an actual child, host-resource query, large fixture, native add-on, timing run, experiment driver, or product integration.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Reviewed Inputs

The frozen manifest is `work/saved-menu-lifecycle-interop-01.noindex/frozen.json` (SHA-256 `95bfbaf58b17190f96364b78c5fea6a60fdc1a8800647b975785631c5fcb05c4`). The composition test checks the listed module byte lengths and SHA-256 values before importing them, and checks the roster-helper pin before importing that helper.

| Input | SHA-256 |
| --- | --- |
| `saved-menu-snapshot-lifecycle-interop.test.mjs` | `800b4aa06f2482e7688e8b710ecb32302c55e6f90e6f7df0fbc27b9aef40678c` |
| `saved-menu-snapshot-lifecycle.mjs` | `ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb` |
| `saved-menu-snapshot-resources.mjs` | `c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28` |
| `saved-menu-snapshot-deadlines.mjs` | `edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21` |
| `saved-menu-snapshot-port-promises.mjs` | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |
| `saved-menu-snapshot-progress.mjs` | `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e` |
| `saved-menu-snapshot-progress-writer.mjs` | `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d` |
| `scripts/user-raycast-roster-saved-state.mjs` | `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0` |

## Review

The test exercises the lifecycle in six useful combinations: normal completion; resource refusal before the data write; deadline refusal during work; an existing first-checkpoint collision; unconfirmed actor stop with work failure; and a terminal-checkpoint collision. Assertions check call order/counts, withheld success, original error retention, sentinel preservation, whether the data fixture remains, and which checkpoint stages were actually acknowledged. The shared `runSnapshotLifecycle` keeps admission separate from cleanup: an admission/checkpoint/work failure still reaches actor stop, but fixture removal is attempted only after positive stop confirmation; terminal evidence is required for success.

The filesystem boundary is appropriately narrow for this control. The test creates two fresh mode-0700 roots under its private `.noindex` directory, records only completed known writes, and delegates inventory/removal to the existing pinned roster helper. Removal compares the complete receipt and rechecks each selected entry; unknown entries or changes cause preservation. Test teardown attempts each owned root independently and reports roots it preserves. The actor-stop uncertainty case uses only a fake acknowledgement, then separately cleans its fake test fixture; it does not establish real actor custody.

Inputs are fixed internal ports and synthetic readings. The helper modules perform no top-level product, extension, app, native, or external-service execution. The lifecycle boundary captures own data-property callbacks before invoking them, the resource/deadline boundaries are deliberately synthetic here, and the progress writer uses exclusive writes plus fsync and a latched failure state. The fixtures remain tiny and bounded. No performance claim is made or needed for these controls.

## Pre-Execution Correction and Evidence

The preserved draft `work/saved-menu-lifecycle-interop-draft-01.mjs` had a real fixture bug: `lstatSync` returned ordinary `Stats`, so `ctimeNs` was unavailable while `captureRosterFixture` records nanosecond ctime. Before execution, the frozen test corrected this by requesting BigInt stats and consistently converting UID/mode fields for comparison. The current frozen test differs from that draft only in those three lines. This was caught statically; it is not a runtime RED or a remaining finding.

The saved standalone lifecycle coverage receipt reports 10/10 tests passing (`work/saved-menu-lifecycle-coverage-01.noindex/exec-result.json`). That receipt covers the lifecycle module only. It does **not** show that the new six-case composition test ran or passed.

## Remaining Limits

This review does not establish real resource or clock sampling, actual child shutdown or process ownership, abrupt-process cleanup, partial-write or descriptor-close fault handling in this composition harness, power-loss durability, hostile same-UID interference, driver timeouts, large-fixture behavior, native loading, or performance. The lifecycle helper intentionally relies on a caller that bounds pending async ports and supplies truthful stop/removal acknowledgements; those remain separate driver and launch gates.
