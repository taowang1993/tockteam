# Native Action Lifetime — Source Checkpoint

## Result

An already accepted action retains its original finite Host-effect slot until its outcome or owner close, even when it pushes, pops or removes its own visible action button. The selected extension child’s asynchronous identity still has to match that active action. Removing a visible handle no longer incorrectly cancels the active action’s one approved slot.

The Manager changed only two native-branch membership checks. Session, original event/revision, current action identity, one-effect limit, input bounds, positive acknowledgement and close checks remain unchanged. Back is still initialized with its native slot unavailable; fields cannot acquire action authority. New or repeated renderer events still require current visible handles and an idle owner.

Approved code remains account-level trusted local code, **not an OS sandbox**.

## Review Findings

**Confirmed findings: 1.**

1. **P2 — The active action’s native request was rejected after its own handle disappeared.** Affects `src/user-raycast-manager.ts`. Navigation return/push and state updates retired the projected handle while the original accepted action was still awaiting its callback. The Manager required both the original active action and current projection membership, rejecting a valid finite fake-copy request as `Unowned native extension request`. **Fixed and verified** by retaining original accepted-action ownership through its outcome/close rather than consulting mutable visible handles. This was a projection-membership lifetime defect, not a revision mismatch or an OS/account escape.

Security/hardening, simplification and performance references were all applied. No dependency, protocol or native adapter was added. SDK asynchronous identity and Parent action identity remain separate checks; no approved action means no native slot.

## Verification

- Genuine public first-party RED **2 pass / 3 fail**, then GREEN **5/5**.
- Positive variants: native fake acknowledgement after owned push, pop and removed-button updates.
- Negative variants: Back, field-triggered return and a second effect stay rejected. Owner close during a delayed fake acknowledgement stops the command and prevents completion or restoration of the old action.
- Final scoped regression **294/294**, zero skips; focused no-emit **250 files, zero diagnostics**. The subsequent return-callback scope also passed **295/295** with this exact returned Manager tuple.

Recorded commands, run within the finite source scope:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-native-action-lifetime-20261008.noindex-FzqFv0/run.mjs lifetime-green
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-native-action-lifetime-20261008.noindex-FzqFv0/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-native-action-lifetime-20261008.noindex-FzqFv0/run.mjs typecheck-final
```

Actual source return:

```text
/tmp/tockteam-native-action-lifetime-20261008.noindex-FzqFv0/actual-source-return.json
```

The return verified **273 recorded PIDs / 217 groups absent**, empty fixtures, **3,252 protected tuples**, stable writers and exact unchanged Manager non-region bytes. API/child/return-test sources were frozen throughout this repair. `HEAD` stayed `41bee1024197498ee72003fc43717959c2c72b22`, the index stayed empty, and only the new native-lifetime test was added to that scope’s status. Clocks returned early, not renewed. Recorded actors are not global/unknown-descendant or sandbox containment proof.

This is finite fake-Host lifecycle evidence only. No actual clipboard/browser/account/Keychain action, GUI, Main/renderer/helper/dependency change, root build/staging/install, Gallery, Git/index mutation, old-publication edit or issue/Goal closure occurred. Actual native effects, full app, installed matrix, remaining actions and complete SDK compatibility remain open.
