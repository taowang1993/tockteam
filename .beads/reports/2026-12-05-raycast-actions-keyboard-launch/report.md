# Actions Keyboard Check for the Current Mac Build

The guarded launcher and seven-file private profile are prepared for signed build 1bcea8cf. The Actions command and both fixture gates match the earlier rehearsed setup. The file-only check verified the signed app, the profile, and the stock launcher’s requirements for the extended display and denied native effects. The app stayed closed. The test created no installed app copy. [Configuration](evidence/config.json) · [Profile](evidence/profile.json)

Three checks passed. They verified the current profile and signed package, refused a changed configuration and a start without fresh approval, and confirmed that each approval receipt can admit only one launch challenge. [Test Results](evidence/file-checks.json)

The live check still needs a connected extended iPad display, an unlocked Mac and fresh permission. It observes the operator’s own keyboard input in the temporary launcher. The app’s existing guard restricts display placement and native effects. The run records the refresh, the return to the parent search, the two current callbacks and the original process cleanup after normal quit. Live placement and physical keys remain unverified. [Launcher](evidence/run-actions-keyboard-check.mjs) · [Earlier Rehearsal](../2026-12-05-raycast-actions-keyboard-readiness/report.md)
