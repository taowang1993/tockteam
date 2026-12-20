# Mac Selected Text and Paste After Replacing the Accessibility Entry

December 20, 2026 · `aa24c36b` · `tockteam-qwzg.8.33` and `tockteam-qwzg.8.35`

**Both live checks passed on the signed Mac build.** The first document kept its original text and selection. One Paste action inserted exactly one copy of the sample in the empty second document. No repeat is needed for this build.

## What Changed

The app bundle and signing requirement matched the [previous run](../2026-12-20-raycast-automatic-access/report.md), which recorded 14 refusals. This time the installer paused before launch while the operator handled Accessibility. The app that launched was the same file revealed in Finder. The driver left macOS permissions unchanged.

Both permission checks passed before the dialog appeared at 11:55:09 and again after the operator clicked **Run Check** at 11:58:37 (UTC+08:00). The test started only after the second confirmation.

## Live Results

- **Read Selected Text** returned `Owned External Selected Text 李`. Four consecutive observations confirmed focus and selection. The launcher showed **External Selected Text Matched**. The first document confirmed its entire contents and selection range were unchanged, then exited.
- **Paste External Text** ran once in a separate, initially empty [test document](../../../scripts/raycast-owned-external-receiver.mjs). The launcher reported **External Paste Succeeded** and hid. The receiving document confirmed that the entire field equaled `TockLauncher External Paste Check Complete 李`. This was the only paste attempt. It replaced the clipboard with sample text, as disclosed by the dialog. The previous clipboard was neither read by the driver nor restored.

The [run record](proof.json) includes both permission observations, the action results, screenshot hashes and cleanup verification. All six launcher captures were reviewed in dark mode without a skin at 750 × 475 and 1512 × 949 CSS pixels, both at 2×. The two ready states matched at each size. The launcher hid before a final Paste screenshot could be taken. The receiving document supplied direct confirmation. No page errors, console errors or failed requests were recorded.

## Scope and Cleanup

This verifies normal native insertion after the [focus deadline fix](../2026-12-20-raycast-paste-timing/report.md). The automated regression tests cover late focus. Zero new product defects were confirmed. The live result covers this Apple silicon Mac and these test documents. The broader feature issues remain open.

The local ad hoc build was unpublished and unnotarized. Signature verification covered the app, the selection helper and the Apple silicon slice of the Paste bridge. The Intel slice of that bridge lacks a separate signature. All 204 focused tests passed and type checking succeeded. All test processes exited, and cleanup removed the installation, the profile, both receivers and the disposable build.
