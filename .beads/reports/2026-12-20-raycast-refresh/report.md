# TockLauncher Scheduled Refresh Across Midnight

**All 64 menus refreshed.** The eight-hour menu ran once, 258 ms after it became due. The scheduler completed five stop-and-restart cycles. When stopped during the last callback, it left no active callback or timer.

The exercise ran from 11:13 PM on December 19 to 7:16 AM on December 20, 2026 (UTC+08), using real elapsed time. It loaded the production [refresh scheduler](../../../src/user-raycast-menu-refresh-scheduler.ts) at `3947369c` in Node 24.20.0. This was an in-memory test. It never opened a launcher, drew a Mac menu or ran extension code.

## Measurements

- **13,742 callbacks** comprised 11,841 menu refreshes and 1,901 background jobs. This includes controlled failures and cancellations. The maximum number running at once was one.
- Menu periods ranged from 10 seconds through eight hours. The one-, two-, four- and eight-hour menus ran eight, four, two and one times respectively. Four one-minute background jobs ran alongside the menus. The test checked each dispatch against the next allowed time.
- The scheduler deferred work during all 16 simulated foreground pauses of 12.5 seconds. All 27,675 discovery passes completed or closed. Timers never overlapped.
- A deliberately failed menu operation retried after 20,559 ms with a minimum of 20,000. A background operation timed out after 55,003 ms and retried 120,560 ms after its first start. Both recovered.
- The four cancellations came from disabling a menu, changing a menu, the background timeout and final shutdown. The test deliberately made menu index 4 overdue for the last cancellation. Its count includes that forced dispatch.
- The scheduler process exited with code 0. The wrapper verified that its group had stopped and removed its private directory. On the later Paste revision `6cf24d18`, the short exercise also passed. The only change under `src/` between the two revisions was the Paste policy.

## Confirmed Product Findings

None. The first rehearsal reused a background job revision after completion. The actual store changes the revision. I corrected the simulated store and started a new full run. The [timeline](timeline.jsonl) records the corrected run only.

## Scope and Reproduction

This measures scheduling, cancellation, recovery and cleanup. It cannot measure native button drawing, time to first visible menu, physical keyboard handling or VoiceOver speech. The [signed Mac restore comparison](../2026-12-19-raycast-menu-first-timer/report.md) covers a different operation.

From the repository root, the first command checks the recorded evidence without waiting. The second runs a short rehearsal. The third repeats the full eight-hour, three-minute exercise. The script prints one JSON record per line.

```sh
D=.beads/reports/2026-12-20-raycast-refresh
.stage/node-runtime/bin/node "$D/verify.mjs"
.stage/node-runtime/bin/node --expose-gc "$D/exercise.mjs" smoke
.stage/node-runtime/bin/node --expose-gc "$D/exercise.mjs" overnight
```
