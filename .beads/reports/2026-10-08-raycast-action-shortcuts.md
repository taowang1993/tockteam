# Raycast Action Shortcuts — Bounded Checkpoint

## Result

Approved, visible extension actions now respond to their own keyboard shortcuts. They use the same guarded action path as a button click; this does not add system-wide shortcuts or give the page access to the operating system.

The independently written keyboard fixture passed through the current first-party child, Manager and inert renderer. Command/Option/Control shortcuts ran current and legacy actions, pushed and returned from a child view, and recovered from an intentional callback error. Ordinary text selection remained available. The broader Tinycast compatibility target is **not complete**.

## Confirmed Findings

**Total: 3 confirmed product findings, all fixed within the source checkpoint.** No additional confirmed product finding was introduced by the proof-helper changes. All three review references—security and hardening, code simplification, and performance optimization—were applied.

1. **[P2] Approved action shortcuts were displayed as data but did not activate actions.** Impact: extensions declaring keyboard shortcuts could not use them. Affected path: `src/user-raycast-renderer.ts`. Status: fixed by matching bounded shortcuts to currently visible action controls and reusing existing action execution. Verification: genuine public renderer RED, final 11/11 shortcut checks, and the actual keyboard proof described below.
2. **[P2] Prototype-shaped keys could be mistaken for shortcut aliases.** Impact: malformed shortcut declarations could reach an inherited property instead of a supported key. Affected path: the new parser in `src/user-raycast-renderer.ts`. Status: fixed with own-property lookup and fail-closed validation. Verification: public malformed/prototype-key regression cases.
3. **[P2] Detached or inert action controls could still match a shortcut.** Impact: a removed or inactive view could dispatch a shortcut from a retained handler. Affected path: `src/user-raycast-renderer.ts`. Status: fixed by checking connection and hidden/inert/ARIA-hidden ancestors immediately before activation. Verification: public detached/inert tests, scoped regression and stale/closed-owner checks in the isolated proof.

## Verification

- Source checkpoint `.8.9.11`: final public shortcut tests **11/11**; scoped regression **309/309**; focused TypeScript **229 files, zero diagnostics**. Actual source return: `/tmp/tockteam-action-shortcuts-20261008.noindex-UrzQck/actual-source-return.json`.
- Proof checkpoint `.8.9.12`: missing-helper RED **0/3**, final helper checks **3/3**; post-capture regression **312/312**; focused TypeScript **253 files, zero diagnostics**; scoped whitespace check passed. No skips were used in this regression.
- All eight pre-existing Open/static-submenu/Push/Pop command and renderer generator outputs remained byte-for-byte identical.
- Actual keyboard flow: six extension action events and outcomes, including one intentional rejected callback; five completed callbacks; one retained root mount; zero native Host calls. Current and legacy actions, push/return, extra-modifier rejection, ordinary draft Command+A selection, error recovery, stale revision and owner-close rejection were observed.
- Screenshot: **1512 × 949 CSS pixels at 2×**, **3024 × 1898 PNG pixels**, explicit built-in dark appearance, no active skin, exact `isolated-action-shortcuts` mode, recorded fixture route/content/state, ready fonts, zero renderer/console/request errors and zero unexpected requests.
- The actual inactive display-51 window was **1366 × 994** at **1512,96**; the screenshot viewport was emulated. This is **not native-fit evidence**.
- Owned Generic Electron root **75085** and its six recorded process identities stopped through `extended_display`. Final recorded audit: **539 PIDs and 415 groups absent**, including finalizer **75990**, with empty test fixture directories. This is evidence for recorded actors, not a guarantee about unknown descendants or global process containment.
- **3,260 protected tuples** stayed unchanged during the two-path helper/test scope. Product renderer/API/child/Manager/Main, Graph/index, dependencies, shared output, prior reports/screenshots and peer-owned work stayed read-only. Source and display custody were actually returned before publication. No Gallery, root build, installation, Git/index mutation, push, or issue/Goal closure occurred.

Exact verification commands (with `NODE_OPTIONS`, `NODE_PATH` and `NODE_COMPILE_CACHE` unset and `NODE_DISABLE_COMPILE_CACHE=1`):

```sh
.stage/node-runtime/bin/node /tmp/tockteam-action-shortcuts-20261008.noindex-UrzQck/run.mjs shortcuts-review-green
.stage/node-runtime/bin/node /tmp/tockteam-action-shortcuts-20261008.noindex-UrzQck/run.mjs regression-review
.stage/node-runtime/bin/node /tmp/tockteam-action-shortcuts-20261008.noindex-UrzQck/run.mjs typecheck-review
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs shortcut-proof-red
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs shortcut-proof-final
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs regression-postcapture
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs typecheck-postcapture
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs prepare
.stage/node-runtime/bin/node /tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/run.mjs capture
git --no-optional-locks diff --check -- scripts/user-raycast-open-action-proof.mjs
```

## Evidence

The separately allowlisted PNG shows the recovered successful state: **Callback Count 5**, **Last Callback Current**, **Root Mount 1** and shortcut hints on all four actions. It is a component proof, not a product appearance endorsement or human acceptance.

- Published PNG: `.beads/reports/2026-10-08-raycast-action-shortcuts/open-actions-preview.png`.
- Published proof: `.beads/reports/2026-10-08-raycast-action-shortcuts/proof.json`.
- Exact source/capture receipt: `/tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/source-return.json`.
- Actual source return: `/tmp/tockteam-shortcut-preview-20261008.noindex-J83ncI/actual-source-return.json`.

## Verification Causes, Not Product Findings

An initial helper-test no-emit check lacked the expected JavaScript-module declaration annotation; it was corrected before preparation and GUI work. The disposable finalizer initially inherited the prior Pop-test status filter; its assertion caught the verifier mismatch without an external file change. It was corrected, then protected tuples, current status and all cleanup checks were reverified. Earlier temporary fixture-timing/type-narrowing failures remain excluded from acceptance and are not additional product findings.

## Remaining Requirements and Limits

The preview uses an independently written first-party fixture, finite fixture IPC and the current Manager/child/renderer—not product Main or the installed application. Inherited preparation-only scaffold fields are not the proof of extension execution; the command pins, served renderer witness, Manager messages/events and visible state are.

This does not establish full SDK coverage, the pinned real-extension matrix, full-app/installed runtime, native-fit, real file/application/clipboard effects, system-wide shortcuts, native menus or human acceptance. Remaining supported convenience actions, submenu options/style, native adapters, other SDK families and final coordinated release gates remain open. Approved extensions still run as trusted local programs with account-level access; neither the child process nor these receipts constitute an operating-system sandbox.

The installed app was not rebuilt or changed. **Restart Electron after an approved app rebuild**, not merely to replace this isolated fixture.
