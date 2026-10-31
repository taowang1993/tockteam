# Spawn Registration Census Review

## Scope and status

Read-only review of the single source change and its two frozen regression fixture paths at source HEAD `63b1f274df79cb8f02b318a4bf55c293550cc6cd`. The helper adds one `mutation++` immediately after first-time WeakMap registration. The fixture adds a pending-census PID-reuse case and a repeated-registration case; the wrapper raises the expected inner count from 15 to 17.

**Confirmed findings remaining in this diff: 0.** The previous P2 census-generation gap is addressed: a fresh registration advances the generation, while repeated registration returns before the increment. A first stop that encounters a query started before registration must await that query and obtain a query at the new generation before using its rows. All three review references were applied: code simplification, security and hardening, and performance optimization.

## Pins

| Path | SHA-256 |
| --- | --- |
| `scripts/trusted-raycast-process.mjs` | `81b814bbf45b58bf82347d9b59cfc24f9f6d2c439f7c14775db9d14a36be0993` |
| `tests/fixtures/user-raycast-process-ownership.mjs` | `96d311dd54e7f12992d9d93305369f365b45d8c18c0685ef81cea44e69fc5ce1` |
| `tests/user-raycast-process-ownership.test.ts` | `0d7613d274f7ff486ce3bf84cddac220a3e60ac353453f08e5de31b84bf06276` |

## Review notes

1. **Generation invalidation:** `trackOwnedChild` increments the module generation only after inserting a previously unseen child state. The existing-object branch is unchanged and does not increment, preserving idempotence and launch-mode validation. This is the right placement: registration completes synchronously before another JavaScript turn can request cleanup for a `spawnOwnedChild` result.
2. **Regression fidelity:** the new case holds the first `ps` result after taking its text snapshot, then simulates the earlier root exiting, its escaped child being reparented and living in a different group/session, and a new detached root reusing that numeric PID. It starts the new stop before releasing the stale result. The assertions require no numeric signal, preserve the escaped row, and check successful retirement for both retained child objects. This exercises the stale-generation path rather than merely changing data before a fresh query.
3. **Mock boundary:** inside the VM, `node:child_process` is a `SyntheticModule` backed by fake `spawn` and `execFile`; `process` is a fake whose `kill` only records calls and mutates fixture rows. The only fixture `spawn` creates `FakeChild` objects. The outer TypeScript selector uses `execFile` to launch the local staged-Node test fixture; its arguments contain the fixture path, never a synthetic PID. No fake PID is passed to an OS signal/query API.
4. **Repeated tracking:** the second new case registers the same actual fake object again while its first cleanup census is pending, verifies the same object is returned, verifies a detached-mode mismatch throws, and asserts registration did not create a replacement census before the first root signal. This guards against incrementing on repeated registration.

The parent reports that the old helper failed the new scenario by signaling fake prior descendant `42001`, and that this one-line source change makes the regression pass. I did not run tests, typecheck, build, process/PID queries, stage scans, or probes; parent owns the exact selector and no-emit verification.
