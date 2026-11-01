# Saved Menu Comparison Sampling Design Review

## Decision

**GO for implementing and checking this private instrumentation contract.** The proposed boundary gives each comparator the same four synchronous resource samples and two clock reads per eight unique final-authentication IDs, while retaining the original fresh-authentication path and single synchronous final interval. This is not approval for a large fixture, native-module load, or timing run; those still need their separate launch review.

No current product finding is established by this design review. The conditions below are protocol requirements for the small implementation and its tests, not observed product defects.

## Required Protocol Conditions

1. Derive the groups from the same parity-verified, first-use order of unique final-authentication IDs. The 64-install case must produce eight groups; the nine-install small case must produce one full group and one one-item group. Do not group by commands or include discovery reads.
2. For each comparator and group, take `before-group` at the first member; take a resource sample and clock read immediately before the group's final authentication/kernel operation; take the second clock read and resource sample immediately after it; then take `after-group`. Keep this exact four-sample/two-clock order, including the last partial group. Validate the trace in small tests rather than relying on matching callback counts alone.
3. On the original path, wrap the existing catalog `savedMenuSnapshot` call and preserve its receiver, arguments, return object, and thrown error. This must remain the existing fresh install read, trust/digest check, saved-command/launch validation, and catalog namespace check. Do not add discovery work or substitute a previously captured digest.
4. On the derived path, place the kernel pair around only the submitted group's framed hash operation. The group samples still bracket the whole group operation. Return the exact hash result and keep all digest/capture/index validation unchanged; no partial result, retry, fallback, or cache can authorize a member.
5. The original per-snapshot clock span is a diagnostic for its final snapshot only. Do not compare it to the derived batch-hash span or treat either kernel span as the end-to-end comparator result. The existing wall/event-loop observer must include all sample and clock overhead in each comparator's end-to-end measurement.
6. All sampling and clock calls inside final authentication/publication must remain synchronous. Preserve the existing no-await interval, generation/cancellation checks, fresh trust/member/namespace checks, and publication ordering. If a sample or operation fails, retain the first failure and make the case unevaluated; do not publish or report a favorable partial matrix.

A small shared synchronous sampling helper is the simplest way to prevent the original and derived wrappers from drifting. Keep it as a private test seam; it does not need to become a product API.

## Source Basis and Limits

The current restore path does a separate final `catalog.savedMenuSnapshot(id)` for each first-use install ID in `prepared`, caches only that final snapshot within the synchronous validation pass, and publishes only after all checks complete. `UserRaycastInstall.savedMenuSnapshot()` rereads the current installation, checks trust, validates saved records and launch state, and returns a fresh snapshot; `UserRaycastInstallCatalog.savedMenuSnapshot()` then checks namespace. This makes the proposed original-path wrapper a meaningful boundary around the existing operation.

The design relies on the already-reviewed synchronous, bounded resource sampler and on the small private catalog/hash adapter retaining the same file-mode module instance and validation. The sample schedule proves equal instrumentation count and placement, not equivalent application work; the paired end-to-end measurement and parity pass must establish that separately.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. No code, test, resource API, process, fixture, addon, or benchmark was run or changed for this review.

## Reviewed Pins

| File | SHA-256 |
| --- | --- |
| Approved experiment plan | `feb816dd536c7d141a2f656961de8769363ca9f77a338e0afcde35f60ad21e65` |
| `src/user-raycast-install.ts` | `85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010` |
| `src/user-raycast-catalog.ts` | `6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4` |
| `src/user-raycast-desktop-menus.ts` | `2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69` |
| `src/user-raycast-desktop-menu.ts` | `38f44c1da6e5c477958f50733b75e463ccf5d6f57a1cdd0749698474f5499164` |
| Checked artifact reader | `7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5` |
