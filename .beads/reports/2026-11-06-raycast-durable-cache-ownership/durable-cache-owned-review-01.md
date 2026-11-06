# Durable Cache Ownership Review

Reviewed the final two-file test/helper diff against the `91af4208` baseline with the correctness/simplification, security/hardening, and performance review references. The durable-cache behavior assertions and generated worker/command bodies are preserved; the changes are process ownership and private-root cleanup only.

Final edited pins:

- `tests/user-raycast-durable-cache.test.ts` — 72,431 bytes, SHA-256 `9b80cedee8a45e93fe434bd051c1730f24c9a1cb068333b567310218d0c30f0d`
- `tests/fixtures/user-raycast-cache.ts` — 2,601 bytes, SHA-256 `a7f0ad7a5973eefcf8ca2a90ce37edd625050833bb9eeb3be4ae7eb11ecb80e6`

## Findings

**0 current material findings.** The prior seam review's concerns are addressed: manager cleanup gates root removal on successful close and cleared `childPid`; process-sensitive fixture roots use opt-in manual cleanup with a device/inode/owner/mode guard; and synchronization-sensitive hot-journal interruption uses the exact live `ChildProcess` handle inside the synchronous database callback.

## Review

- **Correctness and simplification:** The five interrupted-writer phase cases retain their worker handles and use `stopOwnedChild(..., true)` plus `hasOwnedChildRetired` after the worker's intentional self-stop. The hot-journal hook remains synchronous: it checks the retained child is live, sends `SIGSTOP` and `SIGKILL` through `child.kill()`, then the asynchronous `finally` confirms public retirement after `cache.get()` unwinds. The synchronous `spawnSync` case checks its returned `error`, `status`, and `signal`; it no longer probes a completed PID. Manager close is observed through its existing contract, avoiding a new signal-capable manager API.
- **Security and hardening:** Parent-side stale PID/group probes are removed; the only remaining `process.kill` is the generated worker stopping itself at its deliberate crash hook. Every spawned handle is attempted during cleanup. The concurrent-worker cleanup aggregates failures while still visiting both handles. Manual fixture roots are removed only after the required proof and retirement checks; identity changes or incomplete cleanup preserve them.
- **Performance:** The change adds bounded child-handle proof and root identity checks around existing work. The hot-journal path performs no await inside the synchronous interruption callback, preserving the crash timing. The observed contention call was 328.2 ms with a configured 250 ms SQLite busy wait; the fixture correctly labels that value as whole-call time rather than an API deadline.

## Saved Verification Reviewed

The exact scoped run passed **10/10** with no skips or cancellations; both hot-journal/recovery cases passed. `tsc --noEmit` exited 0. The outer group retired, all 16 pinned inputs remained unchanged, and the test preserved all 39 test-name expressions, 34 unaffected declarations, and five generated worker/command scripts. The three manual-root lifecycle checks passed. I reviewed the saved receipts and did not rerun tests, compilation, or process operations.

This verifies the finite private durable-cache integration cases only. It does not establish application/UI behavior or broader platform behavior.
