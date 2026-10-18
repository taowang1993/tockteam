# Push Callbacks — Source and Isolated Component Checkpoint

## Result

`Action.Push` and legacy `PushAction` now call `onPush()` after an accepted navigation push, with no arguments, and await its returned work. Callback failure reports failure without undoing or replaying the already-completed push. The existing mounted navigation stack remains in use.

The first-party component proof drove both public names through the actual child, current `UserRaycastManager`, existing inert renderer and finite fixture IPC. Four targets each mounted once; the root stayed mounted once. The intentional callback error retained its target, rejected the old root action, and permitted a normal Back return. The recovered root shows four callbacks and its original mount. **Back verifies preserved `onPush` state, not an `onPop` callback.**

No native Host call was made. The inherited fake browser adapter was present but unused. No product Main/IPC, actual browser/file/app effect, installed runtime, full app or broad SDK acceptance is claimed.

## Checks

- Public child RED: **1 pass / 2 fail**, both failures caused by the discarded success callback. Final public checks **4/4** cover current/legacy ordering, zero arguments, asynchronous completion, callback rejection without replay, mounted-state/stale-handle behavior, the 32-screen limit without a success callback, and owner closure during pending work.
- Final API/navigation/bundled regression **273/273**, zero skips; no-emit **246 files, zero diagnostics**.
- New capture-helper contract RED **0/3** → GREEN **3/3**; final helper/renderer/API regression **47/47**, zero skips; no-emit **247 files, zero diagnostics**.
- Original six helper tests and default **and static-group** command/renderer output bytes stayed identical. The old command, preload and proof-Main source stayed identical. API non-region bytes and all other protected source/evidence stayed identical.
- Fresh guarded display 51 capture: owned loopback CDP only, off-main and unfocused. Eight actions produced seven successful outcomes and one intentional callback failure. Runtime errors, unexpected requests and native calls: **zero**.
- **1512 × 949 CSS pixels at 2×, emulated**, PNG **3024 × 1898**. Explicit dark appearance, absent root/body skin markers, route, `isolated-push-actions` mode, loaded renderer bytes and recovered visible state were verified.
- Native window was 1366 × 994; fixture typography is not full-app typography. This is not native-fit, visual parity, installed or human acceptance.

Exact verification commands:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-push-callback-20261008.noindex-MqPaUo/run.mjs regression3-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-push-callback-20261008.noindex-MqPaUo/run.mjs typecheck3-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-push-preview-20261008.noindex-8nbyGX/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-push-preview-20261008.noindex-8nbyGX/run.mjs typecheck-final
```

Screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-push-callbacks/open-actions-preview.png
```

## Review Findings

**Confirmed product findings: 1.**

1. **P2 — Current and legacy Push actions discarded `onPush`.** Affects `src/trusted-raycast-compat-api.ts`, the shared Push constructor. **Fixed and verified for the measured success-callback paths**, using real first-party child checks and the isolated component flow. No new product finding arose during capture.

One temporary fixture issue is separate: the new API test used the nonexistent optional Manager option `openBrowser` instead of `openWebURL`; TypeScript reported TS2353. It was corrected and all final checks repeated. No actual browser was opened. The capture itself had no setup failure. All three security, simplification and performance review references were applied.

## Custody and Open Requirements

API source return verified **685 recorded owned PIDs / 549 groups absent**, **3,244 protected tuples**, stable writers and unchanged non-region API bytes. Helper/capture return verified **92 recorded owned PIDs / 59 groups absent**, including the finalizer, inspect root, owned app tree and separately recorded command group, with **3,245 protected tuples** and stable writers. Fixture directories were empty. `HEAD` stayed `41bee1024197498ee72003fc43717959c2c72b22`, the index stayed empty, and status changes were limited to the new owned test files. Source/display clocks returned early; no old clock or evidence was renewed.

Actual-return receipts:

```text
/tmp/tockteam-push-callback-20261008.noindex-MqPaUo/actual-source-return.json
/tmp/tockteam-push-preview-20261008.noindex-8nbyGX/actual-source-return.json
```

These receipts cover recorded actors, not global process containment or an OS sandbox. No root product build, staging, installation, Gallery change, Git mutation, real native/account/Keychain action or issue/Goal closure occurred.

`onPop`, broader action variants, shortcuts/styles, dynamic menus, native effects, complete Desktop/installed matrix and full compatibility remain required and **unfinished**. Restart Electron after the coordinated updated build, not as evidence that these source-only changes are in the current installed app.
