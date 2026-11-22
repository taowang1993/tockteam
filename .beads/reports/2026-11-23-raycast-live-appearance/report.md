# Live Appearance and Image Recovery

An Action button or Detail metadata field can show its icon again when the theme changes after an image-load error. The fix in `49ddfb4d` keeps the command open and preserves keyboard focus. [Before the fix](evidence/screenshots/parent-after-switch.png), [after the fix](evidence/screenshots/fixed-after-switch.png)

## Appearance During an Extension Command

The signed renderer from `3aa09d77` showed a red Action icon, changed it to blue, then restored red as the same first-party extension command stayed open. **Search Actions** kept focus. When the Action ran during a fourth, dark projection, the extension still read its original light value from `environment.appearance`. An independent pixel readback matched all three captures, including the byte-identical return to light. The offscreen browser delivered the theme changes to the renderer callback. Native macOS appearance delivery and spoken VoiceOver remain open. [Light](evidence/screenshots/signed-light-start.png), [dark](evidence/screenshots/signed-dark-flip.png), [command and callback](evidence/signed-appearance-run.json), [sampled pixels](evidence/signed-appearance-independent-pixels.json)

## Recovery After a Load Error

Chromium decoded the 1 × 1 test PNG. The comparison then revoked a temporary image URL before the icons could read it. The parent revision displayed question marks and a metadata warning after the theme changed. At `49ddfb4d`, the same Action and Detail showed their healthy SVGs, the warning cleared, and **Keep Command Open** retained focus. This comparison ran the production renderer with an in-page bridge. [Browser observations](evidence/headless-renderer-recovery-observation.json), [process cleanup](evidence/headless-renderer-recovery-watch.json)

## Source and Signed macOS Build

Both focused regression tests failed before the fix and passed afterward. All 95 related tests and TypeScript passed. The full eligible suite ran 7,622 tests across 1,084 files, with 7,573 passes, 49 skips and zero failures. The test process exited successfully. Its supervisor retained an owned temporary directory, which a separate verified cleanup removed. [Original regression failures](evidence/tests/image-recovery-red.tap), [related tests](evidence/tests/related-image-suite.tap), [TypeScript](evidence/tests/typescript-noemit-run.json), [full suite and cleanup](evidence/full-source.json)

Two builds reproduced all 208 distribution files. The changed files were the launcher renderer and its source map. All 292,383 staged entries matched. Both files in the signed arm64 app matched their build hashes. The macOS 0.1.14 package passed deep signature verification, all 66 asset checks and the notices check. [Build comparison](evidence/reproducible-build.json), [signed package](evidence/signed-mac-package.json), [archive comparison](evidence/archive-readback.json)

The package worker exited successfully and all 12 tracked processes stopped. A separate cleanup removed the empty temporary cache. The first independent readback stopped when a tracker snapshot changed its working directory. The rerun verified the package signature and full bundle fingerprint. [Independent review](evidence/package-review.json), [temporary-file cleanup](evidence/package-cleanup.json)
