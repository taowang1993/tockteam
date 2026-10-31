# Launcher Controls macOS CPU Build

The launcher controls and Build Storage source at 39545c7a5fa0a2851e38d406a67412a398f9b65d passed one complete CPU build with staged Node 24.20.0. The preflight exactly matched the last nickname build's 223 compiled entries and all 292,383 staged-runtime entries before any output mutation. The run kept 3,097 source/test/tool inputs, the full staged runtime and Node unchanged. The final output has 225 entries / 207 files: two new worker modules, 21 changed files and no removals. Exact hashes and output deltas are in controls-build-summary.json.

The added files are dist/user-raycast/build-recovery-worker.mjs and dist/user-raycast/build-storage-worker.mjs. The native menu addon was also rebuilt and grew by 36,464 bytes; it was not loaded or runtime-validated. No app window or extension command ran. No stage refresh, package, installation or user-data action occurred.

All three supervised before/build/after phases exited 0, preserved HOME, removed their private temporary directories, and passed final cleanup plus terminal inspection. They observed 1/14/1 process identities (16 total), with no remaining owned actors, unknown group actors, marker matches or failures. No new SecurityAgent was detected. These are completed run receipts; retired process numbers must not be queried or signaled again.

The source checkpoint before this build passed 1,079/1,079 checks across 157 exact safe CPU selectors and 45 independent checks across 9 selectors, plus TypeScript and source review. Those finite source checks are recorded in 2026-10-31-raycast-build-storage-controls.md. Before this build, three confirmed P2 tooling issues were fixed with 28/28 final Parent checks and independent 9/9 VM plus 19/19 private directory checks; the complete failed and passing receipts are preserved in 2026-10-31-raycast-controls-build-tooling. This build does not replace full app, screenshot or installed acceptance.

All three bundled extensions passed public static artifact admission without module execution. Their original archive, projection, resolution and React/reconciler identities stayed unchanged; child and metadata hashes changed. The saved text diffs show the shared setting manifest growing from 104 to 107 keys and new shortcut/tint table initializers. Changed child digests have static evidence only; this run does not renew execution approval.

Total confirmed verification/output findings: **3: two P2 fixed, one P3 open and non-blocking**. The earlier three pre-execution P2 tooling findings are fixed and recorded separately.

1. **P2 — Initial archive verification only attested the baseline through the phase receipt.** Path: verify-controls-build-archive.mjs. The final verifier independently reconstructs the checksum-pinned nickname after snapshot and compares its exact dist/stage/Node inventory to this run’s before snapshot. Fixed and verified.
2. **P2 — Initial static correlation covered only the child hash.** Path: verify-controls-build-archive.mjs. The final verifier requires all five unique fixed file pins per extension and matches their bytes/hashes to both inventories. Fixed and verified; the earlier successful checker log is preserved separately.
3. **P3 — Unused UI initialization appears in child bundles.** Paths: the three emitted trusted child.mjs files. Shared shortcut and tint modules add otherwise-unreferenced Maps/Sets/arrays, with byte deltas of +2,441 / +2,441 / +1,906. Runtime cost is unmeasured because no child ran. The issue remains open as tockteam-qwzg.10.5.12.3; no 735.324 ms restoration-pause improvement is claimed.

The inventories.json.gz pack is 321,649 bytes (SHA-256 992fb4005098f7355bd28a728d959eb9ccac11b67788f5a2360cd081335c2a7f). It preserves exact before/after bytes with checksum-pinned shared stage data from the prior committed archive. The saved read-only verifier also reconstructs the nickname baseline independently, compares its exact dist/stage/Node inventory to this run's before snapshot, verifies all artifact pins and source/output/terminal/static correlations, and checks the separate report.md pin. It reads saved evidence and does not inspect current .stage, launch code or query processes. Both original snapshot byte lengths and hashes are in proof.json.

Run the saved artifact check from the repository with staged Node:

```sh
.stage/node-runtime/bin/node .beads/reports/2026-10-31-raycast-controls-mac-build/verify-controls-build-archive.mjs /Users/taowang/projects/tockteam
```

Dependencies were not sealed, so this is one verified source build rather than reproducibility proof. The required guarded Desktop tool is unavailable in this chat. Actual app/native behavior, screenshots, package/installed checks, provider/account and release/human acceptance remain unverified. The user's installed app has not been replaced; Electron must restart to load these compiled checkout controls.

Parent and independent saved-evidence checks passed with the final verifier. Their unchanged raw logs and the earlier checker log are retained in this directory.

This completes only the CPU build slice tockteam-qwzg.10.5.12.1. Parent storage/Mac acceptance and the full 37 groups / 131 clauses / 3 exclusions plus approved controls remain incomplete, including the 735.324 ms saved-menu restoration pause. Existing ledgers and native/manual receipts are unchanged; current evidence reconciliation continues separately under tockteam-qwzg.7.30.
