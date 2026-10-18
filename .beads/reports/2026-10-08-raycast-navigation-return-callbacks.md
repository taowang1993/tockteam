# Navigation Return Callbacks — Source Checkpoint

## Result

`Action.Push.onPop`, legacy `PushAction.onPop`, and the SDK’s actual `useNavigation().push(component, onPopFunction)` signature now retain a private callback for the pushed screen. It starts before that screen is removed, takes zero arguments, and is retired before invocation so recursive returns cannot replay it or remove the next screen.

The selected child settles accepted asynchronous callbacks before releasing the original action or field acknowledgement. Nested callbacks added while settling are also drained. The existing 32-screen limit remains; accepted return work is bounded to 256 callbacks per event. This is a work-count bound, not a promise that arbitrary trusted extension code cannot hang. Owner close still stops the command.

Callbacks and promises never cross the inert renderer boundary. The prior `AsyncLocalStorage` native guard remains byte-identical. Back and field events do not acquire native authority. A separate, narrow Manager lifetime repair is documented in `2026-10-08-raycast-native-action-lifetime.md`.

Approved extensions remain trusted local programs with account-level access. This is **not an OS sandbox**.

## Review Findings

**Confirmed findings in this source checkpoint: 3.** All are fixed and verified for the measured paths.

1. **P2 — Documented return callbacks were dropped.** Affects `src/trusted-raycast-compat-api.ts` and `src/user-raycast-child.ts`. Current, legacy and hook-based pushes returned without running `onPop`; asynchronous callback completion/errors could not be acknowledged. Per-navigation-key callbacks and original-context settlement now cover Back, explicit pop, root return and field-triggered return.
2. **P2 — A callback-pushed replacement inherited retired search text.** Affects `src/user-raycast-child.ts`. The newly enabled reentrant callback could replace a screen at the same depth, causing the old depth-indexed cache to restore `Retired Query`. Search snapshots now use the existing unique navigation keys and prune removed keys. The repaired public fixture demonstrated the exact wrong value before the correction.
3. **P2 — Failed return callbacks acknowledged before publishing completed state.** Affects `src/user-raycast-child.ts`. A callback updated the retained root and then failed, but the caller received the failure while still seeing `Not Returned`. Both negative outcome paths now flush completed state before reporting the original failure. Caller failures and callback failures preserve the caller’s primary error without replaying the return.

All three review references—security/hardening, performance and simplification—were applied. No dependency or generic native capability was added. Navigation and work counts remain bounded; original session/event/revision, one-effect, stale-handle and owner-close checks remain in place.

## Verification

- Genuine missing-callback RED: **0/1**; first GREEN covered current, legacy and hook pushes.
- Genuine replacement RED: **1/2**, actual `Retired Query` instead of empty; corrected GREEN **2/2**.
- Genuine failure-state RED: **6/7**, actual `Not Returned` after the failure acknowledgement; corrected GREEN **7/7**.
- Final public suite **10/10**: three push variants, zero arguments, retained root, recursive once-only return, replacement search, top-down root return, asynchronous failure/no replay, four field caller/return-failure combinations, close, invalid callback, 256-callback boundary, one fake acknowledged copy followed by failure, nested during-drain work, and explicit unowned rejection.
- Final focused action/native/navigation/form/bundled/helper regression **295/295**, zero skips.
- Focused no-emit **250 files, zero diagnostics**; scoped whitespace checks passed.

Recorded commands, run within the finite source scope:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-navigation-callbacks-20261008.noindex-9E3B6f/run.mjs callback-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-navigation-callbacks-20261008.noindex-9E3B6f/run.mjs regression-complete-source
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-navigation-callbacks-20261008.noindex-9E3B6f/run.mjs typecheck-complete-source
```

Actual source return:

```text
/tmp/tockteam-navigation-callbacks-20261008.noindex-9E3B6f/actual-source-return.json
```

It verified **622 recorded PIDs / 491 groups absent**, empty fixture directories, **3,251 protected tuples**, stable writer tuples and exact unchanged non-region API/child bytes. The separately returned Manager/test tuples were the only authorized protection-baseline exception; no clocks were renewed. `HEAD` stayed `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty; only the two new owned test paths were added to status. Recorded actors do not prove global or unknown-descendant containment.

## Excluded Verification Causes

The first replacement RED/GREEN runs used a no-op search callback and emitted no patch; both are excluded from product findings and behavior acceptance. The repaired state-updating fixture and `replacement2` runs are authoritative. The fake-copy adapter’s owner/text signature was corrected before the decisive native-owner RED. A cleanup assertion from the earlier failed fake-copy fixture retained one known-owned directory; it was removed only after all recorded old PIDs were absent. None is counted as a product finding.

## Remaining Work

This is source and fake-Host evidence, not rendered/full-app, installed, actual-native or human acceptance. A separate current-source inert-renderer proof is still required. Other action variants, native adapters, dynamic submenu behavior, the full SDK ledger and final installed matrix remain open.

No actual clipboard/browser/account/Keychain action, GUI, root product build/staging/install, Gallery, Git/index mutation, old-publication edit or issue/Goal closure occurred.
