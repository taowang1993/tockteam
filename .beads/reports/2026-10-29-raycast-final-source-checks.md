# Raycast Source and Mac Interaction Checks

The 801-file selection at 59a82fdd finished with **5,434 passes, 45 skips, one display-guard refusal, and no cancelled checks** (5,480 total). The two prohibited native-launch files were excluded. This is not a successful literal full pnpm test run. The sole refusal is the unrelated TockTutor Graph check requiring its extended-display runner; that guard was not bypassed. Direct TypeScript checking passed. All 4,567 tracked files, 205 outputs and five selected staged files stayed unchanged; 1829 observed root-test actors and one compiler actor stopped.

## Confirmed Findings

Total confirmed findings: **1**, fixed in the proof fixture. Confirmed product findings: **0**.

1. **P2 — The native test fixture used invalid menu action names.** The production menu validator accepts numeric action handles, so its test-only file-choice handles caused refusal before readiness. A check against the real validator reproduced the failure. Commit c9c7a815 uses numeric handles without weakening the validator. All 35 focused native-fixture, supervisor, menu and file-picker checks passed, followed by a successful direct TypeScript check. Affected path: scripts/user-raycast-native-interaction-proof.mjs.

## Unverified Mac Interaction

The user approved the bounded Mac checks with “Allow These Mac Checks.” The corrected scene opened and the exact private window was verified. The app-scoped control tool did not expose the status item or include it in its app screenshot. The own-window focus click and closed-menu Cmd+K produced no callback; that is not proof of a shortcut defect. No menu clicks, file selection or cancellation succeeded, and no native observation success signal or screenshot was published. The first attempt stopped five observed actors; the second stopped 5. Both cleanup receipts passed with no protected-file changes or SecurityAgent appearance. This is a control-tool limit, not a confirmed product bug.

The two changed files after the broad run are proof tooling only, verified by the focused checks. No installed app, real account or user data was changed. Current build/package, native menu/dialog acceptance, the complete clause audit, provider prerequisites and full-goal acceptance remain open.

Proof: .beads/reports/2026-10-29-raycast-final-source-checks.json
SHA-256: 7ccf1d46730147763b2302f576a5a1c5bf49c477393574205840b3b28215115c

Verification commands:

```sh
.stage/node-runtime/bin/node /tmp/raycast-root-current-final-r3-supervisor-20261029.mjs root
.stage/node-runtime/bin/node /tmp/raycast-root-current-final-r3-supervisor-20261029.mjs typecheck
.stage/node-runtime/bin/node /tmp/raycast-root-current-final-r3-20261029.mjs verify
.stage/node-runtime/bin/node --test --test-concurrency=4 tests/user-raycast-native-interaction-proof.test.ts tests/user-raycast-main-display-proof.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-file-picker.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
