# Paste Into the Captured TockTeam Window

Saved source: **bdc47a157abc779ac26aa1c07fb1bd5490d3a3ef**, on **9b1709923ad5db86bffb3721459162c174c62e8f**. Clipboard.paste, pasteText, Action.Paste and PasteAction now reuse the original own TockTeam workbench capture for rich Paste. This finite source slice is verified; **the full Paste feature, native acceptance and handoff remain incomplete**. Parent .8.35 remains in progress. No installed app update or push occurred.

A user-initiated view or no-view command captures its original own target once. Main prepares bounded text, number, HTML or file content through the existing clipboard bridge. The captured origin, action, window and browser-document lifetime are checked before clipboard publication and WebContents Paste. A same-address reload, renderer crash, destruction, URL change or replacement opening refuses the old target and never falls back to another app. Menu actions retain their fresh external-target policy. Shared document observers remain bounded.

[WebContents.paste](https://www.electronjs.org/docs/latest/api/web-contents#contentspaste) dispatches the page editing command before [BrowserWindow.show](https://www.electronjs.org/docs/latest/api/browser-window#winshow) returns focus. This ordering matters because the expected launcher blur clears the saved origin. The original document must still live after showing, and Main hides only the launcher after acceptance. The binding is a browser document and its current focused editable, **not an immutable TockTutor note or original selection**. There is no insertion acknowledgement or clipboard preservation/rollback guarantee.

Total confirmed findings in this slice: **1**, fixed; unresolved confirmed findings: **0**. Parent and independent review applied all three simplification, security/hardening and performance references.

1. **P2 — The Paste contract described rich Paste as clipboard-free.** In .agents/references/tocklauncher.md, unqualified text described the legacy path and could imply that the new structured route preserves clipboard data. **Fixed and reviewed:** the reference now labels the legacy paths separately and explains structured clipboard mutation, no rollback, document binding and unverified native acceptance. No source correctness finding remains at this finite scope.

The public first-party real-child Main RED failed because own Paste requested the external route; the same scenario passed after integration. The direct captured-target RED separately proved the rich method was absent. Final parent focused: **100/100**; broader first-party regressions: **244/244**; compiler: **exit 0**. Independent reviewer: **179/179**, exit 0. Zero skips, failures or cancellations in these final selections; counts overlap and are not additive. Final focused, regression and independent test hashes match the source checkpoint. The historical RED and initial one-case GREEN manifests retain their earlier hashes before the test matrices were extended. The first typecheck caught only an in-progress fake optional-method assignment, corrected before final verification.

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-workbench-focused-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-workbench-paste-main.test.ts tests/user-raycast-workbench-paste-target.test.ts tests/user-raycast-workbench-paste-policy.test.ts tests/trusted-raycast-paste-target.test.ts tests/user-raycast-paste-api.test.ts tests/user-raycast-paste-runtime.test.ts tests/user-raycast-paste-policy.test.ts tests/user-raycast-paste-main.test.ts tests/user-raycast-clipboard-prepared.test.ts tests/trusted-raycast-paste-compat.test.ts tests/trusted-raycast-effect-callback.test.ts
```

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-workbench-regression-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-application-lookup-manager.test.ts tests/user-raycast-selected-text-main.test.ts tests/user-raycast-selected-text-cleanup.test.ts tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/user-raycast-root-command-owner.test.ts tests/user-raycast-installation-main.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-native-action-lifetime.test.ts tests/user-raycast-clipboard-write-api.test.ts tests/user-raycast-clipboard-write-runtime.test.ts tests/user-raycast-action-aliases.test.ts tests/user-raycast-build.test.ts
```

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-workbench-types-final-20261019 node_modules/typescript/bin/tsc --noEmit --pretty false
```

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-workbench-independent-20261019 --test --test-concurrency=4 --test-timeout=90000 tests/user-raycast-workbench-paste-main.test.ts tests/user-raycast-workbench-paste-target.test.ts tests/user-raycast-workbench-paste-policy.test.ts tests/user-raycast-paste-api.test.ts tests/user-raycast-paste-policy.test.ts tests/user-raycast-paste-main.test.ts tests/user-raycast-paste-runtime.test.ts tests/trusted-raycast-paste-target.test.ts tests/trusted-raycast-origin.test.ts tests/user-raycast-clipboard-prepared.test.ts tests/user-raycast-clipboard-native.test.ts tests/user-raycast-command-owner-main.test.ts tests/user-raycast-command-owner-renderer.test.ts tests/user-raycast-command-owner-runtime.test.ts tests/launcher-window-controller.test.ts
```

Three write:false bundle checks retain the same inputs and external dependencies: Main 219 inputs, +1542 bytes; Paste 4 inputs, +463; legacy native adapter 1 input, +528. No native source or package dependency changed. The proof records exact log/manifest hashes, test arguments and cleanup receipts. 26 recorded root/wrapper identities and 225 reported command groups are ESRCH. This is not a complete independent descendant birth journal. No actual clipboard, Paste, focus, permission, browser/Electron, account, Keychain, product build/stage or installed action was executed.

Ledger: **437 matching pins** — 430 unchanged, three updated and four newly pinned. All 37 requirement IDs remain unique; completion and audit flags remain false. Actual native/clipboard/focus/fidelity, a guarded screenshot of the action, Electron/signed/installed and human acceptance remain open. The five-second signal remains a late-commit guard; hard preparation/query/decoder/shutdown limits and all other unfinished handoff requirements remain work. Restart Electron after a later verified build/install; the installed app has not loaded this source.

Proof: .beads/reports/2026-10-19-raycast-workbench-paste.json. Prior external-app checkpoint: .beads/reports/2026-10-19-raycast-paste.md.
