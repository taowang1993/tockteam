# Keyboard Selection in Installed Extension Actions

Launcher build **e05ddd5c** shows a distinct fill for the keyboard-selected action. The panel uses the same DSH background token and system-color fallback as the collection selection. A single selection update applies the fill to the current option and clears it from the previous one. The regression checks the computed background on three rows before and after Arrow Down. It failed against signed **f1d14a12**, where every row measured RGB **27, 27, 27**. The first browser fixture omitted the command's searchable projection and stopped before the assertion. The corrected fixture reached the assertion and reproduced the defect. [Renderer Change](/Users/taowang/projects/tockteam/src/user-raycast-action-panel.ts:60) · [Failing Browser Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/baseline-browser-verification-02.json)

The fixed renderer passed in isolated Chromium in Default Dark, Default Light and Jade Light. Arrow Down moved both the fill and the active descendant while **Search Actions** kept focus. Escape restored **Search Extension** focus. All three **3024 × 1898** captures matched the **1512 × 949** CSS viewport at 2× scale. The run recorded zero page errors or outside requests. The browser and private profile were removed. [Browser Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/candidate-browser-verification-02.json) · [Default Dark](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/default-dark.png) · [Default Light](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/default-light.png) · [Jade Light](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/jade-light.png)

The private arm64 build passed ad-hoc signing and deep, strict verification. Only Launcher JavaScript and its source map changed across **3,895** archive files. The stylesheet matched byte for byte. The map showed one changed source among **194** entries. Installed preflight matched all **179** pinned inputs. [Archive Comparison](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/package-static.json) · [Signed Package](/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-4wYGnP/result.json)

One inactive launch from a disposable **Applications** copy passed the full **22-action** List scene in Default Dark. Arrow Down moved the highlight from **Routine Action 01** to **Routine Action 02**. In the signed capture, the selected fill measured RGB **56, 56, 56**, and both neighbors measured RGB **27, 27, 27**. Search, **No Results**, focus restoration, exact once-per-row callbacks and detached-action rejection passed. The only extension child retired on **Back to Search**. The app and supervisor exited normally. All **123** recorded identities stopped, **16,347** protected files matched and **1,370** private profile entries survived app removal. Both run roots were removed. [Installed Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/accepted/packaged-extension-actions-groups.png) · [Pixel Check](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/selection-fill-pixels.json) · [Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/accepted/verification.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/accepted/retirement.json)

The ledger attaches the newer evidence to clauses **47–49**. The changed production file's three cited anchors matched, with one moved down a line. **.8.9.31** stays in progress for closed-panel primary Enter, wider action scopes, full image and destructive presentation, VoiceOver and hands-on acceptance. [Amended Clause Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/current-clause-reconciliation-with-installed-action-highlight.json) · [Source Anchors](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/source-anchor-impact.json)

## Verification Commands

All **169** focused tests and TypeScript passed. The isolated browser command used `baseline` and the original source hash to reproduce the defect, then `candidate` and the fixed source hash to verify the change. [Focused Results](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7/focused.tap)

```sh
cd /Users/taowang/projects/tockteam
stage=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-action-selection-fill.noindex-gp03M7
LANG=C LC_ALL=C .stage/node-runtime/bin/node "$stage/browser-fill-02.mjs" baseline \
  5e774e1db8409936056ba628354642f8ee916d1242abae0f6b0e861f546281d3
LANG=C LC_ALL=C .stage/node-runtime/bin/node "$stage/browser-fill-02.mjs" candidate \
  27a269621eba19c2dc9f641d79d06156dbf9afe343aa0fbe2d7e5b41c2a7ae01
JITI_FS_CACHE=false NODE_DISABLE_COMPILE_CACHE=1 .stage/node-runtime/bin/node --test \
  --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/raycast-packaged-desktop-proof.test.ts tests/launcher-installed-first-use.test.ts \
  tests/user-raycast-action-panel-renderer.test.ts tests/user-raycast-action-panel-boundaries.test.ts \
  tests/user-raycast-action-panel-runtime.test.ts tests/user-raycast-action-panel-build.test.ts \
  tests/user-raycast-action-shortcuts.test.ts tests/user-raycast-action-images.test.ts \
  tests/user-raycast-collection-renderer.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
