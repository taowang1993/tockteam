# Saved Menu Worker Progress Client Review

## Scope And Pins

Reviewed the frozen pure client and its tests against the code-simplification, security-and-hardening, and performance-optimization references.

| File | SHA-256 |
| --- | --- |
| `work/saved-menu-worker-progress-client-cycle-03-green.noindex/saved-menu-worker-progress.mjs` | `0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5` |
| `work/saved-menu-worker-progress-client-cycle-03-green.noindex/saved-menu-worker-progress-client.test.mjs` | `d0abd78e80606011de535c229a181b643643de553b7db81afc091d37a9a36d71` |
| `work/saved-menu-worker-progress-client-cycle-03-green.noindex/saved-menu-snapshot-progress.mjs` | `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e` |

## Historical Finding

1. **[P2] Disconnect could settle drain before the send callback retired — fixed.** In the earlier client, `pump()` treated `disconnected` as equivalent to `sendSettled` and cleared the pending request (`cycle-02` source, around line 160). A transport disconnect could therefore settle `drain()` before a later callback reported its own failure. The frozen cycle-03 RED reproduced this: 19/20 passed, with the new late-callback case observing a rejected drain where it expected the drain to remain pending. The current client clears pending only after `sendSettled` (`cycle-03` source, lines 159–165); the test now checks that a callback error after disconnect is aggregated with the disconnect reason (`cycle-03` test, lines 347–358). The saved GREEN receipt reports 20/20, exit 0. This was a private client correctness issue, not a product or real-IPC finding.

## Current Review

**Current findings: 0. Product findings: 0.** The corrected state machine distinguishes request failure from callback retirement. A disconnect fails the request immediately but leaves the send pending until its native callback arrives, so `drain()` can include a late callback failure. Abort follows the same retirement rule. Success requires both a validated parent ACK and a successful send callback; the `inCall` fence prevents synchronous reentrant callbacks from completing a request before `send()` returns. Only one request may be pending, and the request/checkpoint sequence is bounded at 128.

The client validates own-data request and ACK records, binds identity and sequence fields, re-encodes the expected checkpoint bytes, and checks the acknowledged byte count and digest. Its control flow remains a small single-pending-request state machine; bounded requests, metadata, and checkpoint sizes limit work and retained state. It has no filesystem or process-control authority.

## Verification And Limits

The saved cycle-03 RED and GREEN are distinct frozen runs of the same 20-test file against the old and corrected client. The final saved GREEN receipt is `work/saved-menu-worker-progress-client-cycle-03-green.noindex/exec-result.json` (SHA-256 `1f3124760dace92e353c1ebf1a86e7f768e377e517ce73cbeffa891f817972f1`): exit 0, 20 passed, no failures, skips, cancellations, or todos. I reviewed the receipt and did not rerun tests.

The API deliberately accepts a trusted, synchronous callback-style `send` port that returns a boolean. Promise-returning send ports are unsupported; the caller must provide the synchronous adapter expected by this contract. The client requires the caller to report observed disconnects, but neither abort nor disconnect substitutes for callback retirement. If the callback never arrives, the outer supervisor must enforce its deadline and preserve uncertain state; this client has no timeout or actor-cleanup authority.

The tests use controlled in-memory ports. They do not establish real IPC delivery ordering, actual child retirement, filesystem-writer behavior, worker integration, native-addon behavior, host resource sampling, or performance. This review is limited to the frozen pure client.

**Verdict:** Correct for the stated pure-client contract. All three review references were applied; real transport and worker integration remain unverified.
