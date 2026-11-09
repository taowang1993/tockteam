# Command Nicknames in the Installed Launcher

Signed macOS build **5ef65a4c** passed two inactive launches from one disposable **Applications** copy. **Save Nickname** trimmed and saved `Archivist Élan 李` for **Read the Archive**. The peer editor stayed empty. Fuzzysort found the original title through the nickname, and Enter opened the expected first-party command. **Back to Search** retired its child. [Nickname Editor](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/accepted-default-dark-1/packaged-nickname-editor.png)

Between launches, the proof changed the search engine in the closed private profile to Fuse.js. After restart, the same nickname still found **Read the Archive**, and its editor showed the saved value. **Clear Nickname** removed the stored value and its nickname match. Searching the original title still found the command. [Search After Restart](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/accepted-default-dark-1/packaged-nickname-after-restart.png)

A separate source check verified that disabling an extension preserved the nickname in management and removed its command from both search engines. Re-enabling restored the exact match. [Disable and Re-enable Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/nickname-lifecycle.tap)

The two Default Dark captures are **3024 × 1898** pixels from a **1512 × 949** CSS viewport at 2×. All **16,324** protected files matched and all **1,401** profile entries survived removal of the installed copy. Both app sessions and the supervisor exited normally. All **145** observed identities and both temporary roots retired. [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/accepted-default-dark-1/verification.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/accepted-default-dark-1/retirement.json)

Proof commit **a4263317** admitted one disposable installation for the existing signed fixture. The admission regression first reproduced the earlier refusal. All **123** focused checks and TypeScript passed. The earlier independent source reviews cover failed saves, stale owners and replies, disabling, and removal of only the selected installation’s records. VoiceOver and final hands-on acceptance remain open. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/focused.tap) · [Acceptance Audit](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-nicknames-installed.noindex-v3eMmP/nicknames-control-acceptance.json) · [Editor Source Review](/Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-command-nicknames-editor.md) · [Removal Source Review](/Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-command-nicknames-removal.md)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/launcher-command-aliases.test.ts \
  tests/launcher-command-alias-persistence.test.ts \
  tests/launcher-command-alias-search.test.ts \
  tests/launcher-command-alias-store.test.ts \
  tests/user-raycast-command-alias-contract.test.ts \
  tests/user-raycast-command-alias-ipc.test.ts \
  tests/user-raycast-command-alias-preload.test.ts \
  tests/user-raycast-command-alias-roundtrip.test.ts \
  tests/user-raycast-command-alias-selection.test.ts \
  tests/user-raycast-command-alias-view.test.ts \
  tests/launcher-user-raycast-command-alias-renderer.test.ts \
  tests/raycast-packaged-desktop-proof.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```
