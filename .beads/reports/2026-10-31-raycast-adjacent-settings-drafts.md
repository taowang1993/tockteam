# Preserve Command Drafts During Settings Edits

October 31, 2026. Base: `45b8a2e1753e3bdb497406113a23ef10dd7a39f1`. Beads: `tockteam-qwzg.10.6`. This finite source/private follow-up resolves the adjacent draft-reset finding recorded in the manual shortcut editor report.

## Confirmed Finding

Total: **1 confirmed P2 finding, fixed; 0 remaining in this slice**.

1. **P2 — Metadata-only settings saves destroyed an independent running command screen and cleared draft passwords.** Affected path: `src/user-raycast-renderer.ts`. Nickname, command visibility, global launcher visibility, extension visibility, and saved text-action removal callbacks unconditionally called `applyInstallation`, although their Host setters update settings. Four public regressions reproduced removal of the mounted SDK Form; a separate fifth regression reproduced it for saved text-action removal. Fixed by a shared `applyInstallationMetadata` helper. It preserves the existing command screen, next-run argument drafts, and independent source-review candidate for the same installation state. Changed installation ID, digest, enabled state, or installed state still takes the original reset path. The shortcut editor now uses that same helper without changing its additional request/revision checks.

## Verification

Parent: **405/405** across **65 explicit selectors**, zero failures, skips, or cancellations. The exact command arguments are in the copied selection receipt. Independent reviewer: **6/6** focused cases. Parent and independent `tsc --noEmit` and the scoped whitespace check passed. Both reviews applied code simplification, security and hardening, and performance optimization; no confirmed finding remains in this slice.

The six new cases use the actual management renderer with inert JSDOM and finite bridge fakes. All five settings operations confirm their precise mutation and resulting setting, preserve the live SDK Form and its password draft, preserve a fresh next-run argument password, and accept a later patch. A real enabled-state change still retires the old Form. The fixture holds the controlled field's acknowledgement while checking the pending draft, then supplies the matching acknowledgement patch before releasing it.

Initial post-helper runs expected an unacknowledged draft after immediately acknowledging its controlled field. That fixture expectation was corrected; it was not counted as another product bug. The raw initial, corrected, saved-action RED, intermediate fixture failure, and final GREEN receipts remain unchanged. The earlier editor task's intermediate fake-error and TS2347 failures were tool outputs only, not saved receipts or overwritten logs. Its saved initial RED and final GREEN remain intact.

Evidence: **10 unchanged receipts**, two source/test pins, receipt manifest, and verification metadata. Final parent TAP SHA-256: `f110f9d29dae1d8f52d92a2157efcf272bb5594edc403a4a25c9b80c5cfd2387`.

## Limits

This is source/private regression evidence. No app, browser, native, GUI, screenshot, physical key, notification, installed smoke, account, clipboard, or Keychain check occurred. The required extended-display tool remains unavailable; no fallback was used. Build outputs and the installed app were not updated. A fresh build and Electron restart are needed to see these UX changes.

Shortcut recording and its owned pause remain in progress under `.10.4.6`. The separate Root pause primitive is concurrent parent-owned work and is excluded from this checkpoint. The full 37 groups / 131 clauses / 3 exclusions plus approved extra controls remain incomplete. The measured 735.324 ms saved-menu restoration pause and native/fidelity/provider/installed/human gates remain open. The old compatibility ledger and native authentication/publication boundaries were not changed. No push, worktree, AGENTS, root Markdown, or user-profile change was made.
