# Launcher Display Worker Retirement

The extended-display verifier previously signaled the worker's saved process group at the deadline and on quit. It now registers and observes the original worker. The deadline and quit share one retirement attempt. Quit waits for a successful retirement, and a later request retries the same worker if cleanup fails. The guard is installed before the startup receipt is written. A startup failure attempts retirement and preserves both errors if cleanup also fails. An unresolved observation error keeps quit guarded. [Verifier](/Users/taowang/projects/tockteam/scripts/owned-electron-checks.mjs:35) · [Process Watcher](/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs:50)

Four simulated cases executed the verifier's startup function with in-memory Electron and process boundaries. All four failed on the original implementation. The case covering failure of both startup and cleanup also failed before the quit guard was moved. All four then passed inside the **38** focused checks. TypeScript and JavaScript syntax validation passed. Independent review confirmed that worker membership, authorization, job handling and journaling were preserved. The worker function and the rest of the file after it matched the prior revision byte for byte. The direct extended-display run remains held. [Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/display-worker-red-final.tap) · [Startup Regression](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/display-worker-startup-retry-red.tap) · [Focused Checks](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/display-worker-focused-retry.tap)

The first expanded run omitted `HOME` and two packaged-launch mock cases stopped at the environment guard. The passing run used the existing Mac home value and the private stage for temporary files. [Environment Guard Result](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/display-worker-focused-final.tap) · [TypeScript Log](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn/display-worker-typecheck-final.log)

```sh
cd /Users/taowang/projects/tockteam
stage=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-verifier-cleanup.noindex-qygcPn
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LC_ALL=C LANG=C TMPDIR="$stage" NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=30000 --test-reporter=tap \
  "$stage/display-worker-custody.test.mjs" tests/launcher-guarded-process-cleanup.test.ts \
  tests/trusted-raycast-focus-proof-client.test.ts tests/user-raycast-process-ownership.test.ts \
  tests/user-raycast-process-descendants.test.ts
env -i PATH=/usr/bin:/bin LC_ALL=C LANG=C \
  .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
