# Mac Menu Interaction Results

The user completed the six requested steps. EpTMHX records two Primary Action callbacks, one Option Alternate callback, one Nested Action callback, private-file selection, file-dialog cancellation, and eight menu-open/menu-close pairs. The native controller close path completed and the private fixture stayed unchanged.

The strict run is **not a clean pass**. Before the successful steps, another choice returned the test’s own receipt.html path. The exact-file guard rejected it before admitting that path as the fixture. That assertion remains in the original state; the guarded finish recorded the existing nonempty-error assertion as well. No clean observed-success signal was written, no state was cleared or rewritten, and no canonical screenshot was produced. The capture child was stopped only after native Main closed; the supervisor then verified all five observed actors stopped and all 4784 protected files unchanged. SecurityAgent did not appear.

Confirmed code findings: **0**. The rejected fixture choice is a test-input refusal, not a confirmed native-menu defect. The physical interactions are useful evidence, while strict capture and the other acceptance limits remain open.

## Earlier Attempts

VWDa7r recorded the primary click/shortcut, alternate, nested action and private-file selection, but no cancellation before its timer expired. q4vM8U expired with no interactions. Each stopped all five observed actors, with no protected-file changes or SecurityAgent prompt. Original receipts remain unchanged.

## Manual Check Timing

Proof-only commit ae77a04053b45cc41b8e44d323daafa8ef876f13 gives the separately approved manual scene a 30-minute work window and 29-minute capture window, with capture finishing 15 seconds before the fixture deadline. Other automated scenes retain 10/9 minutes. Approval, preserved HOME/mock Keychain, owned CDP, source hashes, renderer isolation and full cleanup checks remain in place. The selected new timing test first failed with undefined rather than 1800000, then the four-file focused suite passed 34 checks. Direct TypeScript checking passed. Independent review found zero confirmed findings. The actual launched scope verifies the longer limits. No product behavior or installed app changed.

## Remaining Evidence

A clean full-run capture, native popup pixels, accessibility/contrast/special-key acceptance, full Manager/native integration, independent-provider prerequisites, system-installed and human/full-goal acceptance remain unverified. The native issue and overall goal remain open. The user’s six actions do not need to be described as missing.

[Machine-Readable Proof](./2026-10-29-raycast-native-interactions.json), SHA-256 7f61978e2c0a2ba93ea543f7d5b5c8662c50536570c9f932ff3d66b668100759.

Verification commands:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-native-interaction-proof.test.ts tests/user-raycast-main-display-proof.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-mac-menu.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
