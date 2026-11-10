# Launcher Development Smoke Process Cleanup

The POSIX runner review confirmed **one** finding.

1. **P2**. The development smoke could signal a process-group number during teardown and delete its fixture folders before the app and its descendants had a retirement receipt. Initial, restart and second-instance launches now register their actual child handles. The watcher samples current descendants while each child is running. Both main sessions take a fresh observation before requesting normal quit. The runner confirms retirement before restarting on the same profile or removing its three fixture folders. An unresolved retirement preserves the fixtures and the original smoke error. [Runner](/Users/taowang/projects/tockteam/scripts/launcher-electron-smoke.mjs:321) · [Watcher](/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs:50)

Both simulated watcher cases failed before the implementation and passed after it. A detached descendant that remained after normal parent exit was retired through its original owner. The replacement-group case sent zero signals and kept custody until a fresh retry could prove retirement. The executable cleanup check ran the actual runner function with in-memory boundaries. Its two baseline cases failed, then passed while verifying the retirement order and the failure fence on profile deletion. [Watcher RED](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/watcher-red.tap) · [Watcher GREEN](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/watcher-green.tap) · [Runner Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/runner-custody-baseline.tap) · [Runner Passing Cases](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/runner-custody-green.tap)

A private macOS Node fixture observed a detached worker's heartbeat after its parent exited normally. The watcher's cleanup stopped the heartbeat, confirmed the original owner's retirement and removed the temporary folder. The first run stopped on an IPC assertion that assumed a single returned argument. Its original child retired and its empty folder was removed. The corrected run passed. [First Fixture Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/live-owned-watch.log) · [Live Fixture Result](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/live-owned-watch-retry.log)

All **96** focused checks and TypeScript passed. Independent review covered simplification, security and performance. The process snapshot is shared while in flight and the watcher stops sampling when its child closes. The legacy development GUI run remains open. [Focused Tests](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/runner-focused.tap) · [TypeScript Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/typecheck.log)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/launcher-guarded-process-cleanup.test.ts tests/launcher-renderer-build.test.ts tests/launcher-integration.test.ts \
  tests/trusted-raycast-focus-proof-client.test.ts tests/user-raycast-process-ownership.test.ts \
  tests/user-raycast-process-descendants.test.ts tests/launcher-installed-first-use.test.ts tests/launcher-packaged.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
