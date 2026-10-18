# Generic Menu Runtime Release

Source commit **`6044abf9`** implements the finite source boundary in `tockteam-qwzg.8.14.7`: nine exact owned source/test paths, 268 insertions and 26 deletions. Explicitly activated generic menus now release their child runtime after a 100 ms quiet period and reopen a fresh approved session on their retained button. The full handoff goal and menu parent remain incomplete.

## Implemented Behavior

The existing menu lifetime owns an optional 100 ms coalescing timer. It cannot release before the first render. An open menu, loading render, accepted running/queued action or pending application/clipboard/command-launch Host read blocks release. Render activity, Host replies, action completion and native closure provide a new quiet period. Close cancels the idle timer permanently alongside the existing 60-second work deadlines. There is no polling loop or new runtime engine.

Manager reports idle only to its exact current owner/session. CommandOwner enables this path for explicitly activated generic menus, including restored activations. SDK-launched menus do not gain saved activation or this new idle lifecycle; Color Picker retains its existing restricted lifetime and adapter. No foreground/no-view behavior or execution approval changes.

Idle retirement revokes the old runtime and callback generation, preserves the native button/title/tooltip/icon, and replaces its rows with an inert loading placeholder. Prepared row appearance and semantic callback matching are not implemented by this slice. The Manager still owns full child-group and workspace cleanup. A release promise resolves only after both runtime/native suspension succeed and the old slot is removed; cleanup failure keeps its custody and blocks new commands.

Opening during cleanup coalesces and waits for that full release, then reauthenticates the exact saved command/digest/arguments/context/type before starting the sole existing Manager. The new session inherits the still-open native menu. Closing, Disable or shutdown cancels the pending opening; it cannot start after native custody is revoked. Retiring session identity remains available for a failed cleanup's exact retry, while a fresh admitted projection clears it so a late old close cannot remove the new session's button.

The 100 ms value is a grace period before cleanup starts, not a guarantee that process shutdown, disk authentication or a new runtime finishes within 100 ms. Larger-roster responsiveness and actual native interaction are unverified.

## Verification

The public lifetime checks were RED before implementation: three existing deadline tests passed and three new idle checks failed because `activity()` did not exist. They now pass 6/6.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test tests/user-raycast-menu-lifetime.test.ts
```

Final focused checks: **105 passed, zero failed/skipped/cancelled**, exit 0. Root typecheck exits 0.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-idle-main.test.ts \
  tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-api.test.ts \
  tests/user-raycast-menu-state.test.ts tests/user-raycast-command-owner-runtime.test.ts \
  tests/user-raycast-installation-main.test.ts
pnpm run typecheck
```

Six selected production Main/real first-party offline child checks prove that open/loading/action/read work is not cut off, closed settled work releases its entire group, the button remains without callable old rows, reopening starts a different PID/session with fresh callbacks and preserved launch type, and a held cleanup gates one new start until the old group is gone. Disable cancels that pending start; failed cleanup retains the slot and retries full teardown. The fake-native roster additionally verifies exact saved launch ownership, cancelled openings, independent entries and late-close isolation. These are source/controlled-boundary checks, not actual AppKit evidence.

Final broader source verification: **1,392 passed, 27 explicit skips, zero failures/cancellations; 1,419 total**, exit 0. Independent final review reports **zero findings** and **64/64** assigned focused checks. The reviewer did not repeat typecheck or the broader selection. Counts overlap and are not additive; this is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

Logs and cleanup evidence:

```text
/tmp/tockteam-raycast-menu-idle-lifetime-red.log
/tmp/tockteam-raycast-menu-idle-lifetime.log
/tmp/tockteam-raycast-menu-idle-main.log
/tmp/tockteam-raycast-menu-idle-focused.log
/tmp/tockteam-raycast-menu-idle-typecheck.log
/tmp/tockteam-raycast-menu-idle-regression.log
/tmp/tockteam-raycast-menu-idle-cleanup.json
```

The final separate read-only audit covers singular and plural process-group log records from the final focused and broader runs. All **779** distinct recorded groups return `ESRCH`; all own verification sessions have ended.

## Review

Parent and independent review apply simplification, security/hardening and performance checks. The protected assets are saved command authority, runtime/process custody, callback generations, native button ownership and cancelled reopening. Retained appearance cannot keep an old callback alive or grant a new command launch.

Total confirmed introduced development findings: **1, fixed before save**.

1. **[P2] Retain the Retiring Session for Cleanup Retries.** Impact: suspending a controller clears its live session, so matching only that live identity would let a retry skip the suspended native handle after runtime cleanup failed. Affected path: `src/user-raycast-desktop-menus.ts`. Status: parent corrected this during implementation before final verification. The roster retains the retiring session until fresh admission; real-child failure/retry and fake-native cancellation/late-close checks pass. The new live session cannot borrow the old close identity.

Independent reviewer `/root/menu_deadline_review` inspected timer predicates, Host read/action drain, full slot-release promises, retry custody, captured launch identity and Main close/disable/quit wiring; its final current-source review reports zero confirmed findings. Actual AppKit tracking delivery and native menu behavior remain unverified rather than counted as source bugs.

## Remaining Work

Prepared rows and semantic fresh-callback matching are still missing; this slice uses a loading placeholder between runtimes. Cross-menu runtime queuing, interval scheduling/floors/coalescing/backoff, full background-interaction policy, SDK-launched-menu idle parity, Color Picker cold restoration/idle parity, complex icons and general live-row reconciliation remain open. Larger-roster performance, actual AppKit/Electron/signed-package behavior and final full-root/build/stage/installed/real-command/provider/human gates are unverified.

There is no supported guarded extended-display driver in this thread, so no actual native interaction or screenshot was produced. No foreground app control, user-profile mutation, account/credential/Keychain/clipboard/OS-input effect, root product build/stage, installed app update or push occurred. Restart Electron after the appropriately verified updated build/install; restarting the unchanged installed app will not load this source.
