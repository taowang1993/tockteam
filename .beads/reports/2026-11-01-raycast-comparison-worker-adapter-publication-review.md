# Saved-Menu Comparison Worker Publication Review

## Scope And Result

Applied the code-simplification, security-and-hardening, and performance-optimization review references. Current confirmed publication findings: **0**; current product findings: **0**. The published bundle and its checks are consistent for this finite pure worker-adapter checkpoint.

Reviewed source pins:

- Publisher: `work/publish-saved-menu-comparison-worker-evidence.mjs`, SHA-256 `eda9ed651fec3ca961d674590395942c4db770bac1378dde2ee471f968faf92a`.
- Portable verifier: `work/verify-saved-menu-comparison-worker-evidence.mjs`, SHA-256 `0cb5c3b68014206f4748992ac552e498e843681079718e5a729515ce65ef72cb`.
- Published report: `.beads/reports/2026-11-01-raycast-comparison-worker-adapter/report.md`.
- Sibling publication checks: `.beads/reports/2026-11-01-raycast-comparison-worker-adapter-checks.json`, SHA-256 `104fb6b2fce6f4180516bc6b70d11bb14f65f2208b4729156418808b7272519a`.

## Archive And Source Checks

The publisher fixes the report destination, source head, product commit, ledger digest, runtime, and six proof roots. It checks exact directory membership, frozen source copies, saved receipts, and current repository state before writing. Reads are bounded and no-follow, with descriptor/path identity checks. The publisher writes only into the absent report destination, uses exclusive files and private directories, and verifies the saved bytes and inputs afterward.

The published directory contains 105 files: 103 manifest artifacts, `evidence.json`, and `SHA256SUMS`. The 103 artifacts include 98 proof files in six inert copied proof directories, the report, two review documents, the operations record, and the portable verifier. The evidence manifest binds source head `5734107bb9915377b949d2e9eb6c3ddba84cc8eb`, product commit `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, and ledger SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`; it records `fullGoalComplete: false`.

The portable verifier has a fixed 105-member allowlist, checks exact membership and checksums, uses bounded non-following reads with identity checks, and validates the copied sources and receipt classifications without importing or evaluating archived code. It requires the expected six proof roots, 18 raw tool returns, and 114-test aggregate. Its output leaves producer-code evaluation, origin authentication, current-source custody, cleanup authority, performance measurement, and full-goal completion false. It is a saved-data consistency check, not proof of trusted execution origin.

## Saved Execution Evidence

The saved publisher result (`21fc2f`) exited 0 and reports 105 files, 98 proof files, and 103 artifacts. It records `evidence.json` at 48,270 bytes with SHA-256 `b9a749f7abd697eb797217ec8abd52ff39c561732f17086fa0e2e5142ebb41b6`, and `SHA256SUMS` at 15,871 bytes with SHA-256 `5ec5e44882002702255333f53728aebd4ac5cf29bb13371398074aca5d288f6a`. The saved external checksum check (`589de8`) exited 0 and checked the 104 listed members. The saved portable-verifier result (`01f142`) exited 0 and reports 105 files, 98 proof files, 18 original tool returns, six executions, and 114 tests (106 passes, 8 failures). It classifies three behavior REDs and zero fixture-setup failures.

The operations record preserves a separate source audit (`facb6c`, exit 0) that rechecked all 98 proof files and joined all 18 original tool returns. It reports three genuine behavior REDs, zero fixture-setup failures, and no filesystem fixture, IPC worker, host-resource sample, performance measurement, or full-goal completion. The independent source audit program is stored as data; the portable verifier does not execute it. These saved receipts were reviewed but not rerun here.

## Limits

The report accurately records the bound-generator port refusal as one fixed private-tooling P2 and the current review as having zero findings. Earlier REDs also preserve the parity omission and incomplete validation history; all are represented in the saved test runs, and the current worker is the reviewed fixed source. The 29/29 suite is synthetic and uses an in-memory writer/client/server. It does not establish filesystem collection, a live IPC worker, native-addon behavior, host resources, benchmark timing, or end-to-end performance.

The worker/dispatcher/collector composition and the broader `.3.7` goal remain open. The saved-menu pause and full compatibility goal remain incomplete. No archived code or tests were run during this publication review.
