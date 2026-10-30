# Command Shortcut Settings Editor

October 31, 2026. Base: `3971c1bb66585017b52a61b7de454adff7c48557`. This checkpoint implements the manual shortcut editor through the selected installation, private persistence, owned IPC, preload, and management screen. Beads `tockteam-qwzg.10.4.6` remains in progress for recording keys and its lifetime-owned pause. Native/Desktop/installed acceptance stays under `.10.4.5`.

## Behavior

Extension settings now list each current launchable command, its saved shortcut, and the Host's registration status. The user can type a shortcut, save it, clear it, reload after a conflict, and remove a saved shortcut whose command is unavailable in the selected installation. Shortcuts normalize before submission. Invalid and reserved combinations cannot be assigned. Saving does not enable or run a command.

The Host validates the selected installation, approved digest, command, previous shortcut, and owner before persistence and confirmation. The per-command edit uses the existing whole-snapshot compare-and-swap store, preserving other commands, installation namespaces, and order. Clearing removes the stored row. Duplicate combinations and stale writes fail without replacing other settings. Metadata includes removable saved commands absent from the current inventory; this does not implement the separate global orphan-storage screen.

Registration status is a display projection of the existing Host registration owner after mutation and `onIdle` settlement. Main applies it to the general state getter and the six existing settings response seams. There is no new native polling, command import, discovery scan, OS input hook, or second runtime. The renderer retains rows, draft versions, conflict baselines, and focus across pending paints. Same-installation shortcut saves retain the independent command view and argument password draft.

## Confirmed Findings

Total: **4 confirmed findings**, **3 fixed**, **1 adjacent follow-up open**. These are separate from initial feature-absence RED checks and fixture corrections.

1. **P2 — A disposed shortcut handler could still admit a retained or queued write.** Affected path: `src/user-raycast-ipc.ts`. The new disposed fence is set before handler removal and participates in owner/current checks. The public retained-handler and queued-current regression failed before the fix and passes afterward. Fixed.
2. **P2 — Saving a shortcut reset an independent command view and password draft.** Affected path: `src/user-raycast-renderer.ts`. The original callback called `applyInstallation` for a metadata-only response. Two public regressions reproduced the empty password and removed Form input. Same-identity metadata now refreshes without retiring the screen; later extension patches still apply. Actual installation-state changes retain the reset path. Independently found, fixed, and re-reviewed.
3. **P2 — Unassigned metadata without the optional status was rejected.** Affected path: `src/user-raycast-command-shortcut-contract.ts`. Selection creates metadata before the Host adds native registration status. The contract incorrectly rejected an empty accelerator when that optional field was absent. The added public unassigned-row case failed, then passed after removing that extra rejection. Fixed.
4. **P2 — Existing adjacent settings callbacks also reset command drafts for metadata-only saves.** Affected path: existing nickname and visibility callbacks in `src/user-raycast-renderer.ts`. They retain the same unconditional `applyInstallation` pattern. Tracked separately as open `tockteam-qwzg.10.6`; not fixed or claimed covered by this checkpoint.

Parent and independent reviewers applied all three references: code simplification, security and hardening, and performance optimization. No confirmed finding remains within the manual shortcut editor after the fix. The adjacent follow-up remains open.

## Verification

The exact final command and 64 explicit selectors are in `2026-10-31-raycast-command-shortcut-editor/verification.json` and the copied selection receipt. Direct parent result: **399/399**, zero failures, skips, or cancellations. This includes the real Main constructor/callback extraction, real selected-installation catalog and private store, owned IPC, real preload, fake registration owner, JSDOM editor, renderer integration, and the existing shortcut launch/ownership/input regressions. The suite uses staged Node and inert/private fixtures. It does not execute the excluded native selectors.

Independent backend checks passed **42/42** across 11 selectors; that reviewer did not save raw output. Independent component and renderer checks passed **10/10**, with a raw TAP receipt. Parent and independent `tsc --noEmit` passed. The final whitespace check excludes only this report family's unchanged raw `.tap` receipts, which retain Node's original trailing whitespace and reporter output.

The initial public editor REDs cover missing contract/metadata/mutation/status/IPC/preload/visible-editor behavior. The retained-disposal, optional-unassigned-metadata, and command-draft regressions have distinct failing and passing receipts. The private full backend roundtrip was added after its behavior existed and has GREEN evidence only.

Two initial setter fixture expectations were corrected before the corrected RED was used: blank stored shortcut rows are invalid, and corrupt-store state must enter through the read facade rather than a validating repository write. Early component scaffold failures are not independent product findings. Parent also strengthened the renderer test: its initial clear mock rejected the clear while merely counting calls, and its identity mock returned a confirmation that the real preload would reject. The final test asserts actual successful row removal and retires an old valid confirmation after view disposal. These are test corrections, not extra product findings or native evidence. Intermediate fixture/type errors are superseded by the final passing tests; original saved receipts are preserved.

The evidence folder contains **37 unchanged receipts**, a receipt manifest, **21 source/test pins**, and verification metadata. The final parent TAP SHA-256 is `61a533ae9d936ee5c6e89551ba6fe56f77167d4c06cb8b1d214e994eb424b221`.

## Remaining Acceptance

Recording keys is not implemented in this checkpoint. The visible editor provides typed input only. An explicit recorder still needs a Host-owned document/selection/digest lease and temporary suspension of both command and Root shortcuts, preserving the user's enabled preference and restoring only owned registrations.

The supplied extended-display tool is unavailable. No app/browser/native/GUI/OS-key/notification/installed smoke, screenshot, user-app interaction, Keychain access, account use, or clipboard operation was performed. There is no foreground/main-display fallback. The installed app and build outputs were not updated. Showing this UX requires a fresh build and restarting Electron; visual acceptance remains open.

The approved extra controls and hide-saved-text-actions decision remain in scope. The full 37 groups / 131 clauses / 3 exclusions remain incomplete, as does the measured 735.324 ms saved-menu restoration pause. No final authentication, no-follow, namespace/trust validation, or synchronous native publication gate was weakened. The historical 758-pin compatibility ledger was not refreshed. No push, worktree, root Markdown, AGENTS, or user-profile change was made.
