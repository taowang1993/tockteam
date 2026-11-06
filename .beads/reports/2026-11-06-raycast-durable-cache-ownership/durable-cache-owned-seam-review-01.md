# Durable Cache Owned-Process Seam Review

Static inspection only. I reviewed the unchanged candidate test and ownership paths; I ran no tests, build, worker, SQLite, native code, or process/OS queries. The candidate inventory is `durable-cache-owned-candidate-inventory-01.json` (7,391 bytes, SHA-256 `3d2961924b9a4fccf14548f80b82606617ef7ddbe600889b8b66f927757a02bb`). It records the test's 69,556-byte baseline SHA-256 `91af42089386c4e200dd201240aa50fdd30b28a4701b4f93fcfb5acd705e55b0`.

Reviewed source pins:

- `tests/user-raycast-durable-cache.test.ts` — `91af42089386c4e200dd201240aa50fdd30b28a4701b4f93fcfb5acd705e55b0`
- `src/user-raycast-manager.ts` — `dcd0d53bd024e28eba454e9f2036fb01ddd6f61f91989ee50524bd587d704b86`
- `src/user-raycast-process.ts` — `15d942c3676df64e8cd5505592b6b016affbb6de531c38e43819e5bd1b21d1a4`
- `scripts/trusted-raycast-process.mjs` — `81b814bbf45b58bf82347d9b59cfc24f9f6d2c439f7c14775db9d14a36be0993`
- `tests/fixtures/user-raycast-cache.ts` — `38a726be4d21d2c4adb04a192bdf9d6087e11e4a3d569da96281d0261288a096`

## Manager Close Observation

`UserRaycastManager` already retains the exact `ChildProcess` in its private session and `close()` calls `stopOwnedChild(session.child, ..., true)`. It clears `cleanupSession` only after cleanup succeeds. The existing `childPid` getter reads from `session ?? cleanupSession`, so after a successful `await manager.close()` it becomes `undefined`; if cleanup fails, the session and PID remain available.

The test's current `pids[]` is not an ownership seam: after close it holds only stale numbers. The smallest existing observation is to await `manager.close()` and assert `manager.childPid === undefined`; no production API change or raw child-handle getter is needed. If a test must call `hasOwnedChildRetired` directly, no current external handle seam exists. Exposing a signal-capable `ChildProcess` would widen the manager API; a narrow boolean retirement observer would be safer, but is unnecessary for the close contract as implemented.

The manager test's `t.after` currently removes its root in `finally` even when `manager.close()` rejects. Removal should be conditional on successful close and `childPid === undefined`, otherwise preserve the root.

## Other Process Cases

| Case | Existing ownership | Smallest handle-based path | Preservation note |
|---|---|---|---|
| Interrupted writer, Intent/Identity/Payload/Before Commit/After Commit (test lines 596–640) | Parent retains a detached `ChildProcess`; worker self-sends `SIGSTOP` after the selected write/commit phase and reports readiness. | Keep the worker's self-stop: it targets its own live process to create the crash point. Replace parent `process.kill(-child.pid, 'SIGKILL')` and ESRCH probes with `stopOwnedChild(child, 250, true)` and `hasOwnedChildRetired(child, { group: true })`. The already-stopped writer cannot progress during the helper's TERM grace; helper escalation supplies the kill. | Continue inspecting the actual persisted DB/allocation state after the stop. Do not treat a readiness message alone as proof of retirement. |
| Two concurrent workers (line 725) | Both exact handles already exist in `children[]`; `pids[]` duplicates them as numbers. | Stop and check each exact handle with the public group-retirement helper; remove `pids[]`. Attempt cleanup for both handles and aggregate errors so one failure does not skip the other. | `nativeFixture(t)` has an unconditional root-removal hook; see below. |
| Synchronous classified Cache hit (line 764) | `spawnSync` returns only a completed result, not a retained `ChildProcess`. The inline worker removes a key and does not spawn further children. | Use `spawnSync`'s `error`, `status`, and `signal` result fields; drop the later `process.kill(pid, 0)` probe. No async handle can be retained without changing the synchronous interleaving that the test is exercising. | Claim only that this direct synchronous command completed; do not claim group retirement from a saved PID. |
| Hot-journal interruption (lines 886–922) | Parent retains the live detached worker while polling its private journal. The generated worker source does not spawn children. | Once the real journal header is observed, `child.kill('SIGSTOP')` targets the retained live root handle; then use `stopOwnedChild(child, 250, true)` and public group-retirement proof instead of numeric negative-PID SIGSTOP/SIGKILL/probes. | Preserve the test's checks that the journal was real, remained hot through interruption, and recovery did not recreate it. The existing helper does not offer a separate atomic group-suspend operation; if handle-directed root stop does not preserve this observed state, a narrow helper extension that suspends captured owned members may be needed. Do not fall back to numeric group signaling. |

The self-stop `process.kill(process.pid, 'SIGSTOP')` is distinct from the parent’s stale-identifier operations: it is the worker intentionally stopping itself at a live crash hook. The stale operations are the saved-PID liveness checks and parent `process.kill(-child.pid, ...)` calls after readiness/cleanup.

## Fixture Root Cleanup

`tests/fixtures/user-raycast-cache.ts` unconditionally registers `t.after(() => rmSync(root, { recursive: true, force: true }))`. That still runs after a test's cleanup hook throws, so merely replacing the PID probes in the durable-cache test does not preserve evidence when an owned child cannot be retired. The smallest test-helper seam is an opt-in manual/deferred cleanup mode (or registered owned handles): process-sensitive tests should remove the root only after their exact handles pass public retirement checks, and preserve it on cleanup uncertainty. Leave default auto-cleanup unchanged for tests without owned workers.

## Scope

This is an integration suite using a private runtime/install tree, SQLite, cache files, and generated Node workers. Its generated interruption workers deliberately manipulate their own process state and native SQLite writes. This inspection does not establish runtime behavior, crash-recovery results, or that the proposed hot-journal stop sequence preserves the journal; those require the separately authorized test review/run. Root retains migration and execution decisions.
