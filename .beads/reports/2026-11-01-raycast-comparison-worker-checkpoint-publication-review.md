# Saved-Menu Comparison Checkpoint Publication Review

## Scope And Result

Reviewed the published checkpoint directory, the final publisher, and the portable data verifier against the simplification, security, and performance review references. Current confirmed publication findings: **0**. This review covers the finite pure-checkpoint evidence bundle only.

Reviewed source pins:

- Publisher: `work/publish-saved-menu-comparison-checkpoint-evidence.mjs`, SHA-256 `007cbcab666f4eabf8be431abd01452a345f05a5e183b66c6f4ad6505f6daa1c`.
- Portable verifier: `work/verify-saved-menu-comparison-checkpoint-evidence.mjs`, SHA-256 `e44e38eb904489b4fb8869696ec75bdcf82a626eb5834f12fc5fd54f2dbf2371`.
- Report: `.beads/reports/2026-11-01-raycast-comparison-worker-checkpoints/report.md`; published manifest pins its bytes.

## Publication Checks

The publisher fixes the repository head, product-source commit, ledger digest, runtime, five proof roots, and input file set. Before creating the destination it checks the source receipts and identities, exact root membership, and clean repository state. Its input reader uses bounded non-following reads and compares descriptor and path identities. Output is limited to the new report directory, created privately; files are written exclusively, synchronized, closed, and checked against the expected content and identity. It rechecks inputs and repository state after writing.

The archive contains 69 files: 67 manifest artifacts, including 62 proof files across the five inert copied proof roots, plus `evidence.json` and `SHA256SUMS`. The manifest has 67 artifact entries. The external checksum result covers 68 entries because the checksum file does not checksum itself. The manifest binds the source head, product commit, and ledger and records `fullGoalComplete: false`.

The portable verifier uses a fixed member allowlist, checks archive membership and checksums, and performs bounded `O_NOFOLLOW` reads with identity checks. It verifies the frozen source copies and execution receipts, including their classifications and aggregate test counts, without importing or evaluating archived programs. Its outputs explicitly leave producer evaluation, trusted-origin authentication, current-source custody, cleanup authority, performance measurement, and full-goal completion false. This is a byte-consistency check, not independent proof that the recorded tool returns came from a trusted execution; the separate origin evidence remains necessary.

## Saved Execution Evidence

The saved actual publisher result (`76ad1e`) reports exit 0, 69 files, 67 artifacts, and 62 proof files. It records `evidence.json` at 31,603 bytes with SHA-256 `5082da6e8e33d483eb271f7cbb647155927a1d65b081cf866befab95283ddcba`, and `SHA256SUMS` at 10,440 bytes with SHA-256 `2518515331c7125153394c1f701d865ef89c82525b2d73b32588396b094cb879`. The saved external checksum run (`7da84e`) exited 0 and checked all 68 listed entries. The saved portable-verifier run (`133ac4`) exited 0 and reports 69 files, 62 proof files, 15 original tool returns, five executions, and 33 tests total (18 passes, 15 failures). It classifies two behavior REDs and one fixture-setup failure, with no producer-code evaluation or performance/full-goal claim. These are reviews of saved receipts; this review did not rerun the publisher, checksum command, or verifier.

The initial publisher draft had a pre-execution syntax failure caused by replacement-string expansion. The failure occurred before destination creation; the corrected final publisher produced the saved successful result above. This was a publication-tool issue, not a producer/test failure, and it does not add a current finding.

## Scope Limits

The archive records pure checkpoint validation. It does not establish live source custody, actor retirement, filesystem-fixture cleanup authority, worker/dispatcher/collector integration, actual native-addon behavior, benchmark performance, or completion of the saved-menu pause or the broader compatibility goal. Those limits are stated in the report and manifest and are consistent with the saved verifier output.
