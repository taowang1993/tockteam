# Saved-Menu Comparison Foundations Publication Review

## Result

**Current confirmed findings: 0. Product findings: 0.** I reviewed the completed archive and the still-unexecuted sidecar publisher. The archive itself has a successful creation receipt, a successful checksum receipt covering all 116 checksum entries, and an independent saved-origin check. The sidecar publisher has not run; this review does not claim its two new outputs were written.

All three review references were applied: code simplification, security and hardening, and performance optimization.

## Historical Findings

Three confirmed findings were fixed before the affected final artifact was produced. They are historical and are not current publication defects.

1. **[P2, fixed] Inventory byte count was overwritten in the first archive-tool draft.** In `work/archive-saved-menu-comparison-foundations-draft-01.mjs`, spreading source totals replaced the inventory's own byte count. The final archive records `inventory.bytes: 102121` and keeps `sourceTotals.bytes: 557799` separate. The final archive and checks file carry those distinct values.
2. **[P2, fixed] The first public-API test candidate did not assert discovery reads for all three catalog instances.** The affected candidate was `work/saved-menu-comparison-sampling-public-api-draft-02.test.mjs`. It was corrected before the first integration execution; the final test `work/saved-menu-comparison-sampling-public-api-03.noindex/saved-menu-comparison-sampling-public-api.test.mjs` asserts ten probes per instance, including the empty legacy probe, while only nine yielded IDs enter final sampling.
3. **[P2, fixed] The public-API test initially expected only yielded IDs and omitted the empty legacy discovery probe.** The same candidate file, `work/saved-menu-comparison-sampling-public-api-draft-02.test.mjs`, had that incorrect expected read list. Preserved diagnostic run `2ad515`, exit 1, exposed the test expectation error. The corrected `public-api-03.noindex` test records and checks all ten reads and their snapshot-presence shape. The failed runs were harness failures, not product behavior regressions.

## Archived Evidence

The archive at `/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-saved-menu-batch-contracts/comparison-foundations` contains **115 artifacts, 117 files, and 691,516 artifact bytes**. Its `checks.json` is 52,590 bytes and `SHA256SUMS` is 17,660 bytes. I confirmed the archive contains 117 filesystem entries and independently hashed the two summary files. The checks hash matches its `SHA256SUMS` row; both hashes agree with the archive creation receipt and publisher pins.

The original archive receipt is `48ae02`, exit 0, SHA-256 `23d3b6febadead63f792e37836b427d2f13af448ad538cb0296d32d4e90d07a7`. It reports 115 artifacts, 117 files, 691,516 artifact bytes, the expected checks and sums hashes, and `fullGoalComplete: false`. The checksum receipt is `0fdffc`, exit 0, SHA-256 `a9a55f8d3be55fc80d82f9e621c13b75b04d8198ee7d0bbad2f31863ec0f769b`; its output contains all 116 `SHA256SUMS` rows marked `OK`. Independent inventory/origin receipt `9ed642`, exit 0, SHA-256 `aa549ef4beabb7e417094f9439890cfed9cae482a87f75810ef99e85d0614319`, matches 32 actual API returns, 14 roots, and all 111 pinned files to archive entries. External preflight receipt `c41a56`, exit 0, SHA-256 `320a2ccfbe0e0ef30bbdff268447c7784833cab71e1dae01a3ae5681e068e400`, is also preserved.

The archived checks retain 71 historical test assertions (53 passing, 18 failing); those include preserved RED and harness-failure history and are not presented as one passing run. Final selectors are recorded separately as 8 observer checks, 14 sampler checks, 11 native-port fake-port checks, and one tiny public-API selector. The latter covers six restore attempts: three successful and three intentional injected failures, with 27 simulated controllers closed. The archive correctly states that the native add-on was not loaded, the native port is not integrated into the public API, no host resources or benchmark clock were read, no large fixture or performance measurement was done, and launch, requirement-audit, and full-goal flags remain false.

## Sidecar Publisher Review

The unexecuted publisher is `/Users/taowang/Documents/Codex/2026-10-31/read/work/publish-saved-menu-comparison-foundations.mjs`, SHA-256 `9f5f63e37d18e5973971eb57f565e27ddceb00dff206a68dd8af6e5be0f68fa6`. It reuses `/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs`, SHA-256 `ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b`.

The publisher pins the expected HEAD, staged index, archive tree, file list, checksums, artifact byte total, archived receipt hashes and counts, source-origin join, Node runtime, and compatibility-ledger hash before adding only two fixed sibling sidecars. Its path checks reject traversal, symlinks, non-regular leaves, and changed file identities; reads are size-bounded and use no-follow descriptors. It rechecks the pinned archive root and all expected archive file hashes after writing. Sidecar targets must be absent, are created exclusively with mode `0600`, fsynced, closed with errors retained, and read back for byte/hash equality. It does not delete partial outputs on failure, so a failed second write may leave the first sidecar; it will not overwrite that artifact on a retry. This is visible and fail-closed rather than a false success.

The publisher uses environment-provided hashes for its own bytes and the final review, then verifies those hashes against the files. The caller must supply those values from a trusted invocation. The script is synchronous and the stated run has a single repository writer; it does not perform a final repository-wide status check after writing the two sidecars. It does revalidate the archive directory and each expected archive file. These are operating assumptions and limits, not findings about the completed archive.

## Pins and Scope Limits

- Source HEAD: `796b1701c85e285441c5e6375393c3fc1b4b861b`.
- Product-source commit: `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`.
- Compatibility ledger: SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`; 277 verification entries and 1,057 source pins remain unchanged.
- Final archiver: `739cf408b04b95ff7fd5a72ce4b9fa182c5fe6eb03d93674ead60c890514d98e`; publication writer: `9f5f63e37d18e5973971eb57f565e27ddceb00dff206a68dd8af6e5be0f68fa6`.
- Checks: SHA-256 `10a3fc4baaf64351a981247a90f066b4bcccaedaf37352c9be35a39425ef14da`; sums: SHA-256 `d76996a40c590bff20baf753c2d5017dc8c9f4747bedc8e20caea9eac31a9241`.

No tests, product modules, native add-ons, resource APIs, benchmarks, GUI, application, child-process, or PID operations were run for this review. This is a finite evidence-publication check only. The actual native integration, real resource/clock sampling, large fixture, performance comparison, and full compatibility goal remain unverified and open.
