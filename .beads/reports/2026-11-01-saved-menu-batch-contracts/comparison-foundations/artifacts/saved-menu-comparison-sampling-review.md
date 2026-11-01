# Saved Menu Comparison Sampling Review

## Result

**Current findings: 0.** The pure sampler correctly constrains the private measurement protocol and preserves its opaque read/hash values. The final saved contract suite reports 14/14 passing. This supports only the synchronous sampling contract; actual catalog wiring and resource/clock behavior remain unverified.

## Contract Review

The constructor copies a bounded, dense, own-data list of unique IDs (maximum 64) and accepts only the three explicit comparator names plus synchronous sample/clock function ports. Current-node reads must arrive in exact order. Derived batches must contain the next one-to-eight unique IDs in that same order, and each active batch permits exactly one correctly sized hash operation. Sampling events are frozen and bounded to four per group; the diagnostic kernel spans are bounded to one per group.

For the current-node path, the helper brackets each eight-ID group and measures only its terminal snapshot as the kernel diagnostic. For derived paths, it brackets the group's framed hash operation. It preserves the original read object and the hash result by reference. The final-group trace and the 64-ID/eight-group bounds are exercised in tests. These kernel spans are intentionally comparator-specific; only the shared end-to-end observer can support a comparison.

Failure handling is fail-stop. A first sample, clock, read, hash, order, reentrancy, or completeness error is retained; cleanup attempts the open group's `after-group` sample without replacing that first error. Later reads, hashes, and completion checks are fenced. Promise-returning ports fail synchronously; ordinary native Promise rejections are observed through the shared descriptor-checked observer. The helper neither coerces clock values nor invokes thenable hooks on ordinary sample return values. Returned trace and timing metadata are bounded frozen copies.

The frozen cycle-03 result `d2918c` exits 0 with 14/14 passing across the four focused selectors. Its tests cover the maximum 64 IDs, nine IDs across a full and partial group, the exact equal-count sample/clock order for all three comparators, opaque result preservation, ID/batch shape and ordering, one-hash protocol, failure latching and cleanup, reentrancy, decreasing/invalid clocks, and rejected native Promises. The three saved cycles are preserved: missing-schedule 1/1 after fix; cleanup/fence 3/3 after fix; and validation 14/14 after a 5-pass/9-fail RED. No test, source, or native execution was repeated for this review.

## Trust and Limits

The port and callback boundary is explicitly trusted first-party code. The helper is not a sandbox for proxies/getters in the options object, malicious custom thenables, or a callback that mutates its input. Altered native Promise shapes are refused without attaching the ordinary-Promise rejection observer; only ordinary native Promise rejections are covered by the saved tests. Production wiring must pass the original catalog method with its receiver intact and keep the derived read/hash callback bound to the exact private catalog and native/Node adapter being measured. The saved pure tests use fake clock, samples, reads, and hash callbacks; the `batched-native-four` label does not indicate a loaded addon.

No actual catalog integration, host resource sample, clock sample, fixture, native module, or performance comparison is established here. The sample schedule proves equal synchronous instrumentation counts and placement, not equal work or a performance gain. A separate public-API integration check must still verify the original catalog receiver, the derived batch/hash binding, exact final-auth ID order, and no-await publication boundary before any larger comparison review.

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization.

## Reviewed Pins

| Artifact | SHA-256 |
| --- | --- |
| `work/saved-menu-comparison-sampling.mjs` | `6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392` |
| Primary test | `d3e0ffb42dd72f9a86eb7370cb4083a5d75d53228e4981cd4bede8c4dcfd04fc` |
| Failure tests | `98f22d2ca751354dda96089a99a1e5fc60a38c7488e1600352a98efab13e108b` |
| Boundary tests | `3fb99c703c18830e737443e6caf4afed53c08bed11607f3be3e11aaf9e4b13b4` |
| Synchronous-port tests | `c6895aba2b0e28c69b604ffd95293e390958d1bb89d5980c3ab518ce8789a1b4` |
| Shared Promise observer | `c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d` |
| Cycle-03 frozen manifest | `a46b08dba46c7ba79062d3e3e86a41dcfa272e5ddd096d392bfa738a1cd32a3a` |
| Cycle-03 execution receipt | `8205eb88c323f579679d96e8a22ff8f384c74feaee7169fe111f9490adb3bb4d` |
| Cycle-03 freeze receipt | `9e9a1c8c835f1e3f596a244425255c6f1a54d332c0550282b3f6b4665a092b2e` |
