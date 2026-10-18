# Raycast Action Styles — Bounded Checkpoint

## Result

Actions marked as destructive now use TockTeam’s shared caution color and have a separate accessible **Destructive Action** description. Regular actions keep their existing appearance and keyboard behavior. This changes presentation only: it adds no delete, file, application, clipboard or other system permission, and is not a substitute for confirming an irreversible action.

The current first-party child, Manager and inert renderer showed the public SDK style correctly. Keyboard actions, an intentional callback failure and recovery still worked with zero native Host calls. The complete Tinycast compatibility target remains open.

## Confirmed Findings

**Total: 1 confirmed product finding, fixed in this source checkpoint.** The proof-helper changes introduced no additional confirmed product finding. Security and hardening, code simplification, and performance optimization references were all applied.

1. **[P2] Destructive actions were indistinguishable from regular actions.** Impact: an extension’s caution mark had no visible effect or separate accessible description. Affected path: `src/user-raycast-renderer.ts`. Status: fixed through one shared action-presentation helper at the three existing Form/Detail/collection control paths. Verification: genuine public renderer RED (empty color versus the shared DSH error token), **7/7** public style tests, **319/319** scoped source regressions, focused TypeScript **254 files / zero diagnostics**, and the isolated current-child proof below. The fix does not add native authority.

## Current-Child Verification

- Separate helper RED **0/3** → GREEN **3/3**. Final post-capture regression **322/322**, with no skips; focused TypeScript **255 files / zero diagnostics**; scoped whitespace check passed.
- All **10** prior Open/static-submenu/Push/Pop/shortcut command and renderer generator outputs remained byte-for-byte identical.
- The actual SDK `Action.Style.Destructive` reached the current first-party child, Manager and inert renderer without modifying API/child/Manager/Main. Caution text computed to **rgb(242, 90, 90)**, matching the shared DSH error alias, versus regular text **rgb(249, 250, 251)**. It retained `aria-description="Destructive Action"`, its literal action name and `Meta+E` shortcut.
- Measured caution-text contrast on the actual composited action background: **4.7747704582:1**, before and after callback failure/recovery. This measures the built-in **dark palette only**; light and named-skin contrast are not claimed.
- Six keyboard action events/outcomes, including one intentional rejected callback; five completed callbacks; one retained root mount. Current/legacy actions, keyboard push/return, extra-modifier rejection, ordinary draft selection, error recovery and stale/closed-owner rejection remained intact. **Zero native Host calls**, zero renderer/console/request errors and zero unexpected requests.
- Canonical dark/no-skin screenshot: **1512 × 949 CSS pixels at 2×**, **3024 × 1898 PNG pixels**; exact `isolated-action-styles` mode, recorded fixture route/content/state and ready fonts. The actual inactive display-51 window was **1366 × 994** at **1512,96**. Screenshot geometry was emulated, **not native-fit evidence**.
- Owned Generic Electron root **78407** and its five recorded process identities stopped through `extended_display`. Final helper/capture audit: **536 PIDs and 413 groups absent**, including finalizer **79111**, with empty fixture directories. Source-only style audit separately verified **266 PIDs and 207 groups absent**. These audits cover recorded actors only, not unknown descendants, global process containment or an operating-system sandbox.
- The source style scope preserved **3,264 protected tuples** and every non-owned renderer byte. The helper/proof scope preserved **3,265 protected tuples**. Both source scopes and the display were actually returned before a separate new-publication scope. Product API/child/Manager/Main, Graph/index, shared outputs, dependencies, prior reports/screenshots and peer work stayed read-only.

Exact commands, with `NODE_OPTIONS`, `NODE_PATH` and `NODE_COMPILE_CACHE` unset and `NODE_DISABLE_COMPILE_CACHE=1`:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-action-style-20261008.noindex-Gc5Axs/run.mjs style-red
.stage/node-runtime/bin/node /tmp/tockteam-action-style-20261008.noindex-Gc5Axs/run.mjs style-matrix
.stage/node-runtime/bin/node /tmp/tockteam-action-style-20261008.noindex-Gc5Axs/run.mjs regression-final
.stage/node-runtime/bin/node /tmp/tockteam-action-style-20261008.noindex-Gc5Axs/run.mjs typecheck-final
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs style-proof-red
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs style-proof-green
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs regression-postcapture
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs typecheck-postcapture
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs prepare
.stage/node-runtime/bin/node /tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/run.mjs capture
git --no-optional-locks diff --check -- src/user-raycast-renderer.ts scripts/user-raycast-open-action-proof.mjs
```

Public renderer tests cover Form, Detail, List/Grid actions and selected List detail; regular/default/malformed styles; literal labels and rejected CSS/HTML injection; replacement resets; retired Detail controls; pending/error/shortcut recovery. The browser capture checks the current Detail fixture, not every rendering path or theme.

## Evidence and Limits

- Published screenshot: `.beads/reports/2026-10-08-raycast-action-styles/open-actions-preview.png`.
- Published proof: `.beads/reports/2026-10-08-raycast-action-styles/proof.json`.
- Actual renderer source return: `/tmp/tockteam-action-style-20261008.noindex-Gc5Axs/actual-source-return.json`.
- Actual helper/capture source return: `/tmp/tockteam-action-style-preview-20261008.noindex-GPGJAc/actual-source-return.json` (**18:40:54.153Z**).

The reviewed screenshot shows the recovered successful state—**Callback Count 5**, **Last Callback Current**, **Root Mount 1**—with only **Callback Error** in the caution color. The fixture’s inner heading remains **Keyboard Actions** because the existing keyboard flow is reused; the outer heading/mode identifies the separately labeled **Action Styles — No Native Effects** capture. No appearance endorsement or human acceptance is inferred.

This is an independently written first-party component proof through finite fixture IPC, not product Main or an installed application. Preparation-only scaffold fields are not the extension-execution evidence; actual command/runtime pins, the served renderer witness, Manager messages/events and measured visible state are.

No actual destructive operation, OS input, system-wide shortcut, native dialog, user app attachment, Gallery change, root build/staging, installation, Git/index mutation, push or issue/Goal closure occurred. Full native effects, convenience variants and other SDK behavior, the pinned real-extension matrix, full-app/installed evidence and human acceptance remain unresolved. A trusted child process is not an OS sandbox. Earlier checkpoints and their clocks were not renewed.

The installed app is unchanged. **Restart Electron after an approved app rebuild** to use the changed product source.
