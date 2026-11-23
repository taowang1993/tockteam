# Bundled Extension Action Ordering

Two offline runs of Kaomoji Search failed during a burst of Copy actions. On a third run, the host sent the 13th Copy from view revision 26. The child had advanced to revision 27 and refused the request before calling the mock clipboard. The previous Copy had already reported success at revision 26. [Failure trace](evidence/diagnostic.tap.gz)

Commit `0a3fbf12` publishes pending React view changes before reporting that a bundled action has finished. The host then has the new handles when it enables the next action. Duplicate, replayed, wrong-owner and stale requests continue to be refused. [Source change and test identities](evidence/source-diff.json)

The new ordering assertion failed on the previous child. It passed twice on the corrected child. Each run verified 17 consecutive Copy callbacks, the exact order of the newest 16 entries, a denied copy, a timeout and a denied paste. All clipboard effects used a mock. [Before](evidence/red.tap.gz) · [After](evidence/green.tap.gz) · [Repeat](evidence/green-repeat.tap.gz)

The isolated Google Translate preview passed with Kaomoji. Another 45 tests passed for Translate collections, Can I Use, the renderer and state storage. TypeScript checked 1,637 project files with zero diagnostics. All six observed process groups exited and their private temporary directories were removed. These runs cover source-built children. The signed app available at the time was `a8a7f128`. [Verification details](proof.json)
