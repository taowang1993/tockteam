# Own a Bounded Shortcut Recording Session

October 31, 2026. Base: `b51cd698e42c11bcbc8f45baaa8ac1da567bd847`. Beads `tockteam-qwzg.10.4.6.3` remains in progress for Main/selection/IPC integration. This checkpoint implements the Host-only recording factory and browser-safe contracts, with private composition checks against the real Root controller and command-registration manager. It does not expose a working Record button.

## Contract and Lifecycle

One slot owns preparation, recording, stop acknowledgement, and cleanup. A strict start snapshot identifies the command, approved digest, previous binding, and client correlation ID. The Host adds its own nonce and a fixed deadline 30 seconds from the initial request, including preparation time. Preparation races cancellation; a late or unresolved result cannot publish a lease or keep a cancelled begin pending.

The supplied preparer must validate the selected installation and return a target-current proof independent of the preparation check and native registration token. The factory pauses Root and command registrations through their existing managers, attempts both sides on failure, rolls back an incomplete acquisition, and defers reentrant cancellation until the synchronous pair has been attempted. It does not execute a command, save a choice, or change the enabled preference.

Document currentness and physical window visibility are separate. A visible valid document receives a stop event and keeps shortcuts paused until a matching acknowledgement says capture is disarmed. After a one-second grace period, the exact owned window must be hidden before restore. A stale but still visible document is hidden before restore as well. Unknown visibility and failed hiding retain the pause. Hidden windows clean immediately. At most three automatic retries use bounded delays; later lifecycle or explicit retry can still settle cleanup.

Request-ID-only cancellation withdraws preparation. A confirmed recording cancellation must include its nonce and represents capture already disarmed, with the same authority as stop acknowledgement. Completion additionally validates its canonical candidate, target, and deadline. The candidate remains a draft for a separate Save through the existing compare-and-swap store.

## Confirmed Findings

Total: **4 confirmed P2 findings, fixed; 0 remaining in the reviewed primitive**.

1. **P2 — Unreadable visibility was treated as hidden.** Affected path: `src/launcher-command-shortcut-recording.ts`. A throwing visibility query caused immediate restore under a possibly visible recorder. The public case reproduced that restore. Unknown visibility now requires acknowledgement or checked hiding, with failure retaining the pause. Fixed.
2. **P2 — A stale document could still show the old recording UI during navigation.** Affected path: `src/launcher-command-shortcut-recording.ts`. Document invalidation incorrectly authorized restore while its physical window remained visible. The public document-false/window-visible case failed before the fix. Physical visibility is now independent; the exact visible window is hidden first. Fixed and independently reviewed.
3. **P2 — Preparation was unbounded and cancellation did not settle begin promptly.** Affected path: `src/launcher-command-shortcut-recording.ts`. Begin awaited preparation directly and started its deadline afterward. Public cases reproduced a cancelled promise remaining pending, an unresolved preparation occupying the slot, and a deadline extended by setup time. An abort race and fixed overall deadline resolve those failures. Fixed.
4. **P2 — Request-ID-only cancellation bypassed the active stop barrier.** Affected paths: `src/launcher-command-shortcut-recording.ts` and `src/user-raycast-command-shortcut-recording-contract.ts`. The original cancel form could restore active or stopping leases before disarm acknowledgement. Both public cases failed. That form is now preparation-only; confirmed cancellation requires the exact nonce and same document. Fixed and independently re-reviewed.

Parent and independent reviewers applied code simplification, security and hardening, and performance optimization. All four findings have distinct RED/GREEN evidence. No confirmed finding remains in the factory/contract slice.

## Verification

Parent: **106/106** across **9 explicit affected selectors**, zero failures, skips, or cancellations. The exact command is in `verification.json`. Independent final result: **27/27** across the owner, contract, and real-owner composition selectors. Parent and independent `tsc --noEmit` and scoped whitespace checks passed.

The final tests include 18 owner cases, six contract cases, and three composition cases using the real Root controller and command registry with inert macOS window/key adapters. They cover both managers, stale callbacks, disabled preferences, preparation cancellation and expiry, competing starts, exact owner/nonce checks, target loss, synchronous acknowledgements, bounded retries, unreadable visibility, stale visible documents, hidden-owner cleanup, and checked hide-before-restore ordering. No native registration or physical input occurred.

The initial scaffold REDs cover absent behavior and are not counted as product findings. Early fixtures were corrected before final evidence: a preparation-only predicate cannot serve as the lasting target proof; a cancelled test promise needs a rejection handler while its later outcome is inspected; and the roundtrip fixture must consume fired fake timers, assert the disabled preference before enabling it, and check actual hide/registration order. Saved receipts remain unchanged. The earlier six-case independent contract receipt predates the nonce-cancel revision and is historical; the final 27-case independent receipt covers the current protocol.

Evidence contains **25 unchanged receipts**, five source/test pins, receipt manifest, and verification metadata. Final parent TAP SHA-256: `02a55112b7e9589b75d9adf49f5617284905f18efa94b4a7f3d18ff8e9cd737e`.

## Integration and Acceptance Still Open

Main must supply exact Root webContents/frame/session/URL/generation ownership, independent physical window queries and checked owned hiding, and a fresh selected-installation/digest/command/previous-binding proof. Selection/source changes and blur/hide/navigation/close must invalidate recording. Native registration predicates that become false when paused must not be used as the target proof. The finite IPC, preload, and visible recorder are not wired in this checkpoint.

The renderer must capture only after begin acknowledgement, wait for the recorded key and modifiers to be released, disarm before completion, and Save explicitly. A late confirmed begin after local cancellation must be cancelled using its returned nonce. Hidden-owner cleanup deliberately sends no stop event, so the UI must disarm and clear its state on `visibilitychange` and `pagehide`, with a hide-then-show regression. Stop acknowledgements must remain possible after target loss and must not wait on busy selection reads. Preload must enforce a plausible deadline window in addition to schema validation.

The required extended-display tool remains unavailable. No app/browser/native/GUI/screenshot/OS-key/notification/installed check, account, clipboard, Keychain, or fallback occurred. Build outputs and the installed app remain unchanged; the earlier UI needs a fresh build and Electron restart. No push, worktree, AGENTS, root Markdown, or user-profile change was made.

The full 37 groups / 131 clauses / 3 exclusions plus approved extra controls remain incomplete. The 735.324 ms saved-menu restoration pause and native/fidelity/provider/installed/human gates remain open. Historical compatibility-ledger pins and native final-authentication/publication checks were not changed.
