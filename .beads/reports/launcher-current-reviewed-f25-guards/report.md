# Reviewed f25 Guards

Confirmed product findings: **0**. Confirmed scene-tooling findings: **3**, all fixed. All three review references were applied.

All seven guarded command scenarios completed. The original app and supervisor exited 0. Outer run 67591 exited 1 because its metadata assertion required seven OS samples; corrected readback 55538 exited 0 without replaying the app.

The seven original Main ChildProcess spawn/close traces are retained. OS readers sampled four app children and five supervisor children; Chrome new-window and Spotify were too fast for either reader. No OS birth identity is claimed for those two commands. All 161 sampled actor identities are absent, both owned roots were removed, 1,619 profile entries were preserved before retirement, and all 16,635 protected files matched. The controlled Brew action used only the owned fixture executable. There were no captures.

Signed product: `f25c66a94cc73bd803dc31f2edf862e6cdeb0241`; harness source: `add30a15fa6973fcf3d9ccc140a3e88aed784ca4`. The signed source package is preserved. Current evidence covers these bounded installed scenarios. It does not establish account access, Keychain access, successful real clipboard/browser/native effects, system-wide installation or whole-goal acceptance.

1. **P2 — Fixed:** `launch.mjs:355`: The final metadata assertion equated OS sample count with command count and rejected a valid short-lived command trace. The corrected readback keeps seven original handles separate from four/five OS samples; the original exit 1 is preserved.
2. **P2 — Fixed:** `current-readback.mjs`: Historical guard-facts mixed a fixture projection with an action annotation. The corrected reader verifies the five historical items, the exact final inert action, one real action/close and the same fixture calls. An earlier failed readback is retained.
3. **P2 — Fixed:** `current-readback.mjs`: Draft block concatenation duplicated a binding and failed syntax preflight. The final reader restores the block and passed before the successful readback.
