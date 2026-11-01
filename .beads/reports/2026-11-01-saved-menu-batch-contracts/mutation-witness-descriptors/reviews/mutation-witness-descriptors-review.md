# Saved Menu Fixture Mutation Witness Descriptor Review

## Verdict

**Current findings: 0. Product findings: 0.** The private synchronous descriptor slice is consistent with its bounded source-stage contract. Four historical test-draft findings are recorded below as fixed. This is not approval of public setup, the full fixture builder, asynchronous filesystem APIs, FileHandle coverage, large fixtures, native-addon loading, or performance.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Historical Private Test Findings — Fixed

1. **[P2] Descriptor-test cleanup could trust stale restoration state — fixed before execution.** The original descriptor-test draft could carry `restoreConfirmed` from the successful body into `finally`; it now resets that flag before attempting final hook restoration and verifies restored bindings before permitting cleanup (`saved-menu-fixture-mutation-witness-descriptors.test.mjs`, lines 244–255). The old draft is preserved at `work/saved-menu-fixture-mutation-witness-descriptors-draft-01.test.mjs`.

2. **[P2] Descriptor-test cleanup marked an fd closed before checking EBADF — fixed before execution.** If the close check failed, the draft had already marked the record closed and could skip a safe cleanup attempt. The current `closeObserved` confirms `EBADF` before setting `record.open = false`; the finalizer also checks the cookie and closes only through the witnessed wrapper (lines 114–120, 240–255).

3. **[P2] Foreign-descriptor test omitted its captured writer — fixed before execution.** Its captured `native` table did not contain `writeFileSync`, so control-file setup would stop before the intended refusal case. The released test captures it and uses it to create the pre-sealed control file (`saved-menu-fixture-mutation-witness-foreign-descriptor.test.mjs`, lines 24, 106–123). The preserved draft is `work/saved-menu-fixture-mutation-witness-foreign-descriptor-draft-01.test.mjs`.

4. **[P2] Foreign-descriptor test reread the control file by path after latching failure — fixed before execution.** That path read could re-enter the hooked open path and report an unrelated refusal instead of verifying unchanged bytes. The released test reads through the already tracked fd, then verifies its cookie and closes it through the hook (lines 126–149).

These were private test-harness defects found before the final execution, not runtime REDs or product findings.

## Implementation Review

The current private witness module is `work/saved-menu-fixture-mutation-witness.mjs` (SHA-256 `d397238e1e3600e3dfcac7160cac92d203bd78f6cc80f3005190ef5d3d9c44d6`). Descriptor behavior is concentrated in the `writeFile`, `descriptorNode`, `writeDescriptor`, `fchmod`, and `fsync` helpers (lines 189–273), with the two new operations installed alongside the existing source-stage hooks (lines 383–390).

The descriptor path admits only a caller-opened tracked fd for an existing witnessed node. It checks the device/inode cookie, node kind and identity before acting. A newly opened `wx` file is registered before `fstat`, represented as an empty tracked file, and can receive one bounded write. The write path preserves the native call’s arguments and return value, checks file contents and digest after the write, then updates node and descriptor identity. `fchmod` verifies the prior contents for files, performs the native operation, rechecks mode, identity and contents, then updates both records. `fsync` checks the node and descriptor before and after the native call and re-verifies file contents. Descriptor records remain present on post-open validation failure; restoration is refused until all tracked descriptors have been closed. These paths fail closed rather than claiming ownership when a descriptor or file changes unexpectedly.

The separation is proportionate to this stage: the existing source-path writer remains intact, and the added helpers model the distinct fd overload and its lifecycle. The shared descriptor validator avoids repeating the ownership checks. The implementation is bounded by the existing entry/file/aggregate/event/descriptor limits; the test uses only 51 bytes of file data and a 25-byte control file. No performance comparison was run, and these checks do not establish the overhead of descriptor instrumentation at full-fixture scale.

## Saved Verification

The first descriptor selector exposed the intended old-stub refusal (`a75d20`, exit 1); after the implementation change, the same selector passed (`074b48`, exit 0, 1/1). The final saved combined execution `work/saved-menu-comparison-mutation-witness-descriptors-regression-01.noindex/exec-result.json` is exit 0 with 7/7 tests and no skips, cancellations, or todos. It combines the source lifecycle, source-boundary cases, descriptor write/flush lifecycle, and foreign-root fchmod refusal. The frozen manifest pins the implementation, all four selectors, supporting hook and promise modules, receipt helper, preparer, FileHandle reference, and staged Node; the external preflight reports all 13 pins verified.

The final run verifies the foreign fd remains open and tracked through refusal, the 0600 control file’s mode, owner, and bytes remain unchanged, the fd closes through the wrapper, bindings restore, and both independently receipted roots are removed. The positive descriptor case verifies one directory fd and two file fds, 10 preserved native return values, Buffer and UTF-8 writes, fchmod/fsync, full byte/hash receipts, zero remaining descriptors, and unchanged quiet-read event state. This is finite private filesystem evidence only.

## Remaining Limits

This slice does not implement path-based chmod, rename, rm, arbitrary write APIs, promise-based filesystem mutation, FileHandle tracking, full fixture setup, or actor custody. The selected unsupported operations continue to fail closed. The foreign-root test intentionally proves refusal and preservation with a pre-sealed control file; it does not establish a general filesystem sandbox. No full builder, host resource sampler, native addon, large fixture, or performance measurement was run. The full goal remains open.
