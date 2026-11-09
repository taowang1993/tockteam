# Current Signed Build Storage Verification

Signed **5ef65a4c** passed **Build Storage** across two starts of one disposable **Applications** copy. **Check Storage** listed four synthetic builds while extensions were disabled. **Measure Page** showed file sizes and disabled both controls during work. **Cancel** and Escape preserved the builds and restored focus. Explicit removal deleted the finished workspace and its metadata. The live and pending builds were refused, and the unknown build stayed visible without a removal control. Pagination showed **32, 2, 32** rows. The finished build stayed removed after restart. [App Result](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/accepted-default-dark-1/app.json)

The guarded runner kept the actual app and worker handles from spawn. The startup and supervisor regressions reproduced stale group use and an inherited IPC failure before the fix. All **137** focused checks, the **three** supervisor cases and TypeScript passed at **f4fa8c3a**. Review applied the simplification, security and performance references. Confirmed findings in the final change **0**. [Focused Tests](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/reviewed.tap) · [Supervisor Tests](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/supervisor-green.tap)

Both Electron sessions showed inactive windows and reported zero focused windows. All **146** observed identities retired. Both private roots were removed after **16,330** protected files and **1,583** profile entries matched. The signed source bundle, ASAR and native member matched after the run. [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/accepted-default-dark-1/retirement.json) · [Acceptance Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/build-storage-installed-acceptance.json)

The five captures use **1512 × 949** CSS pixels at **2×** in Default Dark. This receipt covers the private installed storage flow. Reinstall and rollback have their earlier separate receipts. Wider verifier cleanup, VoiceOver, hands-on and final release acceptance remain open. [Measured Builds](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/accepted-default-dark-1/packaged-build-storage-measured.png) · [After Reopen](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/accepted-default-dark-1/packaged-build-storage-reopened.png)

## Verification Commands

```sh
cd /Users/taowang/projects/tockteam
JITI_FS_CACHE=false .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=25000 --test-reporter=tap \
  tests/launcher-guarded-process-cleanup.test.ts \
  tests/raycast-packaged-desktop-proof.test.ts \
  tests/trusted-raycast-focus-proof-client.test.ts \
  tests/launcher-focus-proof.test.ts \
  tests/launcher-packaged.test.ts \
  tests/user-raycast-child-retirement.test.ts \
  tests/user-raycast-process-ownership.test.ts \
  tests/user-raycast-process-descendants.test.ts
JITI_FS_CACHE=false TOCKTEAM_PROOF_FIXTURE_VERSION=candidate .stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=6500 --test-reporter=tap \
  /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-guarded-installed-cleanup.noindex-lG2MEb/supervisor.test.mjs
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
