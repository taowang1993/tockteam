# Signed Selected Text Accessibility Refusal

Signed e52fc640 returned a real macOS Accessibility denial in a temporary background job. The same helper returned a stale-target refusal in the initiating process context. The helper checks whether its current process is trusted before it checks the target. [Apple Developer Documentation](https://developer.apple.com/documentation/applicationservices/1460720-axisprocesstrusted)

The test used a deliberately stale identity for a test process. Both possible paths stopped before reading an accessibility object. A second background run sent the native denial through the production selected-text reader, which reported `macOS Accessibility permission is required for selected text`. An aborted request produced zero additional native calls. All 26 loaded source modules matched e52fc640.

All owned processes exited. The two temporary background jobs and the extracted source files were removed. The signed helper’s bytes matched before and after the tests. [Evidence](proof.json)

This verifies the selected-text permission branch in clause 81. Live selected text, Finder Automation, Paste and installed app acceptance remain open.
