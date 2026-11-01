# Comparison IPC Owner Refusal

One tiny first-party IPC owner-refusal characterization passed. The original synchronous parent writer rejected the changed owner before opening a checkpoint. The child received no acknowledgement and no continued packet, observed the parent stop, drained, and closed with code 7 and no signal.

## Verified Outcome

- Actual execution: b37c11, exit 0; one test passed, no failures, skips, cancellations, todos, or warnings.
- Exactly one writer attempt; the same original AssertionError reached rejected parent drain. Zero checkpoint acknowledgement sends or callbacks.
- Real child close; no forced signals; release and stop callbacks retired; owned listeners removed.
- The prelaunch known receipt and mutation count remained unchanged. The one-file, 72-byte fixture and separate empty private TMP directory were removed through the existing ownership and quiescence checks.
- Read-only postflight 895006 and independent audit ae521b matched all 24 source originals and copies, runtime, external helper, ledger, and repository state, plus the two expected directory absences. The audit bound 31 proof leaves and joined four saved tool-return files byte-for-byte to their original operation returns.

## Evidence

The proof directory preserves the frozen sources, owner-refusal contract, one-attempt launch review, exact invocation, checksums, and original freeze, preflight, execution and postflight returns. review.md contains the independent all-three-perspective result review: zero current findings and zero product findings. audit-program.txt is the exact read-only audit program stored as data; this publication does not evaluate archived producer or audit programs.

The source repository head was 8a416362b8fdc3b23f6f8f132daa1ae1e3fef14a. Product source e78fb59dd37f3c8fab007af59a57cff6dcfd633f and compatibility ledger 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257 remain unchanged. The earlier positive nine-row transcript is separately preserved at that source-head checkpoint and was not rerun.

## Limits and Next Gate

This is characterization of existing refusal behavior, not a new RED/GREEN cycle or a product fix. The prior private readiness-release P2 was fixed before this run and is recorded as historical. All seven assessment controls remain false. No actual comparison harness or parity, restored-controller lifecycle, native addon, host resource read, benchmark clock, throughput, full-size fixture, installed application, or full-goal acceptance is established.

The comparison-worker evidence task, parent driver, 735.324 ms performance issue, and full 37-group/131-clause goal with its exact three exclusions and approved extras remain open. The next integration gate is the actual comparison harness through the existing worker and parent checkpoint path, with synthetic clock and native ports labeled explicitly until separately admitted.

Standard SHA-256 checks verify archived bytes. Saved tool returns, hashes and frozen copies do not by themselves authenticate operation origin, establish live filesystem custody, or grant cleanup authority. Do not rerun these historical producer scripts or query retired actor identifiers.
