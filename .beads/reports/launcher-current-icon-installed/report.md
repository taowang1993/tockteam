# Extension Icon in the Installed Launcher

Signed macOS build **5ef65a4c** passed two inactive launches from one disposable **Applications** copy. While the extension was disabled, **Save Icon** kept the red star. The unsaved blue draft survived opening and closing **Extension Preferences**. After **Enable**, the inheriting command showed the red star and the command with its own icon stayed green. [Saved Icon](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/packaged-icon-editor-saved-red.png) · [Enabled Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/packaged-icon-editor-enabled-results.png)

After restart the saved red star was selected. **Use Original** restored the packaged default icon and returned focus to **Symbol**. The command-owned green icon kept the same image. The symbol list showed four columns with no list markers on both launches. [After Reset](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/packaged-icon-editor-original-results.png)

All six pixel samples matched within two color levels in the four original Default Dark captures at **3024 × 1898**. The installed native addon filled eight drawing slots, refused both ninth requests and recovered after the jobs settled. Both ABI 6 constructors closed. The fixture commands stayed idle. Both sessions quit cleanly, all **16,325** protected files matched, **1,388** private profile entries survived copy removal, and all **174** observed identities and both temporary roots retired. [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/verification.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/retirement.json)

The Launcher page and request error lists were empty. Each Main log recorded one handled TockTutor dispatcher sender-unavailable diagnostic. The cause remains unclassified. [App Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/accepted-default-dark-1/app.json)

Proof commit **8e5445c3** admitted one signed disposable installation for the existing editor fixture. The admission regression reproduced the refusal, then all **177** focused checks and TypeScript passed. All four native-only modes still refused the installed route. The launch and source reviews covered simplification, security and performance, with **zero** confirmed findings. Native cancellation, direct pending-environment teardown, VoiceOver and hands-on acceptance remain open. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/focused.tap) · [Acceptance Audit](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-installed.noindex-W2avl3/icon-editor-acceptance.json) · [Editor Source Review](/Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-extension-icon-editor.md)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/raycast-packaged-desktop-proof.test.ts \
  tests/raycast-icon-editor-proof-interactions.test.ts \
  tests/launcher-user-raycast-extension-appearance.test.ts \
  tests/user-raycast-extension-appearance-contract.test.ts \
  tests/user-raycast-extension-appearance-preload.test.ts \
  tests/user-raycast-extension-appearance-selection.test.ts \
  tests/user-raycast-extension-appearance-active-view.test.ts \
  tests/user-raycast-extension-appearance-editor-roundtrip.test.ts \
  tests/user-raycast-extension-appearance-roundtrip.test.ts \
  tests/launcher-extension-appearance-settings.test.ts \
  tests/launcher-extension-appearance-store.test.ts \
  tests/launcher-extension-appearance-retirement.test.ts \
  tests/launcher-extension-icons-core.test.ts \
  tests/launcher-extension-icons.test.ts \
  tests/launcher-extension-icon-assets.test.ts \
  tests/user-raycast-launcher-artwork.test.ts \
  tests/user-raycast-extension-icons-main.test.ts \
  tests/launcher-mac-artwork-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```
