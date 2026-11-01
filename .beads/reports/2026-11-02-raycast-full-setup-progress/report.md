# Full Setup Progress Preparation

The pure setup-progress helper now sends at most one request at a time and retains only the latest queued observation. Drain closes admission and waits for the accepted requests to settle. The fixed budget is 64 requests.

The focused Node run passed **13/13 tests**, with zero skips, cancellations, todos or asynchronous warnings. It covers copied metadata and retained receiver, latest-only coalescing, queued drain, pending validation failure, Error and all five falsy rejection reasons, synchronous queued-send failure, the 65th-request refusal, reentrant calls, and input/Promise shape boundaries.

Two genuine test-first cycles are preserved: idle dispatch failed before implementation and then passed; accepting a new observation while busy failed before coalescing and then passed. Across those four primary runs and the final aggregate there are 17 historical test results: 15 passes and 2 expected development failures. All 20 original freeze/checksum/test/postflight API returns are saved.

The test execution used the frozen 6,082-byte implementation (`5e0d7f11…`). The current 6,513-byte file (`1ffb9d2a…`) adds only the Promise contract comment. The complete executable text was compared byte for byte and has the same hash. Tests were not rerun for that comment-only change.

The request port is trusted and must return an ordinary native Promise with the captured constructor/species shape. Validation happens before subscribing; unsupported Promise subclasses, wrappers or constructor accessors may leave their underlying rejection unobserved. Drain covers accepted request Promises and provides no proof that native send callbacks, client/control callbacks or actors have retired. Those obligations remain with the worker integration.

Independent review applied simplification, security/hardening and performance perspectives. One documentation finding led to the explicit Promise contract; no implementation body changed. Three transcription errors in the first review were corrected in a new review file, with the original retained. There are zero remaining source or product findings within this pure scope.

A proof-freezer preparation attempt failed its remaining three-file cardinality assertion before creating the proof directory or executing tests. The failed program and exact return are retained. A corrected freezer produced the successful aggregate; this preparation failure is not a test-first failure or a product defect. The unused standalone-verifier draft was corrected for the actual Node summary format, lineage fields and saved-receipt checks before its first execution; the draft and selection note are retained.

This checkpoint uses source HEAD `c4958b2521ba2d483bd5fd865048d6491b8c5360`. Product HEAD `e78fb59dd37f3c8fab007af59a57cff6dcfd633f` and compatibility-ledger hash `09957d93…` remain unchanged. The archive verifier reads saved files and metadata without importing the helper, replaying tests, following historical external paths or inspecting actors.

No setup, public TypeScript module, full recipe, physical fixture, native addon, host-resource sampler, fixture clock, benchmark, GUI or app ran in this checkpoint. Historical admission testing invoked setup only for six deliberately denied first callbacks. Positive full setup has not been observed.

The parent setup-probe task remains open. Next: implement and review the new setup/dispose-only worker and supervisor, retain cleanup ownership before awaiting setup, keep progress in a separate parent-owned root, and verify native/client drains and actual actor close independently. A separately reviewed, single fresh setup attempt must preserve the existing resource floors and cleanup rules. The full 37-group, 131-clause goal, exactly three exclusions and approved extras remains incomplete.
