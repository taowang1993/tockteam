# Command Shortcut Launcher Wiring

Source/private checkpoint on main, based on 7e2e8c41. The full goal remains open: 37 macOS groups, 131 clauses, three explicit exclusions and the approved extra controls.

## Result

Saved command shortcuts now connect through Desktop Main, an acquired registration, a current launcher document, guarded IPC, restricted preload and the real Root command form. Commands with no arguments use automatic activation. Declared arguments require the existing required/text/password/dropdown form in a transient native HTML dialog. The previous SDK screen stays mounted behind the form. No shortcut enables or approves an installation.

Current complete indexed command IDs drive registration before search visibility filters; persisted choices survive absence and conflicts. No extra catalog polling was added. Source transitions retire bindings before teardown. Preferences stop command execution through an explicit reason while retaining the command inventory; selection only rescans when the shared stop actually cleared it. The opening callback and pending form use separate lifetimes. Window reload, role/session/URL/frame changes, hiding, retirement, cancellation and teardown revoke only the owned pending frame.

An ordinary queued search cannot publish over pending shortcut inputs. Root subscribes before startup search, and preload retains at most one validated message for a late subscriber. Refresh returns a new review frame without repeating automatic activation, keeps non-password drafts, and clears passwords. Accepted commands transfer to the existing command owner and survive closing their inputs. Shortcut arguments and stale search text do not enter search history.

Shortcut frames reuse chosen icon projection and the existing current-frame image observer, including reset to original artwork. A failed hidden shortcut uses a generic, current-owner notification or an owned warning fallback; failure never grants a retry action or exposes private arguments.

## Confirmed Findings

Total: 8 confirmed P2 findings fixed during this implementation. None remain in the final parent and independent source reviews. All three references were applied: simplification, security/hardening and performance.

1. **P2 — Preference saves lost shortcut availability.** The shared stop cleared the inventory without restoring it. Paths: src/main.ts and src/user-raycast-install-selection.ts. Fixed with an explicit preference stop reason and registration synchronization without new inventory scans. The initial restoration experiment and its RED/GREEN evidence remain; the final no-scan regression and real selection callback checks pass.
2. **P2 — Initial shortcut artwork skipped the chosen extension icon.** Path: src/main.ts. Fixed by using the existing Core image projection and image observation. The actual Main factory regression failed on original artwork before correction and passes.
3. **P2 — Icon reset lost the original artwork identity.** Path: src/launcher-command-shortcut-intents.ts. A copied projected row lost Core's WeakMap association. The observer now receives the original projected target item. A real Core/ActionStore/image-observer reset regression failed with zero patches and passes with the original image.
4. **P2 — Refresh retained a password.** Paths: src/launcher.ts and src/launcher-command-inputs.ts. An expired action could preserve a password in the refreshed form. Explicit password clearing preserves ordinary drafts and requires a new Run. The full roundtrip failed before correction and passes.
5. **P2 — Refocusing shortcut inputs destroyed a background SDK draft.** Path: src/launcher.ts. The ordinary focus handler closed the underlying tool. Pending shortcut focus now stays in its dialog. The real Root SDK-draft regression failed and passes.
6. **P2 — Late preload subscribers replayed a pre-refresh frame.** Path: src/launcher-preload-bridge.ts. Successful refresh now advances only its still-current cached intent/nonce. Close and replacement races cannot revive an old frame. RED/GREEN checks pass.
7. **P2 — Rejected or unchanged selection could force a full scan.** Path: src/main.ts. Recovery originally rescanned even before the shared stop. A unique inventory revision now limits scans to actual clearing, including recovery after a post-close failure. The no-op/pre-close rejection regression failed and passes.
8. **P2 — A hidden no-view failure had no visible feedback.** Paths: src/main.ts and src/launcher.ts. Main now provides generic feedback only for the exact current launcher document and result nonce, and Root retains a disabled failure dialog without automatic retry. Hidden-failure RED/GREEN and notification/fallback/stale-owner CPU checks pass.

## Verification

Parent final: **296/296**, no failures, skips or cancellations, across 44 explicit Node selectors. Final receipt: receipts/shortcut-wiring-final-after-feedback.tap. Independent final: **121/121** across 13 explicit selectors, no failures, skips or cancellations; the reviewer did not save raw TAP. Parent and independent TypeScript checks exited 0. Source whitespace checks passed before copying receipts. Exact commands and limits are in verification.json. Current source/test byte pins are in source-sha256.json.

The private roundtrip executes actual Main factory expressions, the real registration and intent owners, guarded IPC, a browser-bundled restricted preload, real Root and existing input controls, and fresh private catalog/prepareCommandLaunch admission. Native key registration, BrowserWindow, notifications, child starting and dialog top-layer behavior are inert fakes. The fixture command files remain unimported. This is CPU and DOM evidence; it is not native button publication, actual OS shortcuts, rendered pixels or installed-app acceptance.

Raw receipts are copied byte for byte and indexed by receipt-manifest.json (47 files). Some earlier .tap files contain Node's default human-readable reporter; the final receipt uses --test-reporter=tap. Earlier intermediate successes and setup failures are retained distinctly. Invalid initial result descriptions, the first JSDOM global export setup, VM-realm assertion setup and a missing fixture import are test setup failures, not product RED. The old existing-fixture failures were missing VM context globals. The first observer RED supplied by a subagent was a summary and was excluded; the parent reproduced all four behavioral failures and retained the full output. The first failed roundtrip setup left one private CPU fixture; its exact source bytes were rechecked before removal, recorded in receipts/shortcut-roundtrip-setup-cleanup.json. Later fixtures register cleanup before setup.

## Remaining Acceptance

The supplied extended_display tool is unavailable (checked 2026-10-30 17:25:45 UTC). No Electron/browser/native launch, global key, user notification, account, Clipboard, Keychain or installed-app action was performed. No screenshot is claimed. Actual dialog focus/geometry, current macOS global shortcut registration/conflicts, notification/fallback behavior, Native/SDK fidelity and installed acceptance remain open. No product build or package was made from these sources; the running app still requires a fresh build and restart for these UX changes.

The shortcut editor and recorder, recorder coordination with the root shortcut, and orphan build-storage controls remain to be implemented. The measured saved-menu restoration pause remains **735.324 ms**. The full-byte/final-authentication/no-follow/member/namespace/trust/state checks and no-await final native publication path are unchanged. The original 758-pin/271-entry compatibility ledger and its false completion/audit flags are preserved; it was not refreshed.
