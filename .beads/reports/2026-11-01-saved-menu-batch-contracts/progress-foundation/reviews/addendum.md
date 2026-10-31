# Saved Menu Snapshot Progress Review Addendum

## Result

**Confirmed findings: 0.** This addendum reviews only the descriptor-lifetime refactor and owner-read fault case. It supplements, and does not alter, the original review at `work/saved-menu-snapshot-progress-review.md` (SHA-256 `e43c0d7b3c0b5ad1be2655207b3d98c9ed0ad74b0ae4ec763c7717734add2d70`). No launch approval follows from this small foundation review.

## Reviewed delta and evidence

- Current writer `work/saved-menu-snapshot-progress-writer.mjs`: SHA-256 `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d`.
- Unchanged encoder `work/saved-menu-snapshot-progress.mjs`: SHA-256 `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e`.
- New owner-read error test `work/saved-menu-snapshot-progress-owner-errors.test.mjs`: SHA-256 `40f4e6abf984359b48ad1b1d1da61ce0e494501193dd25d93e682aa5dae30db3`.
- Preserved cycle-04 RED receipt `work/saved-menu-progress-cycle-04-red.noindex/exec-result.json`: exit 1, the assertion saw the close error instead of retaining both failures.
- Preserved cycle-04 GREEN receipt `work/saved-menu-progress-cycle-04-green.noindex/exec-result.json`: exit 0, the same owner-read fault test verifies ordered `[readError, closeError]` in an `AggregateError`.
- Final combined receipt `work/saved-menu-progress-coverage-02.noindex/exec-result.json`: exit 0, 14/14 tests, no failures, skips, or cancellations; six private-fixture cleanup diagnostics report successful exact-receipt cleanup.

## Review

The new `useDescriptor(fd, operation)` helper is limited to the two synchronous descriptor paths. It attempts the operation, always attempts one close, returns the operation result on success, throws the single error when only one step fails, and retains operation-then-close failures in an `AggregateError`. In the write path, any such failure reaches the existing failure latch; in owner loading, construction fails without returning a writer. The helper adds one small shared concept and removes duplicated descriptor cleanup logic, making the error ordering easier to see.

The owner-read test pins the fault to the actual owner descriptor by matching its `fstat` identity against the previously captured owner receipt. Its mock performs the real close before throwing, restores both mocks and ESM builtin bindings before cleanup, and removes only the exact harness receipt. It therefore proves that a read error is not masked by a later close error when close really completed. The earlier writer-fsync/close case remains independently preserved.

## Remaining limits

This receipt does not characterize a native OS close failure where descriptor state is uncertain; the injected close errors occur after real close. Root-directory replacement/symlink cases remain untested, as do power-loss durability, abrupt process/actor cleanup, the experiment driver, addon loading, large fixtures, and performance. The writer still has no cleanup authority. Later integration must preserve the bounded progress-file policy, and checkpoint `fsyncSync` cost must be treated consistently across comparators and included in end-to-end timing.

## Review references applied

- **Code simplification:** the helper centralizes one repeated, meaningful descriptor-lifetime rule without moving authority or combining unrelated responsibilities.
- **Security and hardening:** owner identity and bounded private writes remain unchanged; the test binds its injected failure to the exact owned descriptor and preserves exact cleanup receipts. It does not claim defense against every same-uid race or prove process custody.
- **Performance optimization:** the helper is a synchronous wrapper around existing filesystem calls, with no optimization claim. Checkpoint I/O remains synchronous and must be included in later end-to-end timing.

I reviewed saved source and receipts only. I did not rerun tests or perform filesystem, process, native, application, large-fixture, or benchmark operations.
