# Window Close in the Installed Launcher

Signed macOS build **f1d14a12** passed both first-party commands in one inactive launch from a disposable **Applications** copy. **Check Window Close Guard** was refused and left the original Launcher visible. **Close Owned Launcher** cleared the query, returned to Search and hid that same window in one call. The child recorded its continuation **1 ms** after Main read the window as hidden. [Guard Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/packaged-owned-window-close-guard.png) · [Owned Close Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/packaged-owned-window-close.png) · [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/verification.json)

Runner **16fc323b** uses one fresh dedicated profile for this scene. That is the profile location the signed app already requires. The failing CLI check reproduced the earlier installed-mode refusal. The updated check admits one disposable installation and refuses requests without `--single-install`. All **133** focused checks and TypeScript passed. The two inspected captures are **3024 × 1898** pixels from a **1512 × 949** CSS viewport at 2× in Default Dark. [Failing Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/red.tap) · [Passing Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/green.tap) · [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/focused.tap)

The app and supervisor exited normally. The outer command initially returned 1 when the shutdown census abbreviated the Main command line. A read-only replay matched the original executable and arguments to the supervisor’s process identity. It also matched both command children, including one with an abbreviated shutdown label. All **138** observed identities were absent, all **16,342** protected files matched, and all **1,374** profile entries survived removal of the app copy. The installation, profile and supervisor roots were then removed. [App Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/app.json) · [Supervisor Receipt](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/supervisor.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/accepted/retirement.json)

The new receipt is attached to clause **58**. It covers the exact first-party immediate return and sibling refusal. The default and suspended cases retain their earlier source evidence. VoiceOver, hands-on acceptance and the wider release remain open. [Amended Clause Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-owned-window-close.noindex-85FyDk/current-clause-reconciliation-with-installed-window-close.json)

```sh
cd /Users/taowang/projects/tockteam
.stage/node-runtime/bin/node --test --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/raycast-packaged-desktop-proof.test.ts \
  tests/launcher-installed-first-use.test.ts \
  tests/user-raycast-window-api.test.ts \
  tests/user-raycast-window-child.test.ts \
  tests/user-raycast-window-channel.test.ts \
  tests/user-raycast-window-custody.test.ts \
  tests/user-raycast-window-main.test.ts \
  tests/user-raycast-window-owner.test.ts \
  tests/user-raycast-window-proof.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```
