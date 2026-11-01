# Saved Menu Comparison IPC Owner Refusal Launch Review 04

## Decision

**GO for one actual owner-refusal characterization attempt only.** Run the exact owner-refusal test once from a fresh frozen root after all source, runtime, helper, repository, ledger, and destination checks pass. Use the staged Node v24.20.0 runtime, `--test-concurrency=4`, and the contract’s minimal environment with `HOME` preserved. Preserve any failure or cleanup uncertainty and stop; do not retry automatically.

This does not authorize replaying the positive test or generic baseline, running the actual comparison harness, native or resource sampling, clock/performance work, full-size fixtures, GUI or product actions, or closing `.3.7` or the broader goal.

## Reviewed Inputs

- Owner-refusal test `work/saved-menu-comparison-ipc-owner-refusal.test.mjs`: SHA-256 `59060d0b9a87e9fccba3e528f3db39303978c8cb4ba7e92f74bfb3bcdb08bcf9`.
- Contract `work/saved-menu-comparison-ipc-owner-refusal-contract.md`: SHA-256 `c08f109711578d54ef13d67f04094cf94113fb1583989e219ccc34dd6005163c`.
- Freezer `work/freeze-saved-menu-comparison-ipc-owner-refusal-proof.mjs`: SHA-256 `b40daf7d3635b1ce791ed1be60365e9556bd3cc65d19172ceb9999c342f7fd48`.
- Adapted child: `work/saved-menu-comparison-ipc-child.mjs`, SHA-256 `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`.
- Actor helper: `work/saved-menu-comparison-ipc-fixture.mjs`, SHA-256 `4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6`.
- Progress fixture: `work/saved-menu-worker-progress-ipc-fixture.mjs`, SHA-256 `80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223`.
- Parent port: `work/saved-menu-worker-progress-parent-port.mjs`, SHA-256 `3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74`.
- Writer and protocol: `work/saved-menu-snapshot-progress-writer.mjs` (`438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`) and `work/saved-menu-worker-progress.mjs` (`0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5`).
- External roster helper: `scripts/user-raycast-roster-saved-state.mjs`, SHA-256 `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0`.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Current Findings

**Current findings: 0. Product findings: 0.** The new freezer has not been invoked and the owner-refusal test has not run. This is a static review of one bounded launch, not a claim of a test result.

The test changes the owner file only inside its new fixture: it creates a known `owner-next.json`, renames it to `owner.json`, then captures a complete cleanup receipt and witness snapshot before starting the child. The writer was constructed against the original owner bytes. The first synthetic before-case request should therefore produce one parent writer `AssertionError`; the test requires no checkpoint ACK, no continued packet, the same error through parent drain, and a child exit of 7 without a signal. It also checks one attempted writer call, one progress callback, the parent-stop message, the original fixture receipt, and no additional fixture mutation (`saved-menu-comparison-ipc-owner-refusal.test.mjs:11-30`).

The unchanged actor helper registers quiescence before spawning, uses the actual newly spawned child handle, waits for real close and callback retirement, drains the parent, removes only its own listeners, and removes the empty pinned TMP only after those checks (`saved-menu-comparison-ipc-fixture.mjs:73-108, 117-158, 183-242`). The outer fixture helper seals and removes only after actor quiescence, witness drain/restoration, zero open descriptors/file handles/pending operations, and comparison against the known prelaunch receipt (`saved-menu-worker-progress-ipc-fixture.mjs:40-75, 85-120`). If those conditions fail, the fixture is preserved rather than adopted or deleted.

The freezer binds the new test, adapted child, fixtures, required modules, contract, this review, and itself; it checks the fixed repository head, runtime, ledger, external helper hash, and absent fresh destination before writing copies. It writes exclusively into a new private proof root and rechecks the originals and root after writing (`freeze-saved-menu-comparison-ipc-owner-refusal-proof.mjs:10-56, 58-100, 101-140`). The actual freezer and test invocation must use the contract’s clean environment and exact single selector; this review does not itself validate their future terminal receipts.

For security and hardening, I checked the replacement-owner path is confined to the creator-owned fixture, the writer compares against its captured original owner before opening a checkpoint, the parent sends the correlated stop rather than manually disconnecting the child, and teardown requires observed close and retired callbacks. For simplification, the test reuses the reviewed child, IPC actor helper, writer, and receipt-based cleanup rather than creating a second protocol. For performance, this is one refusal-path test with no timing data or performance claim.

## Historical Finding — Fixed

1. **[P2, private IPC fixture] A remembered readiness fault could previously be followed by release.** The controlled injected-port test reproduced release after the recorded fault (`152b08`, exit 1); the pre-release fault guard made the same test pass (`0a28a4`, exit 0). The corrected helper is among the frozen inputs. This is fixed private test infrastructure, not a product finding.

## Remaining Boundaries

This attempt exercises only the `owner-changed` refusal path before its first checkpoint. It does not repeat the successful nine-row IPC case. All seven assessment controls remain false; row values are synthetic; no actual harness, parity, controller cleanup, native addon, host resources, benchmark clock, throughput, or independent assessment controls are established. The owner-refusal run, if completed, remains a small IPC failure-path characterization, not full comparison acceptance.
