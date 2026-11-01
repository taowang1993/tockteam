# Saved-Menu Comparison Worker IPC

The comparison worker now runs a complete nine-case synthetic transcript over actual first-party Node IPC. The parent writes each checkpoint, reads its bytes and full file identity before acknowledging it, waits for actual child and callback retirement, and then validates the saved transcript through the existing collector.

The unchanged primary test passed once: 19 checkpoints and acknowledgements, nine canonical rows, a normal child close, retired native callbacks and parent drain, removed owned listeners, and receipt-based checkpoint-fixture and empty-TMP cleanup. The rows use constants and a no-op parity port. Their timing, native-call, restored-button, and controller-count fields are format-test data.

| Execution | Scope | Passed | Failed | Meaning |
| --- | --- | ---: | ---: | --- |
| Release Guard Red | Controlled injected ports | 0 | 1 | A remembered readiness fault still permitted release |
| Release Guard Green | Controlled injected ports | 1 | 0 | The same check passed after the pre-release guard |
| IPC Baseline Red | Actual first-party IPC | 0 | 1 | The generic child emitted two checkpoints; the test required nineteen |
| Comparison IPC Green | Actual first-party IPC | 1 | 0 | The unchanged test passed with the reviewed worker adapter |

The initial [launch review](no-go-review.md) found one private-harness P2 before any actual IPC run: a fault received after the first readiness message could be remembered while release still proceeded. A focused check ran the actual helper body with injected in-memory actor, filesystem, and process ports. It reproduced release after the fault; adding one remembered-fault guard before parent construction and release made the same test pass. This controlled proof launched no actual child or IPC channel. The original [extraction reference](actor-extraction-reference.txt) is saved as inert text.

After the corrected fixture received [baseline-only approval](launch-review-02.md), the generic child ran once and closed normally. Its only test failure was two versus nineteen checkpoints. After that result and cleanup were saved, the child was adapted to invoke the existing worker and received a separate [adapted-child approval](launch-review-03.md). It then passed the same primary test. Neither completed actual run was replayed.

The [result review](review.md) applies simplification, security, and performance review with zero current findings and zero product findings. It records the one fixed historical private P2. Current child SHA-256 is 7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d; the unchanged primary test is 88846eaef174f09251ca5f7f0a4dbfd9c09b263b3d56c6ba8eb3b267c12d92a0. The [contract](contract.md), [source inventory](integration-inventory.md), and [proof inventory](proof-inventory.md) retain the interface and evidence limits.

The archive preserves four executions, 92 proof leaves, and 16 original API returns: four historical test results, two passes and two expected behavior failures, with no fixture setup failures. The source audit checked every saved leaf, joined the original returns to their saved bytes, and checked all 24 current source identities. In the two actual runs, both children closed without forced signals, 21 parent acknowledgement callbacks retired, and both checkpoint fixtures and private temporary directories were absent afterward. The checkpoint removals totaled 12,253 bytes.

The [operation record](operations.json) preserves that actual audit and the [exact audit program](audit-program.txt) as data. The compact [manifest](evidence.json) and [checksum table](SHA256SUMS) bind the archive contents; original source and copy identities remain in each frozen proof record. Running shasum -a 256 -c SHA256SUMS from this report directory checks saved bytes without evaluating producer code. Saved data does not authenticate tool-return origin, establish present filesystem custody, or grant cleanup authority. Do not rerun historical producer scripts merely to refresh observations.

The actual child invokes the existing worker adapter, dispatcher, progress client/server, parent callback port, writer, and collector. The parent captures the original full seven-field file identity inside its synchronous writer callback before the server can construct an ACK. The collector later verifies those original identities, actual canonical bytes, request provenance, fixed row order, and receipts. It receives all seven assessment controls as false and returns an unevaluated assessment. Collection changes no fixture state.

The adapted child's owner-changed failure mode has not been exercised. The actual comparison harness, real parity and controller lifecycle, host resources and benchmark clocks, native addon, full-size fixture, independently authenticated assessment controls, and performance measurement remain open. A synthetic controller count is not controller cleanup evidence. The actual actor cleanup established here concerns only the newly owned IPC child and parent callbacks.

This is a finite protocol-composition checkpoint under tockteam-qwzg.8.13.8.1.9.2.3.7, which remains in progress. Product source remains e78fb59dd37f3c8fab007af59a57cff6dcfd633f; ledger SHA-256 remains 09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257. The 735.324-ms saved-menu pause and full 37-group, 131-clause goal with exactly three exclusions and approved extras remain incomplete.
