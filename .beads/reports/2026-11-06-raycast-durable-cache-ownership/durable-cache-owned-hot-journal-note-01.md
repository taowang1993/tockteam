# Durable Cache Hot-Journal Stop Constraint

Read-only follow-up on `tests/user-raycast-durable-cache.test.ts` at SHA-256 `91af42089386c4e200dd201240aa50fdd30b28a4701b4f93fcfb5acd705e55b0` (lines 875–925). No execution or process/OS queries were performed.

The `Before Durable Touch` case patches synchronous `DatabaseSync.prototype.exec` and calls `interrupt()` inside the synchronous `cache.get()` path. `interrupt()` sends `commit`, polls the private journal header, then immediately freezes and kills the worker. It must finish before the original `exec` returns so `cache.get()` observes the real interrupted-recovery state. Awaiting `stopOwnedChild()` in this callback is not viable: it performs asynchronous ownership census and close waits, while the current Cache call is blocking the same event loop. Deferring helper cleanup until after the Cache call would let the writer continue and could turn the intended hot-journal/Needs-Owner observation into a completed commit or Busy result.

For this hook, the smallest live-handle route is synchronous signaling through the already retained `ChildProcess`:

1. At the observed journal header, require the exact child handle to still be live (`pid` present and `exitCode`/`signalCode` unset).
2. Call `child.kill('SIGSTOP')`, then `child.kill('SIGKILL')` immediately; treat a false return as failure and do not mark the interruption successful.
3. Keep the existing journal identity/header/database/payload assertions, then await `stopOwnedChild(child, 250, true)` and assert `hasOwnedChildRetired(child, { group: true })` from the async `finally` after `cache.get()` has unwound.

This is an exact-handle live-process action, not a saved-PID liveness probe. The generated hot-journal worker contains no child spawning, so root-handle suspension covers the writer process; the later group cleanup still supplies the public ownership proof. No generic helper API change is needed for this synchronous boundary. The five other interruption cases have already self-stopped at their phase hook and can go directly through `stopOwnedChild(child, 250, true)` plus public retirement proof.

This recommendation preserves the test's actual crash point; it does not establish behavior until the changed test is run. The broader unconditional `nativeFixture(t)` root cleanup concern is documented separately in `durable-cache-owned-seam-review-01.md` and is not resolved by this signal-path note.
