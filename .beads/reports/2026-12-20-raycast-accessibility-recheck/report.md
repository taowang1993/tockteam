# Mac Selected Text and Paste After an Accessibility Grant

December 20, 2026 · `tockteam-qwzg.8.33` and `tockteam-qwzg.8.35` · `c23b1d9c`

**Blocked at Read Selected Text.** The operator chose **Run Check** on the extended display at 10:55:21. The test made one read attempt and stopped with “Error: macOS Accessibility permission is required for selected text”. The sample and its selection remained intact. There were zero paste attempts. The driver left the clipboard and system permissions unchanged.

## Evidence

Times below use UTC+08:00. The [run record](proof.json) includes the app identity, both signature requirements, the operator’s grant, the permission checks and the screenshot hashes.

- At 09:07, macOS reported two failed matches against the existing Accessibility code requirement during the [first refusal](../2026-12-20-raycast-mac-paste/report.md).
- At 09:47, Settings recorded **Allowed** for TockTeam Desktop with signature hash `37e587a9…`. That temporary installation expired before launch.
- At 10:50, the new installation matched the earlier copy’s full bundle digest, app identifier and signature requirement. The two copies had different installation paths.
- At 10:55, four consecutive samples confirmed focus, visibility, field contents and selection. Both Accessibility checks attributed to TockTeam Desktop returned `authValue=0`. macOS reported the same two signature values as at 09:07, comparing the existing requirement `8ad4301f…` with `37e587a9…`. The [native reader](../../../src/user-raycast-applications.m#L218) checks trust before accessing the focused field.

## Remaining Verification

Zero new product defects were confirmed. The logs establish the mismatch during the check. Why the earlier requirement persisted remains unresolved. Both live acceptance items remain open, including insertion after the [Paste timing change](../2026-12-20-raycast-paste-timing/report.md).

For a future attended check, keep one verified installation in place from the operator’s permission decision through the read and paste. Check effective Accessibility access from the same app and helper without reading any selection or changing the clipboard before offering **Run Check**.

## Verification and Cleanup

The private ad hoc build passed signature verification and type checking. All 208 compiled outputs matched. The 170 focused tests across 22 files, nine driver tests and seven pause tests passed. The driver preserved the home directory and used a mock keychain.

Both ready captures and the refusal capture were byte-identical to those from the first refusal. The launcher recorded no page errors, console errors or failed requests. All test processes exited. The four temporary directories and disposable build were removed, and no installed test copies remained.
