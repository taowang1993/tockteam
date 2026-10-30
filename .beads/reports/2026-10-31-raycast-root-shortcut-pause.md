# Pause the Root Shortcut During Recording

October 31, 2026. Base: `8d48e1d148decd5be0e77b53c388dc75b7708782`. Beads: `tockteam-qwzg.10.4.6.1`. This checkpoint supplies the Root-shortcut pause primitive. It does not wire a recording lease, add a Record button, or complete the parent recorder feature.

## Behavior

`LauncherOverlayController.setShortcutPaused(boolean)` temporarily suspends its shortcut independently of the saved enabled preference. The controller releases only a successfully acquired key. Resuming preserves disabled preferences; enabling while paused waits for resume. Failed registration never grants cleanup ownership.

Every acquired callback captures a distinct registration token. Pause and disable revoke that token before attempting native unregister. The old callback remains inert after a fresh registration. Queued toggles and an opening window carry the same current check through `show`, preventing a pre-pause callback from showing its window after pause/resume. Failed owned cleanup retains ownership for retry before acquiring a fresh key.

Cleanup now attempts key and window teardown independently. Window owner state and pending loads retire before cleanup callbacks. Registry and owner-clear callbacks are both attempted; window destruction is attempted even when one callback fails. Failed window loading retains its original error alongside cleanup failures. The implementation retains each error through bounded `AggregateError` groups instead of masking an earlier failure.

## Confirmed Findings

Total: **2 confirmed P2 findings, fixed; 0 remaining in this slice**.

1. **P2 — A shortcut-unregister failure skipped window destruction and prevented disposal retry.** Affected path: `src/launcher-window-controller.ts`. The previous `dispose` set its disposed flag before unregister, then threw before destroying the window; its early return prevented a later retry. A public regression reproduced the live window. Disposal now revokes callback authority, attempts both cleanup groups, and can retry the retained owned key. Fixed.
2. **P2 — Window cleanup callbacks could mask earlier failures and skip destruction or owner revocation.** Affected path: `src/launcher-window-controller.ts`. Independent review confirmed that a throwing registry disposer prevented the owner-clear callback and `window.destroy`, while replacing the native cleanup error. Failed loading also lost its original failure. Public multi-failure disposal and load regressions failed before the correction. The shared owned-window cleanup always attempts the independent steps and preserves their causes. Fixed and independently re-reviewed.

Parent and independent review applied code simplification, security and hardening, and performance optimization. No remaining confirmed finding was identified in this finite primitive.

## Verification

Parent: **432/432** across **68 explicit selectors**, zero failures, skips, or cancellations. The copied selection JSON records exact arguments. Final focused fixture: **9/9**. Independent controller selectors: **49/49**. Parent and independent `tsc --noEmit` and scoped whitespace checks passed.

The nine new cases use a real controller with inert window and global-shortcut fakes. They cover owned pause/resume, disabled preferences, fresh versus retained callbacks, failed/borrowed registration, unregister retry, queued and loading-window cancellation, disposal retry, independent multi-failure teardown, and original load-error preservation. The final new fixture uses macOS `Option+Space`; this is a fake API check, not physical input or actual registration evidence.

The first public RED reports the absent pause API. A later disposal RED reproduced a retained live window. The two multi-failure regressions independently reproduced error masking and skipped destruction. Initial fixture expectations about resuming after failed cleanup were corrected to permit cleanup of the retained owned registration before a fresh acquisition. One initial typecheck failed because the fixture explicitly supplied an undefined optional callback under `exactOptionalPropertyTypes`; a conditional spread fixes that setup error. The unchanged original receipts are retained. After that type-only fixture correction, the focused nine cases and full typecheck passed; no product source changed after the broad run.

Evidence: **15 unchanged receipts**, two source/test pins, receipt manifest, and verification metadata. Final broad parent TAP SHA-256: `b1d95bb72cd3f79c99e219d69e5b38bef38bb9ce1ab3dfbebcf1db02dfca5bc6`.

## Remaining Work

The explicit recorder still needs its Host-owned Root document/selection/digest lease, coordinated command-registration pause, finite IPC/preload, DOM capture, and cancellation/restoration flow. The new Root method is not invoked by a recording UI in this checkpoint. The separate command-registration owner already has its own pause API; it is unchanged here.

No app, browser, native, GUI, screenshot, physical key, notification, installed smoke, account, clipboard, or Keychain operation occurred. The supplied extended-display tool is absent; no fallback was used. Build outputs and the installed app remain unchanged. The UI changes in the preceding checkpoints still need a fresh build and Electron restart.

The full 37 groups / 131 clauses / 3 exclusions plus approved extras remain incomplete. The 735.324 ms saved-menu restoration pause, full native/fidelity/provider/installed/human gates, and the historical compatibility-ledger refresh remain open. Native authentication and synchronous final publication boundaries are unchanged. No push, worktree, root Markdown, AGENTS, or user-profile edit was made.
