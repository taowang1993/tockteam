# Keyboard Focus After Canceling a Date Action

On commit `3aa09d77`, canceling the date picker returns keyboard focus to **Pick Action Date** in the filtered Actions panel. Pressing Return immediately reopens it.

Before the fix, the first Tab after Cancel reached the document body. The Chromium test timed out waiting for **Search Actions**. All eight observed processes exited. [Original trace](evidence/original-filtered-cancel-observation.json), [original test output](evidence/original-filtered-cancel-result.json.gz), [process cleanup](evidence/original-filtered-cancel-watcher.json)

After the fix, Cancel kept the previous date and restored focus to the button. The first-party extension received November 23, 2026 as an all-day date and 10 a.m. Shanghai time on that date as `2026-11-23T02:00:00.000Z`. All nine observed processes exited. [Corrected trace](evidence/corrected-date-return-observation.json), [test output](evidence/corrected-date-return-result.json.gz), [process cleanup](evidence/corrected-date-return-watcher.json)

The focused regression failed before the fix and passed afterward. All 79 related tests passed, and TypeScript completed without errors. [Failing regression](evidence/tests/browser-focus-red.tap), [passing regression](evidence/tests/browser-focus-green.tap), [related tests](evidence/tests/focused-suite.tap), [TypeScript result](evidence/tests/typescript-run.json)

In a separate test on source `1a0d9710`, the current Open action, the legacy Open action and a Detail link each delivered the expected URL to an in-memory handler. Both extension callbacks ran. Real delivery to the default browser and a physical keyboard session with VoiceOver remain open. [URL observations](evidence/page-routes-observation.json), [test output](evidence/page-routes-result.json.gz), [process cleanup](evidence/page-routes-watcher.json)

## Signed macOS Build

The default source suite passed 7,571 cases, skipped 49 and reported zero failures. Two builds reproduced all 208 distribution files. Only the launcher renderer and its source map changed. All 292,383 staged entries matched. The archive check compared both changed files with the build. The locally signed arm64 app passed deep signature verification, all 66 asset checks and the notices check. [Source suite](evidence/full-source.json), [build](evidence/reproducible-build.json), [signed package](evidence/signed-package.json), [archive readback](evidence/archive-readback.json)
