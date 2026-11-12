# Installed Collection Choices Attempt 01

This installed Collection Choices attempt failed its verifier after the List, List-detail, and controlled Dropdown captures. The verifier expected one visible Controlled Region listbox after selecting North America; the recorded visible count was zero while the popup was closed. A second tooling issue was identified in the hidden nested-image Grid inspector query, which this run did not reach. The controlled popup also has a product defect: its background uses a theme alias absent from the built-in theme, and the capture shows underlying content through it.

- Source revision: f1c6fab217c7c4a7b8af0e2ee730550179684953
- Signed product: 766bae58194fcb238baead419fed974e2ec7c9a1
- The outer supervisor exited 1 and recorded the failed verifier. The app normal-exit value is missing from the receipt.
- Cleanup passed; all 143 observed actors retired.
- The run preserved 17036 protected files and a 1379-entry profile inventory.
- Captures are included in order: `packaged-collection-choices-list.png`, `packaged-collection-choices-list-detail.png`, and `packaged-collection-choices-controlled.png`, each with geometry, pixel dimensions, and SHA-256 pins.
- The initial focus sample recorded zero focused windows; no later-focus claim is made.
- The bounded supervisor `tmp/jiti` scope was inventoried as an empty disposable directory before retirement.

The default List began at Europe and recorded an Asia selection. Its accessory row was captured with and without Detail. The controlled List showed all three choices for an unmatched query and recorded its search callback before the verifier stopped the run. The Grid scene and later flow were not captured by this failed attempt.

Three confirmed findings, all P2:

1. **Product — Transparent Dropdown Popup:** `src/launcher-user-raycast-fields.ts` uses `bg-background`, which maps to a token absent from the built-in themes. Underlying text is visible through the controlled popup. Use the existing overlay background token; correction and fresh installed verification remain pending.
2. **Tooling — Closed Popup Count:** `scripts/raycast-collection-choices-proof-scene.mjs` requires a visible listbox after selecting North America closes it. This stops valid behavior. Keep the hidden-state wait and remove the visible-count assertion; correction pending.
3. **Tooling — Decorative Grid Image Query:** The same scene reads `aria-hidden` on the nested image while the renderer sets it on its wrapper. This would falsely reject Grid accessories; the run stopped before that step. Correct and exercise the shared inspector against the actual renderer; correction pending.

The renderer evidence is scoped to this signed installed attempt. It does not establish native macOS accessibility or VoiceOver behavior, and does not claim native, account, clipboard, Keychain, or global-input success. This attempt does not satisfy the requested installed proof.

Private raw evidence and root-retirement readback are retained at /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-collection-choices-attempt-01-archive.noindex-5841nW.
