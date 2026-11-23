# Raycast Extension Shortcuts and Service Imports

On signed TockLauncher `c0dd8e5f`, a real extension read all 17 names in `Keyboard.Shortcut.Common`, checked the macOS and Windows key records, verified their nested values were frozen, and round-tripped them through JSON. The renderer exposed a macOS keyboard shortcut on each action button. Clicking **Record Copy** updated the extension and displayed **Last callback: Copy**. [Initial view](images/common-shortcuts-projected.png) · [Callback result](images/common-shortcuts-callback.png)

Bundled commands retain the six mutable shortcuts used by their earlier API. An isolated import of the published module changed and restored each record and its modifier array. A separate module instance kept its original values. All three bundled command workers contain the same shortcut initializer as the tested module. [Bundled shortcut results](evidence/bundled.json)

A second extension imported `AI`, `BrowserExtension` and `WindowManagement`. Its view showed seven method-specific errors identifying the service as unavailable in TockTeam, plus the two expected sets of constants. [Service results](images/services-unsupported-visible-top.png)

Both real extension commands ran on macOS through the SDK worker from the signed application. Private launcher inputs connected the worker to the packaged renderer in headless Chromium. Windows values were read as reference data. The tests used a 1512 × 949 dark viewport at 2× resolution. Physical keystrokes, VoiceOver speech and a normal installed launch on this revision remain open.

The first shortcut run timed out before the worker became ready. The same command became ready in 500 ms in isolation and passed in the next renderer run. The first service run returned all seven correct errors and its recorder rejected their prefix. The corrected recorder passed. Three earlier attempts to inspect the bundled API stopped in the verifier. Each original outcome is retained, and all observed process groups and temporary roots were cleared. [Run records](evidence/verification-sessions.json)
