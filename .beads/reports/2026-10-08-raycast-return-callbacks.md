# Return Callbacks — Isolated Renderer Checkpoint

## Result

The current first-party extension child, current Manager and existing inert renderer exercised current `Action.Push.onPop`, legacy `PushAction.onPop` and the SDK hook’s function callback. Pushing did not call the return callback. Keyboard Back and an explicit return action each ran it once, with zero arguments, and restored the original mounted root.

Five targets and five return callbacks completed with **one retained root**, one intentional callback failure, and a successful recovery. A failed return kept the completed root and rejected the retired handle without replaying the callback. There were **zero Host native calls, runtime errors or unexpected renderer requests**.

Screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-return-callbacks/open-actions-preview.png
```

The screenshot shows **Callback Count 5**, **Last Callback Current**, **Root Mount 1**, the recovered **Action Complete** state and focused **Push Current** button. It is an isolated component harness—not the full app’s layout or typography.

## Review Findings

**Confirmed product findings in this checkpoint: 0.**

The reusable proof helper gained one optional, separately labeled return mode; no product implementation or style changed in this scope. Security/hardening, simplification and performance references were applied. All six previous Open/static-group/Push command and renderer outputs remain byte-exact. Existing tests and prior published proof were not edited.

One temporary verification cause was retained separately: an extra closing parenthesis in the new fixture template was caught by syntax/golden tests before preparation or GUI launch. It was corrected; the failed `pop-green` run is not acceptance or a product finding. The genuine `pop-red` check established missing proof exports/mode, not a missing product API.

## Verification

- Missing proof-mode RED **0/3**; corrected proof helper checks **3/3**.
- Final focused regression **298/298**, zero skips.
- Focused no-emit **251 files, zero diagnostics**; whitespace check passed.
- Real first-party command admission/digest, private runtime, compiled entry and served renderer witness verified against current-source pins.
- Ten visible action outcomes: nine successful, one expected `Return Callback Failed`.
- Current, legacy and hook callbacks; no callback on push; zero arguments; five once-mounted targets; root retained; Space on Back / Enter on explicit return; callback error/no replay and recovery; stale action and owner-close rejection.
- CSS geometry **1512 × 949 at 2×**, PNG **3024 × 1898**. Built-in explicit dark theme, `colorScheme === 'dark'`, no root/body TockTeam skin, fonts ready, exact fixture route and `isolated-return-callbacks` mode recorded.

Recorded commands within the finite scope:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-pop-preview-20261008.noindex-7xrUpv/run.mjs prepare
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-pop-preview-20261008.noindex-7xrUpv/run.mjs capture
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-pop-preview-20261008.noindex-7xrUpv/run.mjs regression-postcapture
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-pop-preview-20261008.noindex-7xrUpv/run.mjs typecheck-postcapture
```

Actual source return:

```text
/tmp/tockteam-pop-preview-20261008.noindex-7xrUpv/actual-source-return.json
```

## Launch, Cleanup and Custody

Only `extended_display` launched generic Electron 42.3.0 on non-main display **51**. Owned run `b85a33c9-7ae3-46a7-9497-0e14d2d806f2`, root PID **70018**, used its returned loopback CDP endpoint. The window was visibly inactive at `x=1512, y=96, 1366×994`; no foreground input or user-app attachment occurred. The viewport was **emulated** to the required geometry, so this is not native-fit evidence.

The guarded stop verified all five recorded app/child PIDs stopped, with `remaining: []`. Final actual return verified **531 recorded PIDs / 414 groups absent**, empty disposable runner fixtures, and the owned CDP endpoint unavailable. Browser/app/display/source/compiler custody returned early; no clocks were renewed. Recorded actors are not global/unknown-descendant or OS sandbox containment proof.

**3,255 protected tuples** and all current product/API/child/Manager/Main/renderer/dependency/Graph/old-publication bytes stayed unchanged. `HEAD` remained `41bee1024197498ee72003fc43717959c2c72b22`; the index stayed empty; only the new owned proof test was added to status. Only the reusable helper and new proof test changed.

## Remaining Scope

This verifies the measured return flow through an isolated current-source component. It does not establish full-app, installed, actual clipboard/browser/native-fit, SDK-wide or human acceptance. Approved extension code still runs as a trusted account-level local program—not an OS sandbox.

Remaining action variants, dynamic submenu behavior, native adapters, complete behavior ledger and installed matrix stay open. No product Main/native adapter change, root build/staging/install, actual account/Keychain/clipboard/browser operation, Gallery, Git/index mutation, old-publication edit or issue/Goal closure occurred. Approved screenshot/proof publication uses a separate new-path-only transaction.
