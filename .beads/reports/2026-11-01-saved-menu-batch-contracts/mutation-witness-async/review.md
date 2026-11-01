# Async Fixture Mutation Witness: Final Review

## Scope And Evidence

Reviewed the final private implementation `work/saved-menu-fixture-mutation-witness-async-implementation-draft-03.mjs` (SHA-256 `8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1`). The tested frozen copy has the same hash. Reviewed the async lifecycle test `cf71acd1ea3f490bc549a53f0b247d18bd13c35854f8aece8b55cab9252c8b43`, native rejection test `d403beb4714960ca25da5f48b3162708282ea454fbd910ebda330cda78de02fe`, controlled fault test `77b4bd481432a6edd5c53a061f8c6135f215d77a798c09f66f4437540c0fb070`, public setup test `e156c726984c5a8a6cc3cbc76f1f57e68505933faa464fc960c31cf90d78f513`, capacity-close test `a47424c402a73b31878ba732f283e8a222258e79eadeb8a95100cb5beab41157`, and error-join test `3359004ff3c375205cb9ec34d79ce37c2df9a95334eb74170d1d4422551d5dab`.

All three review references were applied: code simplification, security and hardening, and performance optimization. Final saved evidence is `work/saved-menu-comparison-mutation-witness-async-regression-03.noindex`: 13 selectors, 17 tests passed, 0 failed/skipped/cancelled/todo; the test receipts report cleanup for all 17 tiny fixtures. The 60 pinned source inputs (518,220 bytes) matched by full identity and hash before and after. The final 17th case also verifies that the original native EEXIST rejection and a later owner-guard failure both survive `drain()` in order, with the original rejection as cause, while the caller still receives the original native Promise.

The earlier regression01 combined run was 15/16. Its capacity-close test cleanup rechecked probe bindings after the observer had already restored them. The finalizer now skips that duplicate restoration path; regression02 passed 16/16, and the final regression03 passed 17/17. This was a test-teardown failure, not a product or implementation failure. No tests were rerun for this review.

## Historical Findings

All eight findings below were in private implementation or test drafts and are fixed. They are not current product findings. The draft-only implementation issues were found before their first execution; the final capacity path is covered in the saved 17/17 run.

1. **[P2] Acknowledge a newly opened file before checking its parent — fixed before execution.** In implementation draft01, the writable `openAsync` fulfillment path checked `ancestors(path)` after native open had created the file but before adding it to the witness. That necessarily treated the new child as unwitnessed. Draft02 removed that premature check; `add()` now updates and validates the parent after verifying the new file.

2. **[P2] Keep close retryable when the resource limit blocks reservation — fixed before execution.** In implementation draft02, `closeHandle` set `record.closing` before `trackAsync` checked the 128-resource limit. At capacity, close was rejected before the native call, leaving `closing` true and `closePromise` unset; the handle could not be retried after another descriptor was released. Draft03 checks capacity first. The final capacity-close test observes the refusal, closes the two descriptors, then closes all 126 handles and restores the witness.

3. **[P2] Model the hooked FileHandle and pending phases in the positive test — fixed before its first run.** The initial async test expected the observer-installed `writeFile`, `sync`, and `close` own properties to be absent, and its final state loop expected zero pending operations even for snapshots explicitly taken while operations were pending. The final test pins the selected descriptors and asserts the correct per-phase counts.

4. **[P2] Tie the positive test's cleanup proof to observed handle and hook retirement — fixed before its first run.** The initial test restored Promise spies unconditionally, compared FileHandle prototype state without recording the observer-installed own bindings, and used `handle.fd === -1` rather than a retained close-settlement record for its final cleanup condition. This weakened the test's evidence about observer restoration; it did not demonstrate an unsafe production deletion. The finalizer now closes each handle once, records and checks its close settlement and selected method descriptors, requires observer/spy restoration, and removes only after an exact independently checked receipt.

5. **[P2] Use the actual roster receipt shape and selected FileHandle bindings in fault tests — fixed before their first run.** The first fault-test draft expected the root entry as `.` instead of the helper’s empty path and compared the entire FileHandle own-property set, including unrelated Node internals. The final tests assert the actual receipt path and pin only the three selected hook descriptors.

6. **[P2] Make the public setup fixture reflect its real contract — fixed before execution.** The first public setup draft omitted the root receipt entry, did not verify all five Promise bindings, and supplied a launch record without the required normalized `launchType`. The final test checks the root row and Promise bindings and supplies the valid launch shape; its saved selector passed.

7. **[P2] Record capacity-test resources before fallible probes and use the correct handle record — fixed before the combined run.** The early capacity fixture registered a returned FileHandle only after assertions and `fstat`, delayed probe metadata until a Promise continuation, and checked bindings through the wrong record shape. Its final form records the handle/descriptor immediately, retains probe data on the same record, and runs cleanup through those retained handles.

8. **[P2] Make capacity-test teardown idempotent after normal restoration — fixed after the 15/16 run.** The regression01 finalizer repeated a probe-binding assertion after normal observer restoration, causing the single failed test. Regression02 added the `!observerRestored` guard around that recovery path; the unchanged test body then passed, and regression03 also passed.

**Historical findings: 8 total (2 implementation, 6 test-only); current confirmed findings: 0; product findings: 0.**

## Current Boundary And Remaining Limits

The implementation keeps the synchronous planners and adds a serialized async path with a reserved pending token, ordinary-native-Promise observation, bounded resource/event/file counts, and failure latching. Close remains available after a failed mutation so owned handles can drain. The async surface is limited to `mkdir`, `open`, `rename`, `chmod`, and `rm`, plus FileHandle `writeFile`, `sync`, and `close`. It is a trusted first-party setup witness, not a same-UID sandbox or a wrapper around every FileHandle operation; callers must use the admitted methods and preserve uncertain trees. The parent worker still needs to bound `drain()` and authenticate its own actor/cleanup evidence.

The verification covers small private filesystem fixtures and selected public `UserRaycastInstall`/catalog setup. It does not run the full fixture builder, load a native addon, read host resource or clock APIs, benchmark, query processes, or prove parent-worker custody. Those remain separate gates. The implementation has bounds, but this evidence makes no performance claim.

**Verdict:** no current blocker in this finite observer review. The 17/17 saved run supports only the reviewed small mutation-observer scope; it does not grant full-builder, native, performance, or launch approval.
