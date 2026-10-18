# Prepared Menu Rows and Fresh Callbacks

Source checkpoint: `67abf8a6`. Finite Beads slice: `tockteam-qwzg.8.14.9`. The full handoff goal and parent menu work remain active and incomplete.

## Result

Explicitly activated generic menus retain their primitive native row appearance when an idle runtime is released. The retained data contains native display fields and Host semantic keys, without the retired render tree, session or callable child handles. A fresh Host generation revokes the old generation. Synthetic row ID strings may coincide with earlier strings; authority is the new generation and private semantic map, not the string alone.

An accepted prepared click enters the existing saved-open FIFO and waits for complete prior cleanup and a fresh, settled projection. It binds only to a fresh unambiguous callback with the same section/submenu type-and-label path, item label, normalized shortcut, alternate flag and alternate-primary identity. Static duplicates also make matching ambiguous; separators and containers break alternate pairing. Keys use bounded SHA-256 values and exclude callback IDs and presentation-only subtitle/tooltip/icon/button changes. No old callback is dispatched.

At most 32 prepared/live actions are retained together. Ordinary native menu dismissal preserves accepted waiting work, while handle closure, null rendering, Disable and shutdown revoke pending authority. Fresh actions use their actual new owner/session/revision and typed click through the existing Manager. A changed or ambiguous match dispatches nothing and projects a disabled **Reopen the Menu** row. That hint remains pending through the closing notification until a later opening can show it; source state verification does not prove actual AppKit visibility.

Identical native wire snapshots are not republished, so an unchanged prepared view is not disabled by an unnecessary tracked update. The original bridge can update availability while tracking only when generation and every row field are identical; it leaves text, shape, callback identity and the button anchor in place. The wire schema and private ABI remain at version 3. General live text/row/icon reconciliation remains separate: this slice keeps prepared appearance until closure while fresh callbacks are matched in Host memory.

Prepared rows are in-memory data between runtime runs. Application restart still restores the saved primitive button with a loading fallback when no prepared content exists. No new on-disk row/handler state, runtime, plugin system, dependency or execution approval was introduced. SDK-launched menus and the dedicated Color Picker adapter retain their separate existing lifecycle.

## Verification

The initial public real-child Main check was RED: idle release replaced the settled action row with **Loading…**. It is now GREEN and proves that an accepted click during held cleanup survives ordinary dismissal, waits for the old group to stop, then invokes exactly one fresh child callback with the original click type. A second real-child case changes its label through private fixture Cache state; the prepared click performs no command metadata action and receives a disabled reopen hint.

Final focused checks: **134 passed, zero failed/skipped/cancelled**, exit 0. Typecheck exits 0.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-menu-lifetime.test.ts tests/user-raycast-menu-idle-main.test.ts \
  tests/user-raycast-menu-open-queue-main.test.ts tests/user-raycast-desktop-menu.test.ts \
  tests/user-raycast-desktop-menus.test.ts tests/user-raycast-desktop-menu-main.test.ts \
  tests/user-raycast-menu-api.test.ts tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-installation-main.test.ts \
  tests/user-raycast-menu-action-keys.test.ts tests/user-raycast-menu-prepared-controller.test.ts \
  tests/user-raycast-menu-prepared-main.test.ts tests/user-raycast-menu-build.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

Pure/controller checks cover semantic equality and differences, Unicode, callback ID replacement, duplicate/static rows, orphan/changed/ambiguous alternate primaries, unsupported shortcuts, exact fresh ownership, 32-action order/capacity/outcomes, null and native closure, stale generations, failed presentation containment, visible retry projection and its open/close lifecycle. Existing activation, restoration, FIFO, idle, failure/retry, deadline and installation checks remain green with updated prepared-row expectations.

The existing isolated universal bridge test compiles arm64 and x86_64 and confirms actual plain-Node construction refusal. Its first compile caught a signed count comparison under `-Werror`; that was corrected before final verification. It creates no application or menu. The new availability branch is reviewed source, not runtime AppKit interaction proof.

Independent final review: **52/52** assigned checks passed and **zero remaining confirmed findings**. The reviewer did not build/load a native module or repeat typecheck/the broader selection. Final broader source verification: **1,419 passed, 27 explicit skips, zero failures/cancellations; 1,446 total**, exit 0. Counts overlap and are not additive; this is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

Evidence paths:

```text
/tmp/tockteam-raycast-menu-prepared-main-red.log
/tmp/tockteam-raycast-menu-prepared-keys-red.log
/tmp/tockteam-raycast-menu-prepared-controller-red.log
/tmp/tockteam-raycast-menu-prepared-presentation-red.log
/tmp/tockteam-raycast-menu-prepared-hint-red.log
/tmp/tockteam-raycast-menu-prepared-focused.log
/tmp/tockteam-raycast-menu-prepared-typecheck.log
/tmp/tockteam-raycast-menu-prepared-native-build.log
/tmp/tockteam-raycast-menu-prepared-regression.log
/tmp/tockteam-menu-review-prepared-focused.log
/tmp/tockteam-raycast-menu-prepared-old-lifecycle-cleanup.json
/tmp/tockteam-raycast-menu-prepared-cleanup.json
```

An earlier broader run overlapped the hint fix and is historical only. An obsolete loading-placeholder wait in an earlier lifecycle run prevented its cleanup gate from resolving. The parent identified that owned test tree and stopped root group `47891`, its worker/esbuild descendants, and detached child group `47935`; both groups returned `ESRCH`. Only the identified child workspace was removed. The corrected test protects held setup/waits with `finally`, resolves the gate, closes Owner and settles its retained request.

The final cleanup audit covers 17 current-slice/reviewer logs: **1,604** distinct diagnostic child groups plus those **2** manually identified verification groups, **1,606 total**, all returning `ESRCH`. Every own verification session has ended.

## Review

Parent and independent review applied simplification, security/hardening and performance checks. Protected assets are current native custody, exact saved launch approval, callback generation/session ownership, primitive prepared appearance, queue order/capacity and cancellation. Delegated tests were inspected and corrected where a callback-ID lookup or raw-string inequality did not test that intended authority boundary.

Total confirmed review findings: **4, all fixed before save**.

1. **[P2] A Prepared Presentation Failure Could Escape the Native Callback.** Impact: a failing capacity update could throw from a prepared click instead of revoking its native handle. Affected path: `src/user-raycast-desktop-menu.ts`. Status: parent reproduced a public RED and added callback containment/cleanup, including the asynchronous opening-failure update path. The presentation failure and stale-handle checks pass.
2. **[P2] The Reopen Hint Could Be Cleared Before It Was Shown.** Impact: a change while tracking is deferred by the native bridge, but the Host previously treated the hint as already shown and cleared it on the closing notification. Affected path: `src/user-raycast-desktop-menu.ts`. Status: independently found, public state RED captured, fixed by marking it shown only on a later opening. The changed/open/close/reopen regression passes; actual AppKit visibility remains unverified.
3. **[P2] A Held Test Cleanup Could Be Stranded by a Failed Wait.** Impact: the old queue test waited for a placeholder before entering `try/finally`; prepared behavior made that wait fail and left a test child held. Affected path: `tests/user-raycast-menu-open-queue-main.test.ts`. Status: the identified owned tree was manually stopped and verified; held setup/waits and pending request settlement now stay inside protected cleanup. Updated lifecycle and final checks pass.
4. **[P3] Null Rendering Did Not Revoke the Committed Opening Signal.** Impact: the native handle was removed while its committed opening ticket still appeared live. Affected path: `src/user-raycast-desktop-menu.ts`. Status: parent corrected ticket revocation before clearing cold state. Null rendering clears prepared clicks, aborts the ticket and makes later native callbacks inert; the controller check passes.

## Remaining Work

General immediate native text/row/callback reconciliation, reserved/asynchronous and complex image/icon behavior, refresh intervals/floors/coalescing/backoff, full background-interaction policy, manual/root-search dispatch, SDK-launched-menu/Color Picker parity and the remaining SDK/provider/final command matrix remain open. Larger-roster responsiveness, actual AppKit tracking/click/keyboard/accessibility, Electron/signed-package loading, final full-root/build/stage/installed verification and human acceptance remain unverified.

There is no supported guarded extended-display driver in this thread, so no actual native interaction or screenshot was produced. No foreground app control, user profile/account/credential/Keychain/clipboard/OS-input effect, root product build/stage, installed app update or push occurred. Restart Electron after the appropriately verified updated build/install; restarting the unchanged installed app will not load this source.
