# Form Tag Backspace

Backspace now removes a focused selected tag through the existing field-change queue and returns focus to its query. Backspace on other Form field controls stays inside the form. [The proof](2026-10-29-raycast-tag-backspace/proof.json) records source checkpoint `7ea4b536`, logs, exact commands, captures, and terminal process receipts.

Total confirmed findings: **2**, both fixed.

1. **P2 — Backspace on a selected tag or picker button left the Form.** `src/launcher-user-raycast-fields.ts` now handles unmodified tag Backspace through the existing removal callback; `src/user-raycast-renderer.ts` preserves field editing for other Form controls. Two public DOM checks failed before the fix. Modifier, composition, prevented-event, pending-action, and retired-control checks pass afterward.
2. **P2 — Chromium interrupted focused-tag removal during synchronous blur.** The first browser run exposed a `NotFoundError` while the token reconciliation was removing the focused element. `src/launcher-user-raycast-fields.ts` now restores query focus before detaching an outgoing tag. The same app-scoped browser flow passes after the correction. The failed run stopped all nine observed actors, changed no protected files, and published nothing.

The final eight-file focused command passes **132/132**, and `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit` exits zero. Exact commands and RED/GREEN logs are retained in the proof. The earlier `pnpm run typecheck` also exited zero but triggered pnpm workspace preparation; it is recorded separately, and no tracked files outside this change appeared in Git status. Remaining checks use the compiler directly.

The final owned Electron run uses the real offline first-party child, Manager, and renderer, verifies tag deletion and query-focus recovery plus picker-button Backspace, and records built-in dark/no skin at 1512 × 949 CSS pixels, 2× scale, and 3024 × 1898 PNGs. Both published images were visually inspected. All **10 observed actors stopped**, **4,741 protected files remained unchanged**, and no browser errors, unexpected requests, native-effect calls, or new SecurityAgent occurred. Read-only review of the initial source change found zero introduced findings; parent reviewed the subsequent focus correction and final evidence.

![Tag Removed and Query Focus Restored](2026-10-29-raycast-tag-backspace/form-tag-backspace-dark.png)

Rebuild and restart Electron to use this fix. The installed app is unchanged. This is app-scoped emulated browser-keyboard evidence; physical keys, native accessibility, full Desktop/installed/human acceptance, and the full compatibility goal remain open. No push occurred.
