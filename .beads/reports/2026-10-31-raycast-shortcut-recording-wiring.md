# Connect Shortcut Recording to the Owned Launcher

October 31, 2026. Base: `d8db350f9fcf772bc4eb365bd754d26de446c2b9`. Beads `tockteam-qwzg.10.4.6.3`. This checkpoint connects the previously verified recording owner to Main, selected-installation validation, owned IPC, and the restricted preload bridge. The visible editor still accepts typed shortcuts; Record and Cancel controls are the next slice.

## Behavior and Ownership

Begin validates the selected installation, approved digest, launchable command, and previous saved binding without enabling or importing a command. A separate selection epoch invalidates the lasting target proof before any settings mutation begins, including failed or no-op mutations. Main also checks its source/index revision, availability, and the bounded in-memory saved-binding snapshot. These checks remain independent of the temporary native shortcut pause and the preparation-only predicate.

Main captures the exact Root window, webContents, main frame, dedicated session, URL, and owner generation. Physical visibility and checked owned hiding remain available when the document becomes stale. Source changes, selection changes, blur, hide, navigation, close, IPC disposal, and shutdown reach the recording owner. Blur notification also runs when the user's hide-on-blur preference is off. An old failed begin revalidates its lease instead of unconditionally stopping a newer session.

The three finite IPC methods validate arity and strict snapshots before invoking Main. End and stop acknowledgement do not read selection state or wait for a busy editor. The preload validates the complete echoed request and a plausible deadline, then returns an immutable lease. A correlated invalid confirmation is withdrawn with its Host nonce before the error is reported. Stop messages use one owned subscription with retired-handler and repeated-disposer fences.

## Confirmed Findings

Total: **5 confirmed P2 findings, fixed; 0 remaining in the reviewed backend slice**.

1. **P2 — Failed cleanup could leave owned IPC handlers registered.** Affected paths: `src/user-raycast-ipc.ts`, `src/launcher-window-ipc.ts`. A throwing recording cleanup skipped handler disposal; a throwing per-channel removal then stopped batch cleanup with 26 handlers remaining. Cleanup now attempts both recording revocation and the complete owned batch, preserves independent failures, and performs complete startup rollback. Public failure receipts are `shortcut-recording-ipc-first-implemented.tap` and `shortcut-recording-ipc-dispose-green.tap`; their filenames do not imply a pass. Final cleanup and rollback checks pass.
2. **P2 — A rejected begin echo leaked an acquired recording pause.** Affected path: `src/user-raycast-ipc.ts`. Main could acquire a lease but return a mismatched command identity; IPC rejected it before preload could see the nonce and withdraw it. The real factory/IPC/preload regression failed. IPC now withdraws only a parsed lease with the matching request ID and nonce. All four mismatched echo fields restore both owners; a different request ID cannot cancel another lease.
3. **P2 — A retired native listener could deliver into a later subscription.** Affected path: `src/launcher-preload-bridge.ts`. A retained removed handler dispatched to the new listener set. The receiver now verifies its own generation before delivery. The public stale-handler failure is preserved and the final listener checks pass.
4. **P2 — Repeated old unsubscribe could remove a new subscription.** Affected path: `src/launcher-preload-bridge.ts`. Calling an old disposer again could remove a later subscription using the same callback. A per-subscription idempotence fence fixes it. The corrected independent RED is `shortcut-recording-preload-disposer-corrected-red.tap`; it dispatches through the current handler. Earlier split fixtures dispatched through the old handler and are not evidence for this second finding.
5. **P2 — A retired window blur could hide the replacement launcher.** Affected path: `src/launcher-window-controller.ts`. The blur observer's final hide branch used the controller's current window without checking the event's captured window. The unchanged replacement-window regression failed. Both blur notification and hide now require the captured current window. The regression and existing Root pause checks pass.

Parent and independent reviews applied simplification, security and hardening, and performance optimization. Setup failures and environment-limited acceptance are not counted as findings.

## Verification

Parent final: **497/497 across 79 explicit CPU-only test selectors**, no failures, skips, or cancellations. Staged Node ran `--test --test-reporter=tap` with the exact selectors retained in `verification.json` and `receipts/shortcut-recording-wiring-parent-final-selection.json`. Staged TypeScript `--noEmit --pretty false` and scoped whitespace checks passed. Final TAP SHA-256: `d7c96ff96774a5dff0242c21cad26c0c77c5700c354ef52a7588e6e7c9c4603d`.

Independent Main/Root verification passed 81 checks and TypeScript; those command results remain tool-output evidence rather than a saved TAP. Independent selected-installation checks and the final three-case composed wiring TAP are archived. The final composed test crosses actual Main expressions, the real selection/catalog/private persistence/store, Root controller, command registry, owned IPC, and preload with fake window and native-key adapters. It proves unsaved completion, separate explicit Save, busy-epoch revocation, stop/ACK ordering, document replacement, and stale nonce rejection. Cached command availability is seeded: this is not a provider-indexing/admission or real native-key proof. Disabled-command recording admission is covered separately by the real selection tests.

The first 78-selector parent run passed 474/494. Its 20 failures came from older extracted-Main fixtures missing newly introduced recording locals; three minimal fixture updates preserve their assertions. The same selection then passed 494/494. The final new composition fixture was corrected to use an enabled installation for its registered-command claim, and now registers cleanup immediately, attempts every release, and preserves cleanup errors. Earlier raw receipts remain unchanged.

Initial absent-behavior REDs, the selection test's early TypeScript syntax error, and the listener fixture corrections remain distinguishable from product regressions. Raw `.tap` files include Node's human reporter where originally used. An archive copy caught during a live parent run is preserved and explicitly marked `unstable-copy-not-evidence`; a separate settled copy and the final parent receipt supply acceptance evidence.

The supporting directory contains **47 raw receipts, including one excluded unstable copy, 20 source/test pins, a receipt index, and verification metadata**. All valid archived copies were compared byte-for-byte with their originals; raw evidence was not normalized.

## Remaining Acceptance

Visible Record and Cancel controls, DOM capture after acknowledgement, key-release completion, disarm before End/ACK, hidden-then-shown cleanup, and late begin cancellation remain in `tockteam-qwzg.10.4.6.4`. Completion must remain an unsaved draft until the existing explicit Save.

The supplied extended-display tool is unavailable. No app/browser/native/GUI/screenshot/physical-key/notification/installed check, account, clipboard, Keychain, or fallback was used. Build outputs and the installed app were not changed. Showing these UX changes requires a fresh build and Electron restart. No push, worktree, AGENTS, root Markdown, or user-profile change occurred.

The full 37 groups / 131 clauses / 3 exclusions plus approved extras remain incomplete. The 735.324 ms saved-menu restoration pause and native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and final authenticated native publication were not changed.
