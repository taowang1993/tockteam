# Preferences Dialog Close Order

A trusted Chromium close event from the first dialog dismissed the replacement in the signed 53b6e224 renderer. The replacement had already reported successful presentation. It lost focus and its own token was dismissed. The focused regression also failed against the earlier source.

The fix checks whether the dialog is still open when the close event arrives. The rebuilt renderer kept the replacement open, acknowledged both presentations, retained focus and cleared the first draft. A genuine close dismissed only the active editor and brought focus back to search.

All 146 focused tests and TypeScript passed. The first focus assertion named the outer heading. The final test checks the focus the editor held and fails against the original source. Both browser runs removed their profiles and all eleven observed processes retired. Chromium used a simulated preload bridge. The repaired renderer still needs signed-app and live Electron verification.

The screenshot shows synthetic preferences in Default Dark at a 1512 × 949 CSS-pixel viewport and 2× scale. [Replacement Preferences](replacement-preferences.png) · [Verification Evidence](proof.json)

The focused suite used `node --test --test-concurrency=4 tests/user-raycast-preferences*.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-open-command-preferences-api.test.ts tests/launcher-preload-bridge.test.ts` and `node_modules/.bin/tsc --noEmit --project tsconfig.json` in the owned source copy.
