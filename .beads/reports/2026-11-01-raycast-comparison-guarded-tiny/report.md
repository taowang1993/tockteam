# Guarded Tiny Public-Harness Checkpoint

The private nine-button harness now forwards sampling, kernel-clock, and currentness callbacks into the guarded comparison adapter. Normal setup, parity, nine rotating cases, and cleanup passed through real Node IPC. The resource-refusal attempt failed on a test expectation: it compared a persisted checkpoint stage with the unprefixed request label. The original failed run is preserved; the corrected test is source-only and unexecuted.

This is an intermediate checkpoint. Task .3.9, the parent comparison driver, and the full Raycast goal remain open.

## Implemented Behavior

The new private factory captures exact own synchronous control functions, preserves their receiver and captured values, validates their results, and observes native Promise rejections. Work currentness retains the fixture's local identity checks. Disposal runs after active work settles and bypasses resource, deadline, and external owner admission while retaining local identity, full contents, witness restoration, controller closure, and complete prior-receipt checks.

The factory uses the same pure work-port helper covered by the final 17-test suite. Its SHA-256 is 38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60. The original tiny factory cbee6636 and shared protocol, collector, resource, deadline, and custody modules are unchanged.

## Recorded Verification

| Check | Actual Result | Scope |
| --- | --- | --- |
| Constructor Cycle | 0/1, then 1/1 with the same test | Genuine pure test-first cycle |
| Constructor Boundaries | 8/8 | Intermediate factory version 3c89703c |
| Work-Port Cycle | 0/1, then 1/1 with the same test | Genuine pure test-first cycle |
| Final Pure Suite | 17/17 | Constructor and work-port boundaries on factory 38e3c51b |
| Positive Public IPC | 1/1, original tool return 203964 | Accepted bounded characterization |
| Resource-Refusal Public IPC | 0/1, original tool return 926193 | Private test assertion failure; not accepted |
| Checkpoint File Audit | Passed, original tool return 15efe6 | Saved files and current pins only |

The six pure histories contain 29 outcomes: 27 passes and two controlled behavior failures before implementation. The two public runs contain one pass and one private verification failure. The public characterizations are not additional TDD RED/GREEN cycles.

The positive run completed three parity cases, nine rotations, 12 restores, 108 simulated controller closes, zero runtime calls, 19 parent receipts and retired ACK callbacks, 96 sample events, 48 injected kernel-clock reads, and eight fake native-hash calls. Its 130 synthetic resource records all passed. Both disposal checks left the resource-reader, observation-clock, and owner-check counters unchanged. The child closed normally with code 0 and no signal or forced stop; the parent fixture, child fixture, and private TMP directory were removed after the recorded custody and retirement checks.

## Preserved Refusal Failure

The failed run completed parity and received one durable checkpoint/ACK. The next resource check observed the injected free-memory estimate one byte below the existing 512 MiB floor. The child locally checked that the caught error was the original SNAPSHOT_RESOURCE_REFUSED object. It reported 41 resource records, with one failure, and disposal left all three work-admission counters unchanged. The child closed normally with code 7, no forced stop, and no signal.

The parent test then failed at line 57: actual worker-before-case versus expected before-case. The unchanged server intentionally prefixes persisted stages with worker-, and the codec requires that prefixed form. Assertions after line 57 did not run. The usual success-contract event is absent; the failure has six diagnostic events. A separate strict failure postflight checked that shape, all source/dependency pins, original receipts, and all three fixture/TMP absences. It records one verification assertion failure, zero behavior failures, and zero fixture-setup failures. Those observations do not turn the failed test into a passing result.

The separate corrected file in source-only/resource-refusal-02.test.mjs changes only that expected literal to worker-before-case. It is 7,586 bytes, SHA-256 8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d. It has only been syntax-checked and source-reviewed. The prior GO is consumed. A future attempt needs a new exact freezer profile, fresh source and caller checks, and a separate launch review. No producer was automatically retried.

## Evidence and Review

The checkpoint preserves 196 immutable proof leaves: 94 from six pure roots and 51 from each public root. It preserves 24 original pure-run API-return objects in one history file and compares their serialized bytes with the recorded audit-program JSON input. The eight IPC API returns are joined directly to their individual saved raw files. These are 32 consistency joins; they do not authenticate the source of an API return. Other preparation and review records are included separately. The original failed test, failed return, strict failure postflight, and unexecuted correction all remain distinct.

Each public root pins 44 source copies, the staged runtime, unchanged external custody helper, public-source and package audits, module-format records, and its exact invocation. Each external check passed 45 local plus 178 external checksum entries. Fresh checks cover 131 source files, 46 package files, 14 aliases, 12 package roots, and 51 recorded resolutions. The audits retain their historical source heads and the package audit's recorded directory-listing deviation; no general runtime-closure or package-origin authentication is claimed.

Independent reviews applied code simplification, security and hardening, and performance optimization. The positive result is accepted. One private verification P2 remains open: the corrected refusal test has not completed its remaining assertions. Source review's broader guarded-wiring verification item is therefore only partly resolved. No product defect was confirmed in these runs.

The launch and refusal-caller notes had historical prose corrected before the affected launches. Their original drafts are preserved. These edits changed no code, command, deadline, resource floor, or approval scope. Earlier unexecuted metadata-verifier drafts are also retained. Static review found that one draft counted pure-run receipts without cross-comparing their objects; that draft was never run. A second unexecuted draft assumed the JSON occupied the entire recorded declaration line; its parser was aligned with the exact fixed declaration suffix before use. The current checker parses only the JSON prefix, compares the serialized objects, verifies the top-level summary against the validated runs, and reconstructs the exact external checksum manifests before validating saved receipts.

## Limits and Continuation

The observer wall/gap values remain fixed at 7/9. Resource estimates and the observation clock are injected; native hashing uses Node crypto with simulated native counters. Full resource histories remain in child memory; the saved evidence contains a synthetic summary. No actual host-resource availability, native-addon execution, benchmark result, performance gain, or full-size behavior is established.

The saved-files verifier checks the archive without importing application, fixture, or test sources or contacting saved actors. Hashes and portable metadata confer no origin, live-custody, or cleanup authority.

The source head for this checkpoint is 2d219e0b4c430e090e691ac3217188139ec31df3. Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f; compatibility ledger SHA-256 remains 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257. The 735.324 ms issue, full-size fixture and native/resource/timing work, application/build/installed/provider/human acceptance, and the full 37 groups / 131 clauses / exactly three exclusions plus approved extras remain incomplete.
