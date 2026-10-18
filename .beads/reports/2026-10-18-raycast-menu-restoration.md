# Cold Generic Menu Restoration

Source commit **`8c6a2156`** implements the finite source boundary in `tockteam-qwzg.8.14.6`: 15 owned source/test/proof-script paths, 396 insertions and 42 deletions. Generic activated menu buttons now have a production startup restoration path that executes no extension JavaScript. Opening a restored button starts a fresh approved session. The original full handoff goal and menu parent remain incomplete.

## Implemented Behavior

Desktop reads the existing independent installation catalog and command-owned activation records. Only enabled, currently approved, matching-digest records with a settled saved button produce a native button. Installation, approval, selection, enablement and restoration still never execute a command. Restoring the same roster again is inert. The roster admits at most 64 native menu entries and does not create or alter activation records.

Each button retains its installation, command and approved digest independently. Artwork is read from the authenticated bundle without importing code and is prepared once per installation during cold restoration. No callback, revision, session or action handle is restored from disk. The initial menu contains a disabled loading placeholder prepared before native sizing, while its title and tooltip retain the last settled button.

An owned native open event calls the existing CommandOwner and Manager. CommandOwner re-reads the current activation and reauthenticates its exact normalized saved launch before starting; it does not reactivate a removed or changed record. Arguments, context, fallback text and original launch type are preserved. Repeated opening notifications share the pending start. Failure before readiness permits an explicit reopen retry; a retired native handle cannot start code. The restored session is Host-owned and works without an existing launcher window; its reserved owner ID cannot identify a renderer. Existing session/action identities continue to authorize callbacks.

The first live projection takes over the original button. Source for the native bridge replaces only an explicitly marked cold placeholder while retaining the tracked menu identity. Normal disabled/busy menus do not acquire that marker. Ordinary projections clear it. Native decoding requires the boolean, and the loader/native bridge now use **ABI 3**, rejecting older artifacts. Actual open-menu row sizing, tracking, mouse/keyboard and accessibility behavior remain unverified.

Startup restores generic buttons. Successful selection, approval, recovery/removal and enable/disable management refresh the inert roster after the existing owned-command drains. Cold handles are included in explicit teardown; failure of one native close does not prevent attempts on the others, and failed custody remains retryable. Null renders continue to remove the button while retaining activation. The dedicated Color Picker path and unsupported system-picker restriction are preserved; cold Color Picker restoration remains a separate open requirement.

## Verification

The first public restoration checks were RED because the controller had no restoration operation. Review then identified ambiguous placeholder detection; explicit cold/live/disabled/busy wire assertions were RED before that correction.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test \
  --test-name-pattern='saved button|cold openings' tests/user-raycast-desktop-menu.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test \
  --test-name-pattern='saved button|placeholder provenance' tests/user-raycast-desktop-menu.test.ts
```

Final focused checks: **128 passed, zero failed/skipped/cancelled**, exit 0. Root typecheck exits 0. The independent installation/Main fixture also passes **10/10** after binding its newly referenced production restoration hook; it does not manufacture a menu implementation. The view-only generated Electron proof helpers retain explicit no-op native-menu boundaries and provide no new native evidence.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menus.test.ts \
  tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-state.test.ts \
  tests/user-raycast-menu-build.test.ts tests/user-raycast-command-owner-runtime.test.ts \
  tests/user-raycast-command-owner-proof.test.ts tests/user-raycast-argument-main.test.ts \
  tests/user-raycast-catalog.test.ts tests/user-raycast-install-selection.test.ts
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test tests/user-raycast-installation-main.test.ts
pnpm run typecheck
```

The selected production Main/real first-party offline child checks prove that restoration starts no child, first opening starts one, exact saved Unicode inputs/context/fallback/background launch type survive, actions use fresh callbacks, launcher-window loss does not cancel an activated menu, changed launch records are refused, and Disable/re-enable remove/restore buttons without importing command code. Fake-native checks cover independent installation custody, pending-open coalescing, stale handles, unsupported artwork and retryable all-handle cleanup. The universal compile/ABI/plain-Node-constructor-refusal check passes; it opens no application or menu.

Final broader source verification: **1,381 passed, 27 explicit skips, zero failures/cancellations; 1,408 total**, exit 0. The initial broader run exposed missing restoration-hook bindings in an older isolated Main fixture; those dependencies were repaired and the full selection rerun. Counts overlap and are not additive. This is not the full root suite.

```sh
NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=90000 \
  tests/user-raycast-*.test.ts tests/trusted-raycast-projection.test.ts \
  tests/trusted-raycast-view-contract.test.ts tests/trusted-raycast-kaomoji-view-contract.test.ts \
  tests/trusted-raycast-ipc-contract.test.ts tests/trusted-raycast-package-contract.test.ts
```

Logs and cleanup evidence:

```text
/tmp/tockteam-raycast-menu-restore-red.log
/tmp/tockteam-raycast-menu-restore-placeholder-red.log
/tmp/tockteam-raycast-menu-restore-focused.log
/tmp/tockteam-raycast-menu-restore-installation-main.log
/tmp/tockteam-raycast-menu-restore-typecheck.log
/tmp/tockteam-raycast-menu-restore-regression.log
/tmp/tockteam-raycast-menu-restore-final-regression.log
/tmp/tockteam-raycast-menu-restore-cleanup.json
```

The fixture checks recorded child process groups and require complete group termination. The final separate read-only cleanup audit confirms all **720** recorded groups from the final focused, installation/Main and broader runs return `ESRCH`. All owned command sessions have ended.

## Review

Parent and independent review apply the simplification, security/hardening and performance references. The protected assets are saved activation inputs, installation namespace/digest approval, native callback/session custody and full teardown. A saved appearance grants no new execution permission. Cold restoration never imports a module or uses a renderer as a native owner.

Total confirmed introduced development findings: **1, fixed before save**.

1. **[P2] Identify the Cold Placeholder Explicitly.** Impact: the initial native branch treated any menu without active actions/submenus as a cold placeholder, allowing disabled or busy settled rows to be replaced while tracking. Affected paths: `src/user-raycast-menu-native.mm`, `src/user-raycast-desktop-menu.ts`. Status: fixed with a strict Host-generated boolean and ABI 3; public wire regression checks were RED and then GREEN. Native tracked replacement now tests only the existing snapshot's explicit marker. Actual AppKit interaction remains a separate gate.

Independent final reviewer `/root/menu_deadline_review` reports **zero remaining findings**, **29/29** focused menu checks and a clean whitespace check. Typecheck was run by the parent, not independently repeated by the reviewer. The reviewer also accidentally reran the existing disposable compile/refusal test outside its assigned no-native-module-creation scope; the test removed its private artifact in `finally`, and no GUI or native interaction occurred. This supplies no actual native acceptance.

## Remaining Work

There is no 100 ms idle runtime release/reopen cycle, preserved prepared-row semantic mapping, cross-menu runtime queue, refresh scheduler/floors/backoff or background-interaction policy yet. A running menu retains its current session between openings. Color Picker cold restoration, complex icons and general live-row reconciliation remain open. Larger-roster responsiveness, real AppKit/Electron loading and interaction, signed packaging, final full-root/build/stage/installed/real-command/provider/human gates remain unverified.

This thread has no supported guarded extended-display driver, so no actual native menu interaction or screenshot was produced. No foreground app control, user-profile mutation, account/credential/Keychain/clipboard/OS-input effect, root product build/stage, installed app update or push occurred. Restart Electron after the appropriately verified updated build/install; restarting the unchanged installed app will not load this source.
