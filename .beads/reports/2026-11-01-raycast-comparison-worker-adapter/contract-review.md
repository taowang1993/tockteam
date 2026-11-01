# Saved-Menu Comparison Worker Contract Review

**Decision:** GO for implementing and testing only the in-memory adapter over the existing dispatcher, harness, strict row codec, and progress client. This is not approval to create or launch a worker process, create a fixture, use filesystem or IPC, load native code, sample host resources or clocks, or measure a comparison.

**Review references applied:** Code Simplification, Security and Hardening, and Performance Optimization. I reviewed source and saved receipts only; no code or tests were executed for this review.

## Pins and Evidence

- [saved-menu-comparison-worker.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-worker.mjs:1), SHA-256 `879022b2217336f7127617b4636448f6914e79aaadfc533aaf8697f2a03040b8`.
- [saved-menu-comparison-worker.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-worker.test.mjs:1), SHA-256 `789e716cc1924b16aecf87ae5dcc996f1793af8d3e9efb1a0508e9fd2fb44513`.
- Reused dispatcher SHA-256 `af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd`; strict checkpoint codec `7d7d904bf936647939ad5cba3f110347fbe41a9a1e23cc63f4562e4abd97a2c7`; harness `02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda`; progress client/server `0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5`.
- Plan: [bounded-saved-menu-snapshot-batches.md](/Users/taowang/projects/tockteam/.beads/plans/2026-11-01-bounded-saved-menu-snapshot-batches.md:71), especially case-boundary progress and the separate comparison and launch gates.
- Saved primary RED `e87fc9` exited 1 because the expected parity rejection was missing; the configured parity port was never invoked. Saved GREEN `bf40d1` exited 0, 1/1, after the minimal `await runParity()` fix. The frozen GREEN manifest binds the listed source and test hashes.

**Confirmed design blockers:** 0 for this in-memory adapter. **Current implementation acceptance:** not granted; its only demonstrated behavior is parity-failure short-circuit. **Historical private behavior finding:** 1, fixed: the baseline omitted `runParity()` and proceeded to cases/progress; the configured parity rejection was never invoked. Saved RED `e87fc9` recorded the missing expected rejection (exit 1); saved GREEN `bf40d1` passed 1/1 after the minimal `await runParity()` fix. **Product findings:** 0.

## Contract and Review

The proposed four-field own-data API is a small composition layer, not a second dispatcher or transport. Keep it to `{ expectedButtons, runParity, runCase, request }`, with `expectedButtons` a safe integer from 1 through 64 and the three ports validated before any port is called. Accept trusted asynchronous functions, but reject proxies and generator forms so awaiting a generator cannot silently continue with an unexecuted iterator. The current first-party `harness.runParity` and `harness.runCase` are asynchronous methods; `client.request` is the existing closure-backed progress method.

The execution order should be fixed and sequential:

1. Await `runParity()` before sending progress or starting a case. A parity failure must propagate as the exact rejection value and stop immediately.
2. Reuse `runSavedMenuComparisonCases` rather than duplicating its three-round rotation ([dispatcher lines 1–17](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-dispatch.mjs:1)). For each `before-case`, await `request(stage, metadata)` before allowing `runCase` to start. For each `after-case`, await the validated row’s request before allowing the next case. This yields 18 case-boundary requests in the fixed nine-case order.
3. After all nine cases and their after-case acknowledgements, await exactly one `finished` request with `{ completedCases: 9 }`. Return only a frozen transcript-completion result after that acknowledgement succeeds. Do not add `actorsStopped`, `fixtureRemoved`, `resultSaved`, or a gain/assessment claim to the result.

Use the strict codec’s shared row-validation logic for the harness result’s `.row`. A small exported canonical row encoder is a good boundary: it can accept the trusted harness value, validate the exact eight fields, expected round/comparator/button count, finite timing values, zero runtime calls, and native-call array length, then return canonical JSON within 4 KiB. Have the codec’s existing checkpoint row parser share that validator so the writer and reader do not drift. Do not stringify the whole harness result: `runCase` returns a result object whose comparison row is its `.row` field ([harness lines 248–255](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness.mjs:248)).

Pass the existing `client.request` directly as the trusted request port. The client already enforces one pending request at a time, request sequence and identity, acknowledgement digest/receipt binding, callback retirement, and sticky failures ([client lines 141–238](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress.mjs:141)). The adapter should await it at each boundary, not duplicate transport checks or treat send return alone as acknowledgement. It should not catch and rewrite errors: parity, case, row-validation, before/after request, and finish-request failures must preserve their original thrown or rejected value and prevent all later work. On failure, the caller still owns harness disposal, client abort/drain, actor closure, and fixture custody.

The strict checkpoint codec has already established the canonical transcript shape, exact worker stage sequence, nine-pair rotation, and parent-control separation. Reusing the dispatcher and a shared row encoder is simpler and safer than rebuilding those rules in the adapter. The adapter is first-party orchestration; its port checks do not sandbox arbitrary callbacks or authenticate their results.

## Focused Tests and Limits

Before accepting the adapter, small tests should prove: no progress or cases before parity succeeds; exactly 19 requests in the expected order; each before acknowledgement precedes its case and each after acknowledgement precedes the next case; the finish acknowledgement precedes the completion result; a case or any request failure stops later work and preserves even falsey rejection values; invalid row shapes fail before after-case persistence; invalid port shapes are refused before invocation; and a complete 1–63-button transcript remains outside the fixed 64-button research assessment. Keep the successful path and each failure fence deterministic with in-memory ports.

The adapter adds case-boundary awaits and progress acknowledgements outside `runCase`. It must not claim those costs are included in each harness row’s restoration `wallMs`; any later end-to-end timing report needs its own explicitly scoped measurement. The plan permits case-boundary durability when final-interval instrumentation is not equivalent, with a narrower partial-progress claim ([plan lines 71–73](/Users/taowang/projects/tockteam/.beads/plans/2026-11-01-bounded-saved-menu-snapshot-batches.md:71)).

This review approves only the pure in-memory adapter and its focused tests. It does not establish persisted-file authenticity, actual ACK transport, child-process custody, cleanup, host-resource or clock sampling, native execution, large-fixture behavior, performance gain, or product readiness. Those remain separate implementation and launch reviews.
