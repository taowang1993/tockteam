# Command Visibility and Favorite Order in the Installed Launcher

The signed macOS build **5ef65a4c** passed two inactive launches from one disposable **Applications** copy. **Move Favorite Up** put **Review the Roster** ahead of **Read the Bulletin** in **Pinned**. Hiding **Read the Bulletin** removed both its ordinary search entry and its **Use Search Text With** row. Disabling the extension and turning off **Show Extension in Launcher** hid the remaining unavailable action. Both saved choices stayed manageable in **Saved Text Actions**. [App Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/accepted-default-dark-1/app.json)

After restart, the extension stayed disabled and both command visibility switches stayed off. Chromium exposed all three visibility checkboxes as unchecked and enabled. Turning on **Show Extension in Launcher** restored both unavailable text actions while the extension stayed disabled. Enabling it restored the original entries and the changed **Pinned** order. The unrelated saved exclusion remained present, and both fixture commands stayed idle throughout. [Visibility After Restart](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/accepted-default-dark-1/packaged-command-visibility-after-restart.png) · [Pinned Order After Restart](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/accepted-default-dark-1/packaged-favorite-order-after-restart.png)

Both app sessions and the supervisor exited normally. The archived **3024 × 1898** captures use Default Dark at 2× in a **1512 × 949** CSS viewport. All **16,323** protected files matched, all **1,398** private profile entries survived copy removal, and all **142** observed process identities and both temporary roots retired. [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/accepted-default-dark-1/verification.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/accepted-default-dark-1/retirement.json)

The post-run verifier expected a separate restart field and a full command line in the app census. The original receipts use one field for both checkpoint labels, and the supervisor captured the complete second launch command. The offline recheck matched both labels, process identities and exact installed arguments against the preserved receipts. [Offline Verifier](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/verify-completed.mjs)

Proof commit **4134a3b9** added the single-install route for the exact existing fixture. The focused regression reproduced the earlier admission refusal, then all **111** focused cases and TypeScript passed. The earlier direct signed result and this installed result are recorded separately. VoiceOver and final hands-on acceptance remain open. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/focused.tap) · [Amended Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/current-clause-reconciliation-with-installed-visibility.json)

The finite **Control Command Visibility and Order** issue is closed. The closure includes the earlier signed Desktop input-privacy and removal checks and all five closed source slices. [Acceptance Audit](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-visibility-installed.noindex-sLUzs1/visibility-control-acceptance.json)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/raycast-packaged-desktop-proof.test.ts \
  tests/launcher-favorite-order.test.ts \
  tests/launcher-favorite-order-renderer.test.ts \
  tests/launcher-user-raycast-command-visibility-renderer.test.ts \
  tests/user-raycast-command-visibility-roundtrip.test.ts \
  tests/launcher-installed-command-visibility-settings.test.ts \
  tests/launcher-command-fallbacks.test.ts \
  tests/launcher-command-fallback-store.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```
