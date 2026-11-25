# Installed Command Matrix Package Check

The full 15-command installed run remains recorded on `c0dd8e5f`. The newer signed release `0a3fbf12` matched 4,271 of 4,280 archive entries and 293,004 of 293,015 physical app entries. The nine archive changes cover date and choice popup placement, the three bundled worker wrappers and their build manifests, and the notice inventory. The shared command SDK, Main and native binaries match. The main executable differs in its embedded signature, and the changed property-list value is the archive integrity hash. [Signed file comparison](evidence/signed-delta.json) · [Executable and property-list comparison](evidence/binary-metadata.json)

One confirmed finding.

1. **P2 — Fixed.** The installed command test runner rejected the current signed archive because its accepted fingerprints stopped at the navigation release. It now checks the exact `0a3fbf12` receipt, archive, bundle, Main and three worker digests in the four existing matrix scenes. The current on-disk package passed all input checks. [Package admission result](evidence/file-only-admission.json)

The three focused cases reproduced the rejection before the fix. All 133 harness tests and the TypeScript check passed afterward. The TypeScript run used the existing plugin dependencies in the private test copy. The full current-build installed run and the live acceptance checks remain open. [Prior rejection](evidence/prior-rejection.tap.gz) · [Harness results](evidence/harness.tap)
