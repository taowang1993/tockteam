# Reviewed f25 Color Menu

Confirmed product findings: **0**. Confirmed scene-tooling findings: **3**, all fixed. All three review references were applied.

The original app and supervisor exited 0 and passed their recorded checks. Original outer handle 69772 was lost after interruption, so its exit remains unknown. Recovered readback 62990 exited 0 without rerunning the app.

The menu opened with saved favorite #3B82F6, its native picker disabled. The single action closed the menu and its copy request was refused. One original Main child trace and a full app OS witness are retained; the independent supervisor sampled zero children. All 113 sampled actor identities are absent, both owned roots were removed, 1,414 profile entries were preserved before retirement, and all 16,635 protected files matched. There were no captures.

Signed product: `f25c66a94cc73bd803dc31f2edf862e6cdeb0241`; harness source: `add30a15fa6973fcf3d9ccc140a3e88aed784ca4`. The signed source package is preserved. Current evidence covers these bounded installed scenarios. It does not establish account access, Keychain access, successful real clipboard/browser/native effects, system-wide installation or whole-goal acceptance.

1. **P2 — Fixed:** `original-driver.mjs`: Preflight expected a retirement boolean absent from the historical schema. The launch preparation was corrected before this app run.
2. **P2 — Fixed:** `recovery-reader.mjs`: The original verifier expected one independent supervisor child sample; the actual sample count was zero. The recovery accepts the exact original Main handle plus app birth/parent/group/argv witness and preserves the missing supervisor observation.
3. **P2 — Fixed:** `accepted-archive-retire-color.mjs`: Draft archive checks confused child samples with the whole supervisor census and used mismatched profile fields. The final helper verifies the actual census, exact child joins and profile values before archive or retirement.
