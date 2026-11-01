# Saved Menu Comparison IPC Result Review

## Result and Scope

**Current findings: 0. Product findings: 0.** The bounded adapted-child test passed once: actual execution chunk `5238d3`, exit 0, one test passed with no failures, skips, cancellations, todos, or warnings. The read-only source postflight (`0e3658`, exit 0) confirmed the 24 pinned source originals and copies, runtime, external helper, ledger, and clean repository state, and confirmed the test fixture and private TMP were absent. This review used the saved execution and postflight records; it did not rerun code or query any process.

The actual child used the adapted source and invoked the reviewed comparison-worker adapter over IPC. The parent used the real checkpoint writer, captured each full file identity and receipt before acknowledging it, and collected the transcript only after child retirement. The test verified 19 requests and acknowledgements, retired callbacks, fulfilled parent drain, real child close with no forced signal, owned-listener removal, and receipt-based fixture and empty-TMP cleanup. The strict collector returned nine rows in the required rotation, matched the original pre-ACK receipts and identities, reported all assessment controls false, and left the fixture mutation count unchanged. The run is a successful tiny IPC composition check with synthetic observations.

## Reviewed Pins

The current bytes still match the reviewed launch decision:

- Child `work/saved-menu-comparison-ipc-child.mjs`: `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`.
- Parent test `work/saved-menu-comparison-ipc.test.mjs`: `88846eaef174f09251ca5f7f0a4dbfd9c09b263b3d56c6ba8eb3b267c12d92a0`.
- Actor fixture `work/saved-menu-comparison-ipc-fixture.mjs`: `4400a170e18c068fa0f569a48dad2b3f1bff8253ebec943b0e8c84bb5d2af6e6`.
- Worker adapter `work/saved-menu-comparison-worker.mjs`: `450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a`.
- Collector `work/saved-menu-comparison-collector.mjs`: `af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f`.
- Contract `work/saved-menu-comparison-ipc-contract.md`: `c457e196d25af8a8f75c49f5cead013977480ebc0cf8635fdaf66fcadc7c0447`.
- Green freezer `work/freeze-saved-menu-comparison-ipc-green-proof.mjs`: `64d4db79ffbe1c4c301ed047bec81a0c492895e466771156983398dc695a93f8`.
- Prior launch review `work/saved-menu-comparison-ipc-launch-review-03.md`: `1fe604e007d5d9ceb3caa560cad72327c776f4fb2d3c45a1f0a451996ec48356`.

All three review perspectives were applied: code simplification, security and hardening, and performance optimization.

## Historical Finding — Fixed

1. **[P2, private IPC fixture] A remembered setup fault could previously be followed by release.** The controlled injected-port regression reproduced release after a readiness fault (`152b08`, exit 1); adding the pre-release `faulted` check made the same regression pass (`0a28a4`, exit 0). The current fixture checks that state before parent creation and release. This was fixed before the actual adapted-child run and is not a product finding.

The separate generic-child baseline (`30c052`, exit 1) failed only the expected two-versus-nineteen request-count assertion. Its actor closed normally and the original callbacks, listeners, TMP, and known checkpoint fixture were cleaned up. That baseline was not replayed; its intentional RED is not a current defect.

## Limits and Next Gates

The nine rows use a no-op parity port and fixed synthetic values, including `1`-millisecond fields and native-call counts. The test does not run the actual comparison harness or parity logic, inspect host resources or clock readings, load a native addon, or measure performance. It also runs only the `saved` mode; the owner-changed mode and its failure path remain unverified. The seven assessment controls stay false, so the collector does not evaluate a gain. These are explicit scope limits, not failures of this small IPC proof.

This result supports only the exact synthetic IPC, writer, acknowledgement, checkpoint, collection, and cleanup path exercised by this one test. Actual harness/controller lifecycle, real parity and resource sampling, independently proven assessment controls, native integration, performance measurements, larger fixtures, and the broader `.3.7` and full-goal work remain open. No broader launch or completion claim follows from this pass.
