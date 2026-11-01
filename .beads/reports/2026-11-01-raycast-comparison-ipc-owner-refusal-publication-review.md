# Saved Menu Comparison IPC Owner Refusal Publication Review

## Review Result

**Current publication findings: 0. Product findings: 0.** The owner-refusal bundle is consistent with its report and saved operation evidence. All three review perspectives were applied: code simplification, security and hardening, and performance optimization.

I reviewed publisher `work/publish-saved-menu-comparison-ipc-owner-refusal-evidence.mjs` (SHA-256 `109dac22dbae8957316739de5c925290bbe2e8ce230ec9de8b9e5ac848694650`), the published report, manifest, operations, checksum file, and separate outer checks JSON. The actual publisher return is chunk `63db3d`, exit 0; the external checksum return is `d30286`, exit 0 with all 36 rows OK. The source audit is chunk `ae521b`, exit 0. These are saved results; I did not rerun any tool or producer.

## Bundle Contents and Claim Consistency

The report directory contains 35 manifest artifacts plus `evidence.json` and `SHA256SUMS`, 37 files total. The artifacts comprise 31 proof leaves from the single frozen owner-refusal root, the independent result review, and three top-level files: the report, operations record, and audit program. The checksum file covers the 35 artifacts and the manifest, 36 rows total; it does not claim to checksum itself. The outer checks record separately retains the actual publisher and checksum returns and pins all 37 published files.

`evidence.json` is 8,078 bytes with SHA-256 `397e5b7aa121d9211ab69d413bdb7749b9becaa3e042af815e24d0e309112b41`. `SHA256SUMS` is 5,321 bytes with SHA-256 `685b52576f861bf857b95c467b8182ab6178acd1b9fc925b0410d05c68603922`.

The report correctly records one passing owner-refusal test, one writer attempt, the original `AssertionError` preserved through rejected drain, zero checkpoint ACKs, actual child close with code 7 and no signal, retired control callbacks, removed listeners, and receipt-based cleanup of the known 72-byte fixture plus empty private TMP. The audit output agrees: 31 proof leaves rechecked, four original tool-return byte joins, 24 source files matched, no fixture setup failures, one child closed without forced signals, and both expected directory absences. The owner-refusal report does not describe this as a new RED/GREEN cycle or product fix.

The publication remains explicit that the refusal characterization does not establish actual harness or parity behavior, controller restoration, native addon behavior, host resources or clock sampling, performance, a full-size fixture, independent assessment controls, or full-goal acceptance. The metadata marks `fullGoalComplete: false` and preserves the unchanged product-source and ledger pins.

## Publisher Review

The publisher pins the repository head, runtime, ledger, external fixture helper, and current source set. It checks the frozen root identity and exact leaf names, matches every copied leaf to the saved audit and manifest, checks execution receipts and the frozen test/module hashes, and rechecks the 24 current source files before output. It precomputes the bounded unique artifact set and manifest before creating the destination. Output uses a new private directory and exclusive mode-0600 files, followed by fsync, close, and byte/identity readback; source files, roots, ledger, and repository state are checked again after writing. Producer and audit programs are copied as data, not evaluated.

The manifest records content digests while the frozen proof record retains original file identities. Standard SHA-256 verification confirms archived bytes. The outer checks record and local hashes do not by themselves authenticate operation origin, establish live filesystem custody, or grant cleanup authority; the report and checks record both state these limits. I found no mismatch in the artifact list, exact copy set, or reported counts.

## Historical Finding — Fixed

1. **[P2, private IPC fixture] A remembered readiness fault could previously be followed by release.** The controlled injected-port regression reproduced release after a recorded fault (`152b08`, exit 1); the pre-release guard made the same check pass (`0a28a4`, exit 0). The corrected fixture is included in the frozen source set. This is fixed private test infrastructure, not a product finding.

## Scope Boundary

This review accepts only the finite metadata publication. The comparison harness, parity and controller lifecycle, resource and clock sampling, native integration, performance measurements, full-size fixture, `.3.7`, and the broader full goal remain open. No additional launch, replay, or completion claim follows from this bundle.
