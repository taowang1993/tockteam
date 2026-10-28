# Reviewed Extension Build Results

The owner approved **Build the Reviewed Copies** for the exact ten prepared sources on October 28. All ten locked SDK builds reached output admission. Five passed the original end-to-end builder at `cbc2c859`; after the inline-map fix at `9283b43d`, **nine saved SDK outputs passed canonical inert admission**, covering 12 selected commands. No finished extension command ran. This is build evidence, not boot/render/action/effect or whole-goal acceptance.

The [proof](2026-10-29-raycast-reviewed-builds.json) preserves exact per-file hashes, executable modes, complete source/build/admission checkpoints, SDK versions, original failures, process receipts and both disposable drivers. The input remains revision `1063bfaa34be81528c4e397c91b57c42ec370d79`, proof SHA-256 `df7548742f0f754369a500d0c57c2cf54571c375326c27bddb71b855c39a7464`. Tinycast remains the behavior reference and SDK 2.0.3 remains the compatibility baseline; locked sample SDK versions were not updated.

| Extension Folder | Locked SDK | Installable Files | Bytes | Selected Commands |
| --- | --- | --- | --- | --- |
| kill-process | 1.104.1 | 5 | 252,818 | index |
| color-picker | 1.104.6 | 14 | 3,468,165 | menu-bar, pick-color |
| google-chrome | 1.104.1 | 14 | 1,266,532 | new-window, search-tab |
| google-translate | 1.104.16 | 8 | 7,234,354 | translate, instant-translate-copy |
| spotify-player | 1.104.1 | 42 | 12,639,175 | nowPlayingMenuBar |
| visual-studio-code-recent-projects | 1.104.24 | 10 | 343,628 | index |
| linear | 1.104.19 | Not Admitted | Exceeds Limits | search-issues |
| slack | 1.104.19 | 13 | 10,988,096 | search |
| brew | 2.1.0 | 13 | 1,771,309 | services-menu |
| notion | 1.104.6 | 23 | 5,407,429 | search-page |

Total confirmed build findings: **2**, both fixed and verified.

1. **P2 — The SDK’s dot-prefixed CLI entry was rejected.** Impact: normal locked SDK builds stopped before compilation. Path: `src/user-raycast-source-build.ts`. Fixed in `cbc2c859` by accepting only `bin/run.js` and `./bin/run.js` while retaining the fixed private execution path. Traversal, absolute and other entries fail before SDK execution. The failing public fixture, final tests and actual locked builds establish the fix.
2. **P2 — Inline debugging maps consumed the installed bundle budget.** Impact: Google Translate, Spotify, Slack and Notion compiled but could not be admitted despite their executable payloads fitting. Path: `src/user-raycast-build-output.ts`. Fixed in `9283b43d` by excluding only the final exact SDK inline-map comment, retaining raw output unchanged and keeping the installed 128-file / 16 MiB caps. Raw command reads have a separate 64 MiB ceiling; each command retains its prior per-file bound. Final tests cover over-budget executable payloads, malformed/quoted/nonterminal lookalikes, CRLF/Unicode, raw-read bounds, state retention and process cleanup.

Linear remains **not admitted**: its 286 assets and 14 command bundles produce 301 files; executable prefixes alone total 43,049,428 bytes. That exceeds both current installed limits even without debug maps. No command or asset was silently dropped and no limit was raised. This measured compatibility constraint is tracked separately as `tockteam-qwzg.8.13.15`, not counted as another confirmed implementation defect.

Verification passed 38/38 with no skips/failures, plus TypeScript no-emit and whitespace checks. The exact command is saved in the proof. Parent applied all three review references; no introduced finding remains. The first inline-map run had a fixture-template error; only the corrected reviewed-size failure is the behavioral RED.

All 416 observed actors in the final ten-build batch stopped; 4,690 protected files were unchanged. The earlier two-attempt batch stopped intentionally to repair SDK admission and is preserved separately, including its four stopped actors and incomplete-batch status. All ten original source digests and the 1,927-file private npm snapshot remained unchanged. The old npm tree-hash serialization was not reconstructed: this run uses a fresh complete path/mode/bytes/hash snapshot, verifies every file against the original same-version npm tree, and proves before/after equality without asserting a match to the older serialized tree hash.

The second pass read the saved raw outputs through the production admission and file-writing functions; it did **not** rerun compilation at the new checkpoint. All raw outputs, original successful built folders, source copies and tools stayed unchanged. Newly admitted files are under `/Users/taowang/projects/tockteam/.cache/raycast-admitted-builds.noindex-Gv1DVy`; the sole executable helper is Color Picker’s compiled Swift helper, SHA-256 `d2fd8a66a9aca6a55d34b5b43cf434009eba6123412a108ff87eeeb28ab8646f`, which was not run.

Building was explicitly approved as trusted account-level local code. Disposable folders are not an OS sandbox. The answer does not authorize finished-command execution, provider/account use, native user effects or changes to the installed app. Exact output execution is the next separate review. Current build/stage/package outputs predate these two source fixes; the installed app was not changed. No UI change or new screenshot is claimed. Full source review, real-command and provider behavior, native popup/physical/accessibility, installed and human acceptance remain open. Beads: `tockteam-qwzg.7.27`, `.7.27.1`, `.7.27.2`.
