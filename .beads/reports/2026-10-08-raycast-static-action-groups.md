# Static Action Groups — Isolated Component Proof

## Result

An independent first-party command now uses `ActionPanel.Submenu` and its legacy name `ActionPanelSubmenu` to group ordinary actions. Nested children retain their order, callbacks and command ownership through the current child, `UserRaycastManager` and inert renderer. The existing flat action list is preserved; this is not a hierarchical menu implementation.

The guarded component capture verified two nested section projections (“More” and “Older”), with no effect handle on either container, and five ordinary action controls. All four current/legacy website actions waited for a simulated Host response, recovered from failure, checked the original callback target, and rejected retired actions. Target URLs did not reach the renderer. A callback error did not repeat its completed effect.

**Boundary:** the component uses finite fixture IPC and a fake browser acknowledgement adapter. It does not test product Main/IPC, an actual browser or file/app effect, a full app, an installed runtime, broad SDK compatibility, or human acceptance.

## Checks

- Public API missing-member RED → GREEN; final API regression **263/263**, zero skips; no-emit **245 files, zero diagnostics**.
- Grouped capture-helper RED **5 pass / 1 fail** → GREEN **6/6**. Final helper/renderer/API regression **44/44**, zero skips; no-emit **245 files, zero diagnostics**.
- The original five helper tests and default command/renderer output bytes remain identical. API changes are limited to the static submenu initializer and legacy alias; all other API bytes remain identical.
- The owned Electron window used `extended_display` on display 51, was off the main display, and was not focused. Playwright controlled only the returned owned loopback CDP endpoint.
- Capture: **1512 × 949 CSS pixels at 2×, emulated**, PNG **3024 × 1898**. Explicit dark appearance, absent root/body skin markers, mode `isolated-static-action-submenus`, exact route/content, loaded renderer bytes, and no unexpected runtime errors or requests were verified.
- Native window geometry was 1366 × 994. The fixture’s typography is not the full app’s typography. No native-fit or visual parity acceptance is claimed.

Exact commands and durable receipts:

```text
/tmp/tockteam-action-submenu-20261008.noindex-a7hZnu
/tmp/tockteam-submenu-preview-20261008.noindex-YSGBCk
```

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-action-submenu-20261008.noindex-a7hZnu/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-submenu-preview-20261008.noindex-YSGBCk/run.mjs regression-final
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node /tmp/tockteam-submenu-preview-20261008.noindex-YSGBCk/run.mjs typecheck-final
```

Screenshot:

```text
/Users/taowang/projects/tockteam/.beads/reports/2026-10-08-raycast-static-action-groups/open-actions-preview.png
```

## Review Findings

**Confirmed product findings: 1.**

1. **P2 — Missing current and legacy submenu names prevented static command boot.** Affects `src/trusted-raycast-compat-api.ts`. **Fixed and verified for static title/children grouping only**, through real first-party public child tests and the guarded component flow. Dynamic/hierarchical behavior is not fixed by this checkpoint.

Two temporary verification causes are separate from that finding: an extra parenthesis in the appended helper test (its syntax failure is excluded from behavioral RED), and an inherited finalizer that filtered existing untracked writer paths on only one side of its status comparison. Both were corrected; the actual repository status was unchanged. The successful capture had no unexpected runtime error. Security, simplification and performance references were applied.

## Custody and Remaining Work

The API source return verified **241 recorded owned PIDs / 193 groups absent** and **3,240 protected tuples**, plus unchanged non-region API bytes. The helper/capture return verified **97 recorded owned PIDs / 60 groups absent**, including the finalizer, the owned app tree and separately recorded command group, with **3,240 protected tuples** and stable writer tuples. Fixture directories were empty. `HEAD` stayed `41bee1024197498ee72003fc43717959c2c72b22`; the Git index stayed empty. Source/display custody returned early; old clocks, publications, Graph work, and other protected paths were not renewed or modified.

Receipts cover recorded actors, not a global process inventory, unknown descendants, or an OS sandbox. No root product build, staging, installation, Gallery update, Git mutation, account/Keychain/clipboard use, real native effect, issue closure, or full-goal completion occurred.

Submenu `onOpen`, search/filtering, icons, container shortcuts and automatic focus requests currently fail explicitly rather than silently succeeding. They remain required, unfinished work under the broader target—not accepted exceptions. Wider actions, full-app/installed command evidence, and the complete compatibility objective remain open.
