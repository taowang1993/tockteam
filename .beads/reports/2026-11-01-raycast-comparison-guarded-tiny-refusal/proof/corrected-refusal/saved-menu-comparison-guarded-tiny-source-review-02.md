# Guarded Tiny Harness Source Review 02

## Scope

I reviewed the current guarded tiny factory, its shared private work-port adapter, the frozen pure-port tests, the proposed positive and resource-refusal IPC cases, and the parent guarded comparison wrapper. Current HEAD is 2d219e0b; the guarded factory is saved-menu-comparison-guarded-tiny-harness.mjs (22,185 bytes, SHA-256 38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60). The original tiny factory remains unchanged at cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2.

The saved pure-port run 31e26c passed 17/17 with no skips or cancellations. Its frozen manifest pins the current 38e3c51 source and four selectors: the work-port test, work-port boundary test, constructor test, and constructor-boundary test. The manifest records synthetic ports only and no fixture creation. The new positive and resource-refusal IPC test files are present but have not been run.

## Findings

1. **[P2] Keep the actual factory wiring as a required verification gate — guarded tiny factory lines 90-117, 158-223.** The 17/17 run verifies the shared createGuardedTinyControlPorts helper and constructor checks, but it never calls the tiny factory’s setup, parity, case, or disposal methods. The new IPC test sources cover those paths, including an after-parity resource refusal, but no saved run yet proves the factory passes the ports to the comparison harness correctly or that disposal bypasses work-admission ports after a failure. Before accepting this wiring, run the separately reviewed bounded positive and resource-refusal cases and check that they preserve the complete receipt on failure and leave control counters unchanged during cleanup. This is an open verification finding, not a source or product defect.

**Counts:** 1 current verification finding; 0 confirmed source-correctness findings; 0 product findings. The helper-level behavior from review 01 is now covered by the pure-port suite; actual tiny-factory wiring remains unverified.

## Source Review

The helper captures exact own-data callback functions, preserves their original receiver, requires a synchronous boolean active-work predicate, and gates callback calls before incrementing counters. It observes ordinary native Promise rejections and rejects unexpected Promise or thenable results without reading thenable getters. The tiny factory supplies a closure over workActive and disposeAttempted. Its withWork wrapper sets and clears workActive in finally, including rejected setup, parity, and case work. Disposal refuses while work is active; once disposal starts, local parent/root identity checks remain available while the external work-admission callback is bypassed.

Fixture cleanup remains receipt-gated: the owner-pinned root is created before the witness, acknowledged write steps refresh only a complete known receipt, and disposal requires drained/restored hooks, zero descriptors/handles/pending work, restored bindings, disposed comparison harness, and closed menus before checking and removing the exact receipt. If a resource refusal follows a mutation that has not been captured, the last receipt will not match and the fixture is preserved. The child source performs setup and parity before the resource-refusal mode lowers its synthetic free-memory value; that mode then expects refusal at before-case, one acknowledged checkpoint, no case completion, and cleanup outside the failed work policy.

## Review Perspectives and Limits

- **Simplification:** Sharing one helper between the tiny factory and pure tests avoids duplicated callback policy. The helper remains small and owns one clear responsibility.
- **Security and hardening:** These are trusted first-party ports, not a sandbox. The shape checks prevent accessor/proxy execution and reject unsupported callback forms, but ordinary functions can still cause side effects. The child controls only its private synthetic fixture and uses bounded output and ownership checks; the prepared tests do not authorize broader cleanup or actor probing.
- **Performance:** The harness is fixed at nine buttons and twelve parity/case runs. Observer values and hashing/thread counts are synthetic; there is no timing or performance result.

No source or test was executed during this review. The 17/17 proof covers the pure helper and constructor boundaries only. The prepared IPC positive and refusal tests still need their own review and one-shot runs before the factory wiring can be accepted. Actual native hashing, host resource and clock measurement, benchmark gain, and broader .3.9 completion remain unverified. This review grants no launch approval.

All three review references were applied: code simplification, security and hardening, and performance optimization.

