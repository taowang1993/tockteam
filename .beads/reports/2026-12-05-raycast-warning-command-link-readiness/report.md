# Current Mac Command-Link Readiness

The closed-app and running-app file checks passed against the signed 1bcea8cf package. The previous candidate and the current one match across six Main, preload, launcher HTML and worker files, bundled Node and both URL declarations. The new test kit points to the current archive and reuses the earlier first-party fixture and process guards. [Package Comparison](evidence/continuity.json) · [Prepared Test Kit](proof.json)

All 11 focused checks passed. The runner refused the old input digest, and the running-app path refused a missing closed-app receipt. Both default handler records matched before and after file verification. All 45 observed processes retired and the verification scratch directory was removed. The prior test kit is preserved. [File Verification](evidence/file-readiness.json) · [Focused Checks](evidence/guard-tests.tap)

The first verification wrapper stopped on an outdated runtime-state hash before it started a child. I removed its empty scratch directory and moved the hash check ahead of scratch creation. [Initial Refusal](evidence/prelaunch-refusal.json)

The closed-app check still needs actual macOS link delivery, the fixture marker and verified cleanup. The running-app check requires that successful receipt, the same handler baseline and fresh approval. The file checks created no app copy and used no live launch or delivery approval.
