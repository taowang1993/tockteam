# Startup Feedback Verification

This closes only the finite startup transport and silence-policy work in `tockteam-qwzg.8.2.11`, saved in `78b3a56e`. The shared feedback parent, full handoff goal and requirement audit remain incomplete.

Feedback called during module initialization or the first React render/layout/effect previously sent revision `-1`, before the child had published a real screen. The unchanged Host identity guard rejected it and retired the command. The child now snapshots and validates at most 32 messages and 64 KiB of encoded JSON until its actual first ready projection, then sends them in order with that projection's owned identity. Awaited module initialization does not wait for a screen and deadlock. The Host's session/revision/native-action guards remain strict. Invalid feedback rejects locally; the tested module and render failures publish no queued Toast.

An optional inert `feedbackKind` distinguishes Toast and HUD while retaining the legacy Toast shape. Ordinary menu Toasts stay quiet; user-initiated menu HUD messages remain distinguishable. Background no-view feedback and unopened automatic menu feedback stay quiet. Suppressed messages do not renew a menu's idle timer, so recurring hidden feedback cannot hold the scheduler lane after useful work settles. Loading, accepted actions and pending reads retain their existing lifetime rules.

These changes prepare transport and policy. They do not implement a returned mutable Toast handle, update/hide/actions, a stacked Toast interface, centered HUD presentation/completion, or `confirmAlert` and its session-preserving dialog. Those remain required work.

## Verification

The initial public startup check failed all ten cases with `Invalid extension message identity`. A minimized raw-wire probe captured `[{"type":"toast","revision":-1}]`; the identical root without feedback passed. A refined 14-case policy selection then had one control pass and thirteen failures before the fix, followed by 14/14 passing. Subsequent checks add post-ready policies, exact message kinds, count/Unicode-byte limits, immutable snapshots, invalid-input recovery and failed startup cleanup.

Independent review found the hidden-feedback lifetime defect. Both real-child regressions failed before the lifetime correction and passed afterward. They repeatedly emit a Toast or HUD every 25 milliseconds during an unopened scheduled menu, then verify full retirement, no forwarded feedback and the owned process group's disappearance. The historical pre-correction broader run passed 1,476 with exactly these two failures and 27 explicit skips, 1,505 total. It is not the final passing result.

Final focused verification passes **131/131**, with zero failures, cancellations or skips. TypeScript `--noEmit` exits 0. Independent final review passes both startup test files, **26/26**, with zero remaining confirmed findings. Counts across overlapping selections are not additive.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-startup-feedback.test.ts tests/user-raycast-startup-feedback-bounds.test.ts \
  tests/user-raycast-runtime.test.ts tests/user-raycast-view-data.test.ts \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-refresh-owner.test.ts \
  tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-contract.test.ts \
  tests/user-raycast-renderer.test.ts tests/user-raycast-environment.test.ts \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-idle-main.test.ts \
  tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-state.test.ts \
  tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

The exact lifetime RED/GREEN command was:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-name-pattern='suppressed recurring' --test-timeout=30000 \
  tests/user-raycast-startup-feedback.test.ts
```

The final broader selection uses:

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

Final-source broader verification passes **1,478**, with **27 explicit skips**, zero failures/cancellations and **1,505 total**, exit 0. This is the selected Raycast source suite, not the full root suite. All root verification sessions reached terminal results. The final cleanup audit across **19 logs** checked **1,685 distinct diagnostic child groups**; every group returned `ESRCH`. Fixtures had already awaited full child teardown. No unrelated process was stopped.

```text
/tmp/tockteam-menu-review-startup-feedback-final.log
/tmp/tockteam-raycast-startup-feedback-cleanup.json
```

## Confirmed Findings

**Total: 2 confirmed findings, both fixed and verified.**

1. **P2 — Startup feedback used an unowned negative revision.** Impact: module or initial React feedback could terminate an otherwise valid command before its first screen. Affected path: `src/user-raycast-child.ts`. Fix: bounded validated snapshots wait for the actual ready projection; no Host guard relaxation. Verification: raw-wire negative-revision RED, actual view/menu/no-view child startup GREEN, ordered awaited ESM initialization and failure cleanup checks.
2. **P2 — Hidden feedback prolonged settled automatic menu work.** Impact: recurring suppressed messages reset the idle timer, held the child and blocked later scheduled refreshes. Affected path: `src/user-raycast-manager.ts`. Fix: valid suppressed feedback bypasses useful-work lifetime activity while still being validated. Verification: independent real-child reproduction; repeated Toast and HUD public regressions RED to GREEN, plus the focused menu lifecycle/scheduler selection.

## Exact SDK Reference and Remaining Acceptance

A read-only copy of the pinned SDK 2.0.3 declarations was recovered with a bounded request and checked against the previously recorded SHA-256 before saving: **317,955 bytes**, `1784c5f2adec5676e34d75950ebe25c12c4615df0d91a4ed596903a18bf4a2b3`. It was neither installed nor executed. The reference declares `showToast` returning `Promise<Toast>`, mutable Toast fields, show/hide/action support and uppercase public style values; HUD options and `confirmAlert` also remain beyond the current implementation. The receipt is temporary reference evidence, not a new product dependency or implementation source.

```text
/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-raycast-feedback-reference-yENqOv/receipt.json
```

This is source, real offline first-party child, fake-native, selected production binding and pure timing evidence. No actual AppKit interaction, Electron app, browser, server, screenshot, provider/account interaction, new third-party command, full root product build, stage, installed update or push occurred. The broader source selection retains the existing isolated bridge compilation/plain-Node refusal check; native bridge source and ABI are unchanged. The existing guarded-display limitation was not retried or bypassed. Full feedback UI/API, no-view opt-in/settings/status, SDK/Color Picker lifecycle parity, native reconciliation/icons, actual Desktop/package/installed verification and the remaining handoff requirements stay open. Restart Electron after a later appropriately verified build/install; the installed app has not changed.

Primary evidence:

```text
/tmp/tockteam-raycast-startup-feedback-red.log
/tmp/tockteam-raycast-startup-feedback-probe-red.log
/tmp/tockteam-raycast-startup-feedback-policy-red.log
/tmp/tockteam-raycast-startup-feedback-heartbeat-red.log
/tmp/tockteam-raycast-startup-feedback-heartbeat-green.log
/tmp/tockteam-raycast-startup-feedback-focused-reviewed.log
/tmp/tockteam-raycast-startup-feedback-typecheck-reviewed.log
/tmp/tockteam-raycast-startup-feedback-broader-reviewed.log
```
