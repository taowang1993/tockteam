# Headless No-View Refresh Ownership — 2026-10-19

Source commit: `9ca21f5c5acc8773677a0b662559754fdb6b410d`, over saved choice/history state `158e1e75`. The existing Host Owner and Manager can now admit a scheduled no-view run without a launcher window. The shared timer, actual manual-run recording, Settings and launcher controls remain unwired; the full feature and compatibility goal remain open.

## Behavior and Boundaries

- The Host-only operation requires owner `-1`, an idle existing Owner, the currently approved/enabled no-view command with an interval, and its exact enabled saved revision and normalized inputs. Stale, off, disabled, aborted, foreign-owner and occupied requests create no child or start callback.
- The existing Manager receives background launch props and environment while the saved user inputs stay separate. Scheduled no-view work temporarily uses the existing foreground slot. A later explicit foreground command cancels it, including during module import, and waits for full retirement before importing its replacement. Failed cleanup retains existing custody.
- Only metadata reaches the ordinary Host message path; no launching, ready, outcome or error frame is sent to a command window. Completion waits for runtime cleanup and rejects a failed default with a generic error.
- Existing read-only application APIs can use the Host-owned scheduled/no-view/background context without a window. Main retains quit, proof-denial, captured-owner and live callback checks. Manager rechecks current install enablement and digest before and after an asynchronous application read. The fixture checks the same currentness callback instead of ignoring it. The application-preference read uses the same narrow Main condition; no actual native preference lookup was exercised here.
- Automatic native requests are refused before calling effect providers. Existing opened-menu actions retain their interactivity policy. Toast/HUD/alert/window/command-launch suppression remains intact. The read allowance grants no clipboard, selection, file mutation or window-provider allowance.

The existing first-party child remains trusted local code with account-level Node access; this is not an OS sandbox. Tests execute only newly written first-party commands in temporary roots, using the reviewed artifact as inert runtime scaffold. No third-party extension command ran.

## Verification

Parent final focused **15/15**, related **75/75**, and independent **74/74** passed with zero skips/failures and exit 0. TypeScript `--noEmit` exited 0. Counts overlap. All six independent before/after hashes match the committed source and final test manifests. Parent and independent reviewer applied all three review references: simplification, security/hardening and performance.

Exact final commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-owner-final-focused-20261019 --test --test-concurrency=2 --test-timeout=30000 --test-reporter=spec tests/user-raycast-no-view-refresh-owner.test.ts tests/user-raycast-no-view-refresh-owner-boundaries.test.ts tests/user-raycast-menu-refresh-owner.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-owner-final-related-20261019 --test --test-concurrency=4 --test-timeout=60000 --test-reporter=spec tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-command-metadata-runtime.test.ts tests/user-raycast-command-metadata-main.test.ts tests/user-raycast-command-metadata-retirement.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-menu-idle-main.test.ts tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-window-owner.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-owner-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-no-view-refresh-owner.test.ts tests/user-raycast-no-view-refresh-owner-boundaries.test.ts tests/user-raycast-no-view-refresh-install.test.ts tests/user-raycast-no-view-refresh-state-boundaries.test.ts tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-command-owner-proof.test.ts tests/user-raycast-command-owner-renderer.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-no-view-refresh-owner-final-types-20261019 node_modules/typescript/bin/tsc --noEmit
```

The companion JSON records 23 new Owner-run receipts, final file/test/log hashes, argument arrays, observed terminal exit status, pinned Node 24.20.0, 765 signal-0 checks of recorded wrappers/roots/child groups, and 208 absent journaled fixture roots. All recorded checks returned `ESRCH`. These are recorded-identity checks, not a complete descendant journal. The earlier saved-state receipts were not signaled again. The runner root JSON itself has no exit code.

Early fixture expectations incorrectly required metadata in a window frame, captured a child PID after successful cleanup, and used a mismatched AbortSignal listener type; these were corrected. An early check also passed despite a failed run because it did not assert the outcome; final tests explicitly require success. The app-read identity negative control temporarily omitted the new guard and observed a private fixture marker after Disable, then restored it before all final runs. This counterfactual is not counted as another shipped bug.

## Confirmed Findings

Total confirmed findings: **2**, both fixed before this source checkpoint; **0** unresolved confirmed findings. Independent review confirmed both.

1. **P2 — Failed scheduled defaults could resolve successfully.** Impact: A failed run could be recorded as success by the scheduler. Affected path: `src/user-raycast-command-owner.ts`. Status: Fixed by recording unsuccessful run outcomes as generic failure before retirement. Public failed-default RED/GREEN and final real first-party child checks pass.
2. **P2 — Automatic native requests could reach configured effect providers.** Impact: Manager relied on the eventual provider refusal rather than stopping unattended effects at admission. Affected path: `src/user-raycast-manager.ts`. Status: Fixed by refusing noninteractive requests before provider calls. An inert injected browser-provider counter produced RED/GREEN. Production Main's absent-window guard still denied these effects before the fix; no actual native effect occurred.

## Remaining Acceptance

Only finite child `tockteam-qwzg.8.14.11.2.1` is complete. The mixed scheduler/manual opt-in wiring remains under `.8.14.11.2`; Settings, launcher status/actions and full feature `.8.14.11` remain required. This checkpoint creates no automatic install/discovery execution and makes no hung-run deadline or integrated scheduler claim.

No GUI, native effect, product build/stage/install, third-party command execution or push ran. No supported extended-display tool is exposed; no actual display inventory or screenshot was taken. The installed app is unchanged. Source becomes available after a later approved build/install and Electron restart.

All 37 requirement groups and 481 current source pins remain in the ledger, with `complete: false` and `requirementAuditComplete: false`. Guarded visual/native/installed/real-command/human gates remain open. Tinycast's pinned documentation supplied behavior only; no code or artwork was copied.
