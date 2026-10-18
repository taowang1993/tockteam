# Activated Menu Refresh Verification

This closes only `tockteam-qwzg.8.14.10`. The full handoff goal, generic menu parent and requirement audit remain active and incomplete. Metadata/policy is saved in `4eef7e35`; scheduler, Owner, Manager and Main integration is saved in `4f325591`.

Explicitly activated generic menu commands now schedule through one Desktop timer and the existing CommandOwner/Manager lane. Installation, approval and enablement alone remain inert. Authenticated positive integer interval declarations use `s`, `m`, `h` or `d`, with a ten-second menu floor and a bounded one-year maximum. Missing, malformed, overflowing or unsupported declarations do not schedule work. The shared parser also provides the one-minute no-view floor; no-view automatic execution and its opt-in/settings interface are still separate work.

The existing private atomic menu-state file now accepts bounded optional last-run attempt, failure count and generic last-error metadata. Legacy records remain readable. Timing is separate from SDK Cache/LocalStorage, candidate selection identity and execution approval. Same-input activation and settled/loading/null button updates preserve timing; changed inputs discard the old timing. No saved timing value is an execution receipt.

Background props and environment retain `launchType: background`, while saved activation arguments/context/fallback remain unchanged. Opening adopts the same running child and current session. Refresh work waits behind foreground work and explicit menu opens, reauthenticates before execution, and resolves only after loading, reads, actions, idle release and complete child/native cleanup. A manual run that occurs after a tick was queued consumes that tick. Null keeps activation and scheduling; Disable and shutdown cancel the timer, queued work and active child before releasing custody. An unreadable installation is reported and skipped without stopping healthy schedules.

One nearest-deadline timer uses deterministic phase, bounded long-delay chunks, missed-period coalescing and exponential failure delay capped at a day without shortening a longer declared period. Long-running work never overlaps a successor or replays missed periods. Unopened automatic runs cannot forward Toast/HUD messages, authorize OAuth presentation or hand off to foreground commands through the SDK. Native effects still require their existing accepted-action authority. Full visible interactive feedback and provider behavior are not established by these source checks.

## Verification

Final focused verification passed **167/167**, with zero failures, cancellations or skips. TypeScript `--noEmit` exited 0. Independent final review passed **33/33** across the six refresh test files and reported **zero remaining findings** in this slice. Counts overlap and are not additive.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-idle-main.test.ts \
  tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-desktop-menu.test.ts \
  tests/user-raycast-desktop-menus.test.ts tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-installation-main.test.ts \
  tests/user-raycast-menu-action-keys.test.ts tests/user-raycast-menu-prepared-controller.test.ts \
  tests/user-raycast-menu-prepared-main.test.ts tests/user-raycast-menu-build.test.ts \
  tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-main.test.ts \
  tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-state.test.ts \
  tests/user-raycast-refresh-policy.test.ts tests/user-raycast-menu-refresh-queue.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Public RED checks first showed the absent Owner refresh operation, missing interval/history support and absent scheduler module. Behavioral RED checks then proved an unopened automatic runtime could launch a foreground command (`Handoff: false`), a later manual run failed to consume a queued tick, and an unreadable peer cleared the healthy timer (`0 !== 1`) through both pure and actual selected-Main paths. These checks passed after their fixes. First-party real children and fake native handles also verify exact saved context/fallback, original background props/environment after opening, action dispatch, post-ready failure, null scheduling, active Disable cleanup, explicit-open priority, foreground waiting and queue revocation. Pure timing tests cover cold history, backoff recovery, sleep/wake, long-running no-catch-up and long timer chunks.

Final-source broader verification passed **1,452**, with **27 explicit skips**, zero failures/cancellations and **1,479 total**, exit 0. This is the selected Raycast source suite, not the full root suite. The first broader run passed 1,450 with 27 skips before the isolation correction and its two additional checks; that earlier run remains historical evidence.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

All root verification command sessions reached terminal results. A post-run audit across **31 logs** checked **2,093 distinct diagnostic child groups**; every group returned `ESRCH`, with none remaining. Fixture cleanup had already awaited complete owned child teardown. No app, browser or server was launched, and no unrelated process was stopped. Cleanup evidence:

```text
/tmp/tockteam-raycast-refresh-cleanup.json
```

## Confirmed Findings

**Total: 4 confirmed findings, all fixed and verified.**

1. **P2 — Unopened automatic work could request foreground interaction.** Impact: an automatic menu effect could hand off to a foreground command and forward notification messages. Affected paths: `src/user-raycast-manager.ts`, `src/main.ts`. Fix: a Host-only scheduled-run policy permits interactive presentation/handoff only when the menu is open or an accepted action owns the session; ordinary native-action checks remain. Verification: actual first-party selected-Main foreground-handoff RED to GREEN, with one child and no forwarded unopened Toast. This is source/fake-native evidence, not a native-window proof.
2. **P2 — One unreadable installation stopped healthy refreshes.** Impact: Main discovery or per-command reauthentication could clear every entry and the only timer. Affected paths: `src/main.ts`, `src/user-raycast-menu-refresh-scheduler.ts`. Fix: report and skip the failed installation/command while preserving healthy entries. Verification: independent finding, public pure and actual-Main RED to GREEN; the actual-Main check preserves the corrupt peer bytes and runs the healthy child. Catalog-wide ownership failures still stop automatic work.
3. **P2 — A manual run did not consume an already queued refresh tick.** Impact: a scheduled request waiting in the Owner lane could run again immediately after a newer manual execution. Affected path: `src/user-raycast-menu-refresh-scheduler.ts`. Fix: recheck exact current refresh history before committing the start; a changed run history cancels the stale tick without recording a failure. Verification: public missing-exception RED to GREEN and preserved saved context.
4. **P3 — Older Main proof contexts omitted the new optional scheduler binding.** Impact: six focused checks failed, and later isolated proof generation could reference an undeclared variable. Affected paths: `tests/user-raycast-installation-main.test.ts`, `scripts/user-raycast-argument-proof.mjs`, `scripts/user-raycast-command-owner-proof.mjs`. Fix: declare an inert optional binding in those contexts; the command-owner fixture instead extracts and executes the actual Main scheduler setup. Verification: final focused selection passes. No Electron scene was launched.

Parent review also corrected two delegated test expectations: an over-limit interval is absent, and a valid identical history update need not throw. A Main click check was corrected to let the loading projection settle before expecting a prepared click to dispatch. The first notification probe was refined to wait for an owned Host read so it tested the intended post-ready interaction boundary.

## Scope and Remaining Acceptance

These are source, selected production Main, real offline first-party child, fake-native and mock-clock checks. The existing private universal bridge compilation/plain-Node constructor refusal check is included in the focused selection; no native bridge source or ABI changed here. There was no actual AppKit menu, Electron app, browser, server, screenshot, provider account, new third-party command, product build, stage, installed smoke or push.

No-view opt-in/settings/status UI, SDK-launched menu and Color Picker lifecycle parity, full interactive feedback/provider flows, native live row/text/icon reconciliation, actual AppKit mouse/keyboard/Option/tracking/accessibility, Electron/signed-package loading, coordinated root build/stage/installed and human acceptance remain open, together with the other handoff requirements. The previously established guarded-display limitation is unchanged; this run did not attempt another launch or bypass it. Restart Electron after an appropriately verified updated build/install; the installed app has not changed.

Primary evidence:

```text
/tmp/tockteam-raycast-refresh-owner-red.log
/tmp/tockteam-user-raycast-refresh-policy-red.log
/tmp/tockteam-raycast-menu-refresh-state-red.log
/tmp/tockteam-raycast-refresh-scheduler-red.log
/tmp/tockteam-raycast-refresh-interactive-red2.log
/tmp/tockteam-raycast-refresh-coalesce-red.log
/tmp/tockteam-raycast-refresh-isolation-red.log
/tmp/tockteam-raycast-refresh-verified-focused.log
/tmp/tockteam-raycast-refresh-verified-typecheck.log
/tmp/tockteam-menu-review-scheduler-fix-focused.log
/tmp/tockteam-raycast-refresh-verified-broader.log
```
