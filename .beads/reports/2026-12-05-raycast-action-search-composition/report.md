# Actions Search During Text Composition

A current extension update could replace marked text with the previous query. The fix preserves the draft and selection when the current search remains available. Removing a submenu cancels its composition and restores the parent query.

The original renderer failed the regression before the fix. An intermediate change kept the draft when the submenu was removed, and a second regression caught that case. All 53 focused Action Panel tests and project TypeScript passed after both fixes. The independent review confirmed zero findings. [Focused Checks](evidence/focused.tap.gz)

Chromium reproduced the overwrite with signed e52fc640 and verified the rebuilt renderer. The Japanese draft and caret survived an action update. Committing sent one action for the current revision. Removing the submenu restored the parent query and its current action. Both verified browser groups exited and their profiles were removed. The first attempt closed its browser and its profile was removed separately. It did not retain a process-group receipt. [Browser Evidence](evidence/action-ime-browser-proof.json) [Screenshot](evidence/action-ime-composition.png)

The renderer used a controlled preload fixture. The signed Mac package and live keyboard checks remain open.
