# Saved Menu Comparison IPC Publication Review

## Review Result

**Current publication findings: 0. Product findings: 0.** The finite report bundle is internally consistent. All three review perspectives were applied: code simplification, security and hardening, and performance optimization.

I reviewed `work/publish-saved-menu-comparison-ipc-evidence.mjs` (SHA-256 `14b62081c6ea5c4c1d69411344848c8c571cd72b611c8b2d04489c4582277cbc`), the published report and manifest, its operation and checksum records, and the separate outer checks record. The actual publisher return is chunk `c28f42`, exit 0; the external checksum return is chunk `ae40a5`, exit 0 with 106 `OK` rows. These are saved operation results; I did not rerun the publisher, audit, or checksum command.

## Published Inventory and Claim Check

The report directory has 105 manifest artifacts plus `evidence.json` and `SHA256SUMS`, 107 files total. The 105 artifacts comprise 92 proof leaves from four roots, ten supplemental records, and three top-level items: the report, operation record, and audit program. The checksum file contains 106 entries: the 105 artifacts and the manifest. It does not claim to checksum itself.

The published evidence manifest is 23,080 bytes, SHA-256 `8412eb37492a9d61b1edd205691145495b724b40993dec73c694a276d5f1eae8`. `SHA256SUMS` is 15,577 bytes, SHA-256 `f81c9d40eb5f0ef9991252aaf623dd2e76213fcf8da46e0c47cbfbed83762126`. The sibling checks JSON separately retains the actual publisher and checksum tool returns and pins all 107 published files.

The report and saved audit agree on four executions: two controlled fixture runs and two actual IPC runs; two passes, two failures, no fixture setup failures; 92 proof leaves; 16 original tool-return byte joins; two actual children closed without forced signals; 21 parent acknowledgement callbacks retired; and two checkpoint fixtures plus two private TMP directories absent, totaling 12,253 removed checkpoint bytes. The initial actual IPC baseline is correctly described as the generic child producing two requests where the unchanged test expected nineteen. The adapted-child execution is the single actual IPC pass. The controlled release-guard RED/GREEN is separately labeled as injected-port fixture evidence.

The report limits the success claim to the synthetic nine-row transcript over first-party Node IPC, with the real writer and collector. It states that parity and observation fields are synthetic, all seven assessment controls are false, and the collector result is unevaluated. It keeps the owner-changed child mode, actual comparison harness and controller lifecycle, host resource and clock reads, native addon, full-size fixture, independent assessment controls, performance measurement, and full goal open. It does not claim that the archive authenticates operation origin, proves current filesystem custody, or authorizes cleanup.

## Publisher Review

The publisher pins the repository head, runtime, ledger, and external helper. It validates each frozen proof root’s identity and exact leaf-name set, then verifies copied source hashes, byte counts, copy identities, and execution fields. It also rechecks the 24 current source files listed in the final green proof before writing. It precomputes the unique bounded artifact set and manifest before creating the destination. Writes use a new private destination, exclusive mode-0600 files, fsync and close, followed by byte and identity readback. It rechecks source files, proof roots, ledger, and repository status after copying. Archived producer and audit programs are copied as data; the publisher does not import or run them.

The manifest intentionally records content digests while full source identities remain in frozen proof records. Standard `shasum -a 256 -c SHA256SUMS` verifies saved bytes only. The separate checks record preserves actual tool returns, but neither those bytes nor the archive by themselves establish origin authentication, live custody, or cleanup authority. The report states these limits accurately. I found no mismatch in the published paths, artifact count, or copy-set description.

## Historical Finding — Fixed

1. **[P2, private IPC fixture] A remembered readiness fault could previously be followed by release.** The controlled injected-port test reproduced release after a recorded fault (`152b08`, exit 1); the pre-release guard made the same test pass (`0a28a4`, exit 0). The fixed fixture was used for the later actual IPC runs. This is a fixed private test-infrastructure finding, not a product finding.

## Scope Boundary

This review accepts the finite metadata publication only. It does not approve further execution or close `.3.7` or the broader goal. The report retains `fullGoalComplete: false`, the unchanged product-source and ledger pins, and the open harness, parity, controller, native, resource, clock, and performance gates. Historical producer scripts and archived programs should not be rerun to refresh this publication.
