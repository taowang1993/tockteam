# Bundled Commands in the Current Disposable Mac App

Signed Mac product **173e6f94** ran Google Translate, Kaomoji Search, and Can I Use from one disposable **Applications** copy. The same private profile served two launches. Both app processes exited normally, and their windows stayed nonfocusable on the primary display. Launcher exposed neither `window.require` nor `window.process` in the command views. [App Receipt](evidence/app.json) · [Launch Scope](evidence/scope.json)

| Command | Installed Result | Capture |
| --- | --- | --- |
| **Translate** | Saved the **Auto-Detect → French** language set, kept it on warm reopen, and found it after restart. The input stayed empty. | [Google Translate](evidence/packaged-bundled-google-translate.png) |
| **Search Kaomoji** | Found **Upside Down Lenny**. **Copy to Clipboard** reached the effect guard and left command state intact. Disabling the extension persisted across restart and Launcher offered setup. | [Kaomoji Search](evidence/packaged-bundled-kaomoji.png) |
| **Can I Use** | Saved `chrome 100`, searched for `textcontent`, and rendered all 14 browser rows for **Node.textContent**. **Open in Browser** reached the effect guard, and **Back** restored the query. The browser preference was read back during the first launch, and direct entry worked after restart. | [Can I Use](evidence/packaged-bundled-can-i-use.png) |

The older proof runner refused the current archive at admission. Its three bundled extension archives, preload, and compiled clipboard and browser guard callbacks matched the previous reviewed build byte for byte. Runner **90492975** admitted the current exact archive digest alongside the previous one. The focused suite passed all 97 checks and TypeScript passed with incremental compilation disabled. [Compiled Guard Comparison](evidence/effect-guards.json) · [Runner](/Users/taowang/projects/tockteam/scripts/raycast-bundled-installed-proof-scene.mjs)

The app recorded all eight expected children with their exact workspace and launch identities. The supervisor sampled six of those children independently. The outer wrapper originally returned exit 1 because it also required independent samples for the two short-lived Can I Use children. A separate read-only check reconciled the original receipts and confirmed the absence of all 213 recorded process identities. [Supervisor](evidence/supervisor.json) · [Postflight](evidence/verification.json)

The installer removed the disposable copy and backups after verifying all 1,384 profile entries. All 15,974 protected files matched, and both run roots were retired. All three original 3024 × 1898 Default Dark captures were inspected. The run covers controlled preferences and guarded clipboard and browser requests. Live effects and the current run of the separately approved 12-command matrix remain open. [Archive Manifest](evidence/archive-manifest.json) · [Retirement](evidence/retirement.json)
