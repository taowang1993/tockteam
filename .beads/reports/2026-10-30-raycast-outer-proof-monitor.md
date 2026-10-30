# Outer Proof Monitoring Through Cleanup

This is verification-tool progress after `b6f50af6`, not a product, Desktop, native-interaction or full-goal acceptance result. The new reusable `supervisePackagedProof()` export in `scripts/raycast-packaged-desktop-proof.mjs` provides the reviewed outer-guard behavior without launching a process or granting attachment authority. It creates an exclusive, private `supervisor-progress` subdirectory so its phase and interruption receipts cannot collide with consumer receipts.

Total confirmed findings: **3**, all fixed at the offline public-helper boundary.

1. **P1 — A later inspection failure could disappear after a consumer failure.** Affected path: `scripts/tocktutor-main-display-proof.mjs`. Independent review found that the first-failure flag suppressed later inspection errors unless successful cleanup happened to rethrow them. Public regressions reproduced omitted/throwing cleanup with both timer-driven and terminal-only inspection. The supervisor now records distinct failures independently of idempotent cancellation/stopping and rejects with the original, inspection and cleanup failures retained. Repeated equivalent Error samples are coalesced. Fixed; the unchanged four-case regression matrix passes.
2. **P2 — Fast stopping could miss the final process sample.** Affected path: `scripts/tocktutor-main-display-proof.mjs`. The same public matrix uses a 60-second polling interval and immediate stop to reproduce the boundary deterministically. Final inspection now occurs after stopping and cleanup, including absent or failed cleanup. If that inspection initiates stopping, the supervisor waits and samples again. Fixed and verified; stopping remains single-shot.
3. **P2 — Outer interruption evidence lacked the consumer's last phase.** Affected path: `scripts/raycast-packaged-desktop-proof.mjs`. The recorder can now snapshot the consumer phase along with the matched process row/birth and detection timestamp before throwing. An unreadable phase records its failure without dropping process evidence. The public outer-helper test demonstrates detection during final cleanup, verifies persisted evidence before stop, and proves separate output roots. Fixed at the helper boundary; no new real-app interruption was induced.

## Verification

Exact fresh parent commands:

```sh
.stage/node-runtime/bin/node --test --test-name-pattern='packaged outer' tests/raycast-packaged-desktop-proof.test.ts
.stage/node-runtime/bin/node --test --test-name-pattern='packaged outer supervision retains' tests/raycast-packaged-desktop-proof.test.ts
.stage/node-runtime/bin/node --test tests/raycast-packaged-desktop-proof.test.ts tests/tocktutor-main-display-proof.test.ts tests/raycast-private-bundle.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node --check scripts/raycast-packaged-desktop-proof.mjs
.stage/node-runtime/bin/node --check scripts/tocktutor-main-display-proof.mjs
git diff --check
```

The initial two outer behavior tests failed before implementation. Independent review then found the two teardown gaps above; the new four-case matrix failed before correction (five selected declarations including its parent), then passed unchanged. Final combined result: **48/48**, zero failures/skips/cancellations; compiler, both syntax checks and whitespace check exited **0**. These are direct, inert parent runs, not launch-sealed benchmarks.

Parent and fresh independent review applied all three references (simplification, security/hardening, performance). Independent final review confirmed **0 remaining findings** and both review findings resolved by source inspection. Its tools were read-only, so independent command reruns were unavailable. Parent reviewed the final source and actual fresh test outputs.

## Unverified and Remaining

The historical run-specific outside script and failed package/Desktop receipts remain unchanged. A future app check must use this outer helper in a newly reviewed, extended-display-compliant driver; the legacy raw/main-display launch path must not be run in this session. No product app/manual menu replay or user app/profile/account/Keychain interaction occurred for this change. The extended-display availability inspection used the supplied tool and returned `stopped: true`, zero remaining actors, with display 114 available; it was not a product check.

No product rebuild or installed app change is required for these tool-only changes. The full 37 groups / 131 clauses, residual 735.324 ms restoration issue, native/fidelity/provider/installed/release/human gates, and false goal/audit completion flags remain intact.
