# Saved Native Menu Opening Queue

Source checkpoint: `b8f30f7e`. Finite Beads slice: `tockteam-qwzg.8.14.8`. The full handoff goal and parent menu work remain active and incomplete.

## Result

An owned saved native opening now enters a bounded 64-request FIFO in the existing CommandOwner. Another transient command, startup transition or retiring slot holds that request until work and complete cleanup finish. This adds no runtime, dispatcher, plugin system or execution approval. The existing Manager remains the sole child engine and the two-slot bound is unchanged.

Each request captures immutable installation/command/digest/normalized launch identity, checks the current approved saved activation before admission, and checks it again before execution. Changed saved records are refused. Opening the same exact target during manual startup reuses that Manager's pending readiness promise and original owner. Per-opening abort tickets cancel waiting requests on native closure or handle removal; repeated committed startup notifications remain coalesced. Disable and shutdown drain and cancel retained requests. Failed cleanup retains the old slot and refuses queued work until teardown is retried successfully.

A same-menu reopen is admitted immediately, including during held retirement, so a later request cannot overtake it. The retiring transient slot in CommandOwner owns the full cleanup gate. Expected Host cancellation is quiet for both synchronous errors and promise rejections; genuine busy or launch failures still report and permit a later retry.

This covers saved native opening requests. It does not generalize manual/root-search dispatch, add a refresh scheduler, implement prepared semantic rows, or establish SDK/Color Picker lifecycle parity.

## Verification

The public real-child Main check was RED before implementation: opening the second saved menu while the first action was held reported busy rather than waiting. Further RED checks reproduced false failure reports for shutdown, Disable during held retirement and synchronous cancellation, plus an earlier same-menu reopen being overtaken by a later different target. Each is GREEN after its fix.

Final focused checks: **119 passed, zero failed/skipped/cancelled**, exit 0. Root typecheck exits 0.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-idle-main.test.ts \
  tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-desktop-menu.test.ts \
  tests/user-raycast-desktop-menus.test.ts tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-installation-main.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Ten selected production Main/real first-party offline child checks cover original saved Unicode arguments/context/fallback/type, no overlapping transient child, whole-group cleanup before the next start, exact-start reuse, waiting closure, application close, changed saved records, capacity 64, arrival order, Disable, failed cleanup/retry, and same-menu admission during held retirement. Pure controller/roster checks cover ticket identity, abort timing, committed-start coalescing, stale rejection isolation, synchronous/asynchronous cancellation and retryable real failures. All native effects in these paths are denied or replaced by the controlled fake-native boundary.

Independent final review: **60/60** assigned source/fake-native checks passed; **zero remaining confirmed findings**. The reviewer did not build/load a native module or repeat typecheck/the broader selection. Final broader source verification: **1,406 passed, 27 explicit skips, zero failures/cancellations; 1,433 total**, exit 0. Counts overlap and are not additive; this is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

Evidence paths:

```text
/tmp/tockteam-raycast-menu-open-queue-red.log
/tmp/tockteam-raycast-menu-open-queue-cancel-red.log
/tmp/tockteam-raycast-menu-open-queue-release-cancel-red.log
/tmp/tockteam-raycast-menu-open-queue-sync-cancel-red.log
/tmp/tockteam-raycast-menu-open-queue-retirement-fifo-red.log
/tmp/tockteam-raycast-menu-open-queue-focused.log
/tmp/tockteam-raycast-menu-open-queue-typecheck.log
/tmp/tockteam-raycast-menu-open-queue-regression.log
/tmp/tockteam-menu-review-queue-focused.log
/tmp/tockteam-raycast-menu-open-queue-cleanup.json
```

Two earlier broader runs preceded final fixes and are historical evidence only: the first passed before cancellation fixes were complete; the second reproduced the newly added held-retirement FIFO failure. Neither substitutes for the final run above. The separate cleanup audit covers all 17 current-slice/reviewer logs, including RED and historical runs. All **2,427** distinct recorded process groups return `ESRCH`; every own verification session has ended.

## Review

Parent and independent review applied simplification, security/hardening and performance checks. Protected assets are exact saved command authority, cancelled native openings, FIFO ordering, child/process custody and cleanup failure recovery.

Total confirmed development findings: **2, both fixed before save**.

1. **[P2] An Earlier Reopen Could Lose Its Queue Position During Retirement.** Impact: the roster waited for full release before admitting a same-menu request, allowing a later target to enter CommandOwner first. Affected paths: `src/user-raycast-desktop-menus.ts`, `src/main.ts`. Status: fixed by immediate admission into the sole Owner queue while the retiring slot continues to block execution. The public held-retirement real-child RED and final GREEN assert `First`, reopened `First`, then `Second`; cancellation and complete-cleanup checks pass.
2. **[P2] Planned Host Cancellation Was Reported as an Extension Failure.** Impact: a waiting shutdown request or an opening during Disable/retirement could append a misleading menu-failure message, including immediate throws from restored entries. Affected paths: `src/main.ts`, `src/user-raycast-desktop-menu.ts`. Status: fixed by typed Host cancellation and one identity-checked error handler for synchronous and asynchronous outcomes. Public RED/GREEN checks verify quiet cancellation and retryable real busy errors.

## Remaining Work

Prepared rows/fresh semantic callback matching, live native reconciliation, interval scheduling/floors/coalescing/backoff, full background-interaction policy, SDK-launched-menu/Color Picker lifecycle parity, complex images/icons, manual/root-search dispatch and the remaining SDK/provider/final command matrix remain open. Larger-roster responsiveness, actual AppKit tracking/click/keyboard/accessibility, Electron/signed-package loading and final full-root/build/stage/installed/human acceptance remain unverified.

There is no supported guarded extended-display driver in this thread, so no actual native interaction or screenshot was produced. No foreground app control, user profile/account/credential/Keychain/clipboard/OS-input effect, root product build/stage, installed app update or push occurred. Restart Electron after the appropriately verified updated build/install; restarting the unchanged installed app will not load this source.
