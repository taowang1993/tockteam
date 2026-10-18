# Website Open Actions — Isolated Component Proof

## Result

The current public `Action.Open`, `OpenAction`, `Action.OpenInBrowser`, and `OpenInBrowserAction` controls were exercised through an independent first-party command, the real compatibility child, the current `UserRaycastManager`, and the existing inert renderer. The fixture’s finite IPC and browser acknowledgement adapter were **simulated**. This is not the product Main/IPC path, a real browser effect, a full-app test, an installed-runtime test, SDK-wide compatibility, or human acceptance.

- Enter/Space activation waits for one owned Host response; duplicate activation while pending issued no second effect.
- Failed acknowledgement showed “Fixture Browser Unavailable,” did not run `onOpen`, and permitted retry.
- All four names completed after positive acknowledgement. The callback checked the original, unnormalized target; the Host received the normalized HTTP(S) target.
- A rejected callback showed “Fixture callback rejected” without repeating the completed browser effect.
- Closing the owner stopped the command group. A retired action was rejected without another effect.
- The renderer received no target URL or callback function. Browser requests and unexpected runtime errors were empty.

## Evidence and Verification

Five helper contract tests passed after genuine fail-first checks: three initially missing fixture behaviors, exact compiled-byte preservation, and require-safe startup. Final focused regression: **39/39, zero skips**. No-emit check: **244 files, zero diagnostics**. Helper and generated-entry syntax checks passed.

Exact commands and phase results are retained under:

```text
/tmp/tockteam-open-action-preview-20261008.noindex-nM2zb7
```

The bounded runner commands were:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-open-action-preview-20261008.noindex-nM2zb7/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-open-action-preview-20261008.noindex-nM2zb7/run.mjs typecheck-final
```

The owned Electron instance was launched only through `extended_display`, on display 51, visibly off the main display and without focus. Playwright used only its returned owned loopback CDP endpoint. The screen was **emulated 1512 × 949 CSS pixels at 2×**, with a **3024 × 1898** PNG; dark appearance, absent root/body skin markers, route, mode, visible state, and the exact loaded renderer bytes were verified. Native window geometry was 1366 × 994, so no native-fit claim follows. The preview uses a component fixture’s typography; it is not full-app typography or visual parity acceptance.

Published screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-open-actions/open-actions-preview.png
```

## Review Findings

**Confirmed findings: 2, both in new verification tooling; 0 new product findings.**

1. **P2 — Generated entry bytes were serialized as JSON.** Affects `scripts/user-raycast-open-action-proof.mjs`. Esbuild returns `Uint8Array`; the initial writer recognized only `Buffer`. Exact-byte preflight rejected the entry before launch. **Fixed and verified** with a genuine RED → GREEN byte-preservation test and the successful owned capture.
2. **P2 — Top-level await prevented guarded entry loading.** Affects `scripts/user-raycast-open-action-proof.mjs`. The guard’s require-based loader rejected an asynchronous ESM graph before any window or command started. **Fixed and verified** with an async startup function, a genuine RED → GREEN compilation check, and the successful same-guard capture.

Five temporary verification causes were disclosed, not collapsed into product bugs: the two findings above; an omitted inherited `previewDetail` preparation input; an inspect call missing the generic Electron path; and a status call without an owned ID. The two invalid tool calls controlled no user app. Failed and partial attempt artifacts remain retained. The failed guard root was absent and its CDP port closed before the fresh bounded display attempt. Its evidence does not prove an unknown-descendant/global-process audit.

Security, simplification, and performance review references were applied. No dependency, renderer authority, shared capture helper, or product source was changed in this proof slice.

## Custody and Remaining Work

Actual return verified **154 recorded owned PIDs and 87 groups absent**, including the finalizer, the owned app tree, and separately recorded command groups. Fixture directories were empty. **3,236 protected tuples and the two new helper/test tuples** stayed stable; `HEAD` remained `41bee1024197498ee72003fc43717959c2c72b22` and the Git index stayed empty. Source/display custody returned early. Earlier clocks and all prior published Grid/Tag/Graph/CommonMark/link/callback evidence were not renewed or modified.

This receipt covers recorded actors, not global inventory, strict containment, or unknown descendants. No real browser, file/app effect, clipboard, account, Keychain, root product build, staging, installation, Gallery update, Git mutation, issue closure, or full-goal completion occurred. File/folder/application variants, wider action/SDK behavior, full-app and installed evidence, and the broader compatibility goal remain open.
