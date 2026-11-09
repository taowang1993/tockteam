# Build Storage Removal With Fresh Custody

Two private Node processes inspected the same released build folder. The first held the actual recovery lock while the second tried to claim it. The second was refused before nonce generation. The lock identity, workspace marker and original metadata matched after refusal. The first published and canceled its own claim. A fresh claim then succeeded, and both child processes retired through their retained handles before fixture cleanup. [Contention Test](/Users/taowang/projects/tockteam/tests/user-raycast-build-recovery-claims.test.ts)

All **193** checks across **28** focused files and TypeScript passed. The selection covered active and uncertain builds, replaced source and quarantine paths, moved descendants and symlink targets, actual fixed-worker removal, and interrupted metadata retirement. Main fenced concurrent builds through worker disposal. The existing architecture and independent source reviews cover the nine closed removal children. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-build-removal.noindex-JTrOiY/focused.tap) · [Removal Review](/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-build-removal.md) · [Retirement Review](/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-build-retirement.md) · [Main Wiring](/Users/taowang/projects/tockteam/.beads/reports/2026-10-31-raycast-build-storage-desktop-requests.md)

Both packaged workers, the embedded **Build Storage** renderer source, six selected Main definitions and all three preload request bodies matched the earlier installed proof. The Main factory differed only in the generated local name for the same `node:path` import. This static comparison binds those components to signed **5ef65a4c**. The earlier runtime receipt remains specific to its signed package. [Packaged Workers](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-build-removal.noindex-JTrOiY/packaged-storage-bytes.json) · [Request Bodies](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-build-removal.noindex-JTrOiY/packaged-storage-entrypoints.json) · [Factory Import](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-build-removal.noindex-JTrOiY/packaged-storage-factory-binding.json) · [Earlier Installed Proof](/Users/taowang/projects/tockteam/.beads/reports/2026-11-06-raycast-packaged-build-storage/report.md)

This evidence covers the finite **Remove Recorded Build Storage With Fresh Custody** item. The broader verification process cleanup and final installed acceptance remain open. [Acceptance Audit](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-build-removal.noindex-JTrOiY/build-removal-acceptance.json)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=15000 --test-reporter=tap \
  tests/user-raycast-build-removal.test.ts \
  tests/user-raycast-build-removal-custody.test.ts \
  tests/user-raycast-build-removal-failures.test.ts \
  tests/user-raycast-build-removal-guards.test.ts \
  tests/user-raycast-build-removal-owner-boundaries.test.ts \
  tests/user-raycast-build-removal-phases.test.ts \
  tests/user-raycast-build-removal-preflight.test.ts \
  tests/user-raycast-build-removal-protocol.test.ts \
  tests/user-raycast-build-removal-readiness.test.ts \
  tests/user-raycast-build-recovery-actor.test.ts \
  tests/user-raycast-build-recovery-actor-failures.test.ts \
  tests/user-raycast-build-recovery-admission.test.ts \
  tests/user-raycast-build-recovery-claim-failures.test.ts \
  tests/user-raycast-build-recovery-claims.test.ts \
  tests/user-raycast-build-recovery-coordination.test.ts \
  tests/user-raycast-build-recovery-moved.test.ts \
  tests/user-raycast-build-recovery-moved-boundaries.test.ts \
  tests/user-raycast-build-recovery-owner.test.ts \
  tests/user-raycast-build-recovery-protocol.test.ts \
  tests/user-raycast-build-recovery-worker.test.ts \
  tests/user-raycast-build-retirement.test.ts \
  tests/user-raycast-build-retirement-boundaries.test.ts \
  tests/user-raycast-build-retirement-failures.test.ts \
  tests/user-raycast-build-storage-controller.test.ts \
  tests/user-raycast-build-storage-controller-boundaries.test.ts \
  tests/user-raycast-build-storage-controller-lifecycle.test.ts \
  tests/user-raycast-build-storage-main.test.ts \
  tests/user-raycast-build-storage-wiring.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
