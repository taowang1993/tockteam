# Signed macOS Package Notices and Provenance

The signed arm64 package at `6c2a1de1` contains all 51 notice and provenance files from the release audit. The two root notices match the current tracked files. Of the 49 unpacked files, 46 contain byte-identical license text from the build dependencies and one is the supplemental notice for `@nodable/entities` 2.1.1. The other two are the generated license inventory and the artwork provenance. [Signed Candidate](../2026-11-27-raycast-current-release-candidate/proof.json)

The current inventory matches the accepted build byte for byte. Substituting the older build-root path reproduces the exact previous inventory digest. The package's resource seal matches the archive and all 49 unpacked files. The packaged artwork provenance matches the tracked inventory of 458 entries, and all 277 distinct Lucide modules it references match their recorded hashes. [Audit Results](evidence/current-signed-notices-audit.json)

The file audit completes the current-package notice and provenance readback for ledger index 130. The final Mac, provider, keyboard, VoiceOver, and human acceptance checks remain open. [Release Ledger](../launcher-current-clause-reconciliation/current-clause-reconciliation.json)
