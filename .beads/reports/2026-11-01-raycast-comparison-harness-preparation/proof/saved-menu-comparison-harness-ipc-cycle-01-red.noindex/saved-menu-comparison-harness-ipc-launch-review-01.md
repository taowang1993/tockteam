# Saved Menu Comparison Harness IPC Baseline Launch Review

## Verdict

**GO for one expected-RED baseline attempt only**, after the exact 24-file freeze and external preflight pass. The current source-only review finds **0 open findings** and **0 product findings**. This does not authorize a GREEN integration, another attempt, or any broader comparison work.

I reviewed the code-simplification, security-and-hardening, and performance-optimization references. I read the contract, primary test, unchanged synthetic child, actor fixture helper, and freezer. This review did not execute or import the test, freezer, child, or application modules.

Reviewed pins:

- Primary test: `work/saved-menu-comparison-harness-ipc.test.mjs`, SHA-256 `b2844d0ee29930849fa380f691a848fd536b005fe3012496a14a98c336c5063a`.
- Child: `work/saved-menu-comparison-harness-ipc-child.mjs`, SHA-256 `7a4c9ed9168b4aa88ef61fb4bd46405f05b33ebd46ba51bf3654bd6c13ff519d`; it is the unchanged synthetic child.
- Actor helper: `work/saved-menu-comparison-harness-ipc-fixture.mjs`, SHA-256 `e3523bfc395a791a6e239be4589b9ff0e1ed80eefb5627ef38f0fd8a4fd51af3`.
- Contract: `work/saved-menu-comparison-harness-ipc-contract.md`, SHA-256 `49b602c2351a19c8ada7defb073ecb96077134832fd9dd43523c8678be65290f`.
- Freezer: `work/freeze-saved-menu-comparison-harness-ipc-proof.mjs`, SHA-256 `973c6e7041754c9cde833f9d4abb53da4c425f7d290f9057258fbe8fb87665f4`.

## Why This Baseline Is Bounded

The current child produces nine synthetic rows with `wallMs: 1` and `maxEventLoopGapMs: 1` (child lines 113–124). The test expects the future harness observations of 7 and 9 at its full-row assertion (test lines 59–63). The expected failure therefore tests the baseline gap; it does not represent a failure in the comparison harness, which is not connected yet.

That row assertion comes only after the test has required all 19 writer receipts, pre-ACK reads, acknowledgement callbacks and correlated acknowledgements, child completion, and a strict collector result (test lines 17–57). The actor helper waits for the real child close, control and acknowledgement callback retirement, parent drain, delivery observers, listener removal, and an empty private TMP directory before returning (fixture lines 180–244). If the row assertion then fails, the outer fixture helper drains and restores the mutation witness and removes the fixture only when its original complete receipt, quiescence checks, identity, and bytes still match (IPC fixture lines 61–120). If cleanup cannot be confirmed, it preserves the root.

The new actor helper changes the known IPC actor only by exporting it under the new name, selecting the new child filename, and adding bounded output retention for diagnostics. Captured child output is capped at 32 KiB stdout and 8 KiB stderr; the existing lifecycle and cleanup logic is unchanged. The child and frozen dependency set do not import the public harness, catalog, native addon, or benchmark clock. The test's all-false assessment controls and tiny nine-button fixture keep this run unevaluated and resource-free.

## Freeze and Launch Conditions

The reviewed freezer accepts a strict new RED-root basename, pins the exact clean source head, runtime, ledger, external fixture helper and all 24 copied files before creating the root, and uses bounded checked reads with no-follow file opens. It creates a private root, writes exclusive mode-0600 copies with fsync/close and identity readback, then checks source pins, root identity, ledger, and clean repository state again. Its invocation records the staged Node runtime and exact test selector. No test runs during freezing.

The actual test launch should use the contract's isolated environment, preserved HOME, fixed staged Node, and the test timeout. Run only the exact selector once after freezing and external checks succeed. Preserve the actual exit and cleanup result; do not retry automatically. The expected nonzero assertion is acceptable only if the saved result shows it was the 1/1 versus 7/9 row comparison after the required acknowledgements and actor cleanup, with no setup or cleanup failure.

## Historical Private Findings — Fixed

1. **[P2] A readiness fault could previously be followed by release.** The controlled-port regression reproduced release after a remembered fault (RED `152b08`, exit 1); the pre-release guard made the same check pass (GREEN `0a28a4`, exit 0). This private actor-helper issue was fixed before any real IPC run and is not a product finding.

2. **[P2] The initial test draft had conflicting row expectations.** Its old 1/1 expectation conflicted with the intended 7/9 oracle. The draft was preserved, and the expectation was corrected before execution. This was a test-draft issue, not a behavioral RED.

3. **[P3] The earlier test title implied the actual harness was already connected.** The title was changed before freezing to “comparison IPC must satisfy the public harness observations and cleanup contract.” The current child remains synthetic; the contract makes the baseline scope explicit. This was an evidence-label issue, not a behavioral RED.

## Limits

This GO covers only one initial expected-RED baseline against the synthetic child. It does not approve or establish actual harness/parity behavior, controller restoration, native integration, host resource or clock sampling, performance, a full-size fixture, GUI/app/account actions, or the later GREEN attempt. The seven assessment controls remain false; the comparison task, `.3.7`, the 735.324 ms question, and the full goal remain open. A later implementation and launch require their own source review.
