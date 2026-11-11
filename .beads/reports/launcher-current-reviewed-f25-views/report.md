# Reviewed f25 Catalog Views

Confirmed product findings: **0**. Six tooling findings were fixed; all three review references were applied. Run 33392 completed successfully with four controlled catalog views and 12 result rows. Four captured images were inspected. Signed product revision: f25c66a94cc73bd803dc31f2edf862e6cdeb0241. Harness source revision: add30a15fa6973fcf3d9ccc140a3e88aed784ca4.

The run retired 154 recorded actor identities and preserved all 16,635 protected files and 1,621 profile entries. Focus checks were 0/0, and no SecurityAgent appeared. The signed source package remains unchanged; the disposable installed copy was removed. The four captures are included with their original hashes.

The Visual Studio Code recent-projects view showed “Failed to fetch latest data” and “Application lookup is no longer current.” This is the expected guarded native-lookup denial; it is not a real application lookup or launch. No account action, global input effect, or successful native effect is claimed. This evidence does not complete the whole goal.

Four archive-only helper attempts failed before creating files or removing roots: 63031 used a capture-path field not present in the app capture rows; 10363 required a private mode on a shared cache parent; 67820 rejected private-profile dependency symlinks; 78897 rejected a legitimate protected-source hardlink. The corrected archive and retirement completed afterward. These were tooling failures, separate from the successful run 33392.

1. **P2 — Fixed:** Capture path lookup in archive-retire-original-63031.mjs blocked export; the corrected helper uses the verified capture pin.
2. **P2 — Fixed:** Cache-parent mode in archive-retire-10363.mjs blocked export; parent identity is checked without requiring private mode.
3. **P2 — Fixed:** Link inventory in archive-retire-67820.mjs rejected normal profile dependencies; links are sealed without traversal.
4. **P2 — Fixed:** Protected-source reading in archive-retire-78897.mjs rejected a valid hardlink; the producer’s read-only fingerprint helper is reused.
5. **P2 — Fixed Before Execution:** publish-views.mjs treated the view array as a count; it now checks its length.
6. **P2 — Fixed Before Execution:** publish-views.mjs reused verification.json for two records, which would block publication; the original receipt is copied as proof-verification.json.
