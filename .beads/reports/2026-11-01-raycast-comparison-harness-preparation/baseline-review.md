# Saved Menu Comparison Harness IPC Baseline Result Review

## Result

**Confirmed expected RED.** Current review findings: **0**. Product findings: **0**. The one test failed only at the intended full-row oracle, after the IPC checkpoint and cleanup path completed.

The frozen source-set checks all passed: the proof root's SHA-256 file verified the 24 copied sources and frozen manifest, and the external preflight checked those 25 files plus the external fixture helper. The frozen manifest pins source head `c7498be137acd4165ef904db46d8e3daba71e67b`, product source `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, the test SHA `b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a`, and the unchanged synthetic child SHA `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`.

The actual baseline invocation was chunk `904c28`, exit 1: one test, zero pass, one fail, with no skips, cancellations, todos, or fixture-setup failures. The failure is at test line 59, where all nine synthetic rows report `wallMs: 1` and `maxEventLoopGapMs: 1`, while the requested future harness oracle expects 7 and 9. The output identifies this single deep-equality assertion as the failure. This is the planned baseline gap, not evidence that the public comparison harness ran or failed.

## IPC and Cleanup Evidence

The result shows one real first-party Node child and real parent/child IPC, but the child remains the synthetic worker. It completed successfully with code 0 and no signal. All 19 progress acknowledgements and callbacks retired, the parent drain fulfilled, the release callback retired, and the exact owned listeners were removed. The child output diagnostic retained 11,037 stdout bytes with no truncation and zero stderr; the child reported 19 progress callbacks, two control callbacks, a settled drain, and no harness contract.

The actor helper removed its empty private TMP after close and callback retirement. The outer fixture helper removed the 11,052-byte known parent fixture against its prior complete receipt after witness drain/restoration and quiescence checks. The saved result records no forced signal. The independent postflight return (chunk `825b8b`, exit 0) reports 24 source files rechecked with original/copy identities matched, one behavioral failure, zero fixture setup failures, the child closed, and the fixture and TMP absent.

Saved return objects, reviewed as data only:

- Freeze: chunk `4729f7`, exit 0; 24 sources and a 21,291-byte frozen manifest.
- External preflight: chunk `f33b08`, exit 0; all 26 checks passed.
- Test: chunk `904c28`, exit 1; exactly the expected row assertion.
- Postflight: chunk `825b8b`, exit 0.

I did not rerun or import the test, freezer, child, harness, or application. These saved records and local hashes document the result; they do not independently authenticate tool origin or provide authority over any later filesystem state.

## Historical Private Findings — Fixed Before This Run

1. **[P2] The earlier private actor helper could release after a remembered readiness fault.** Controlled-port RED `152b08` reproduced it; GREEN `0a28a4` passed after the pre-release guard. This was fixed before any real IPC run and is not a product finding.

2. **[P2] The first test draft contained conflicting row expectations.** Its old 1/1 expectation conflicted with the intended 7/9 oracle. The draft is preserved as inert text; the test expectation was corrected before execution. This was a test-draft issue, not a behavioral RED.

3. **[P3] The earlier test title overstated the baseline as an already-connected harness.** Before freezing, it was changed to “comparison IPC must satisfy the public harness observations and cleanup contract.” This was an evidence-label issue, not a behavioral RED.

## Remaining Scope

This result establishes only the expected synthetic-child baseline and its small IPC, checkpoint, and cleanup path. The actual comparison harness, parity flow, controller restoration, native addon, host resource and clock sampling, performance, full-size fixture, and later GREEN integration remain unverified. All seven assessment controls remain false; `.3.7`, the 735.324 ms issue, and the full goal remain open. The next implementation must receive its own source and launch review.
