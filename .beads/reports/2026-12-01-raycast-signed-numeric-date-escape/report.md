# Signed Mac Build With the Date Escape Fix

The private macOS arm64 build of `dd113547` contains the two Escape fixes. Strict ad hoc signature verification and all 3,896 archive file checks passed. Both rebuilt launcher files match the deterministic compile. The launcher bytes match the ones Chromium used to verify the keyboard sequence. [Package Verification](proof.json)

The first attempt stopped before copying the app because its input list omitted an existing documentation update. I checked that update and repeated the package step. All five observed packaging processes retired and the temporary build directory was removed. The previous signed package and the new signed copy are retained.

The earlier Form date, timed Pick Date and user-accepted iPad VoiceOver observations carry forward. The remaining physical session must observe Calendar Escape from the numeric field, the native browser date popup, and focus after the separate Pick Date cancellation or callback. Normal release signing and the coordinated installed release check remain open.
