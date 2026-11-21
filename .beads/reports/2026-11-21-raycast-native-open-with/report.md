# Native Open With Verification

On November 21, 2026, TockLauncher opened the fixed test document through both the current `Action.OpenWith` and legacy `OpenWithAction` chooser actions. Both ran in one extension session. Each macOS lookup resolved the test viewer in Applications, and the viewer received the same 73-byte document twice. Both test apps reported normal exits.

The outer process monitor timed out during cleanup of the disposable Desktop copy. The original wrapper recorded a failed run. The pre-cleanup checkpoint records both successful deliveries and exits. The controller recorded the viewer-removal phase after its app-tree retirement and unregister checks. The separate recovery verified the remaining copy against its original seal and removed both the copy and the empty wrapper temporary folder. A scoped macOS query returned zero matches for the test viewer. The signed source bundle and all 17,593 protected files matched their recorded checksums after recovery.

The test used proof controller `0634db3c` and the signed Desktop product package from `dd16a820`. This verifies the two named chooser actions. The default app and broader release checks are separate.

The renderer captures use an emulated 1512 × 949 viewport at 2×, with the built-in dark appearance.

- [Application Chooser](owned-open-with-chooser-dark.png)
- [Completed Command](owned-open-with-completed-dark.png)
- [Evidence and Checksums](proof.json)
