# Streamed Saved Menu Verification

Source commit `2bbeee22c4bea423dd8dc365bbdb3fe4f815d4e4`. Comparison base `3e3d36ed711e3d8d6d3e5776a037d87310e693bc`. The signed Electron 64-menu baseline measured 727.82 ms of final synchronous work. Checked reads and digest accounted for 523.44 ms of that interval. [Signed Electron Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-saved-menu-electron-roster-3e3d36ed/report.md)

Saved-menu discovery and final verification now hash each non-metadata file in reads of at most 256 KiB. Each bundle uses one scratch buffer and retains the package manifest and icon. The reader checks the selection separately and keeps the existing digest framing and executable-mode domain. File descriptor checks bind the read to the enumerated file and reject a changed revision. A second directory check rejects namespace changes during the read. The existing trust, saved launch and native publication checks remain in the controller path, with no yield between final verification and publication.

## Verification

- Both public regressions failed on the base and passed on the product reader. The 4 MiB command was read in full twice with a maximum request and backing buffer of 256 KiB. Adding a new leaf during the second read withheld native publication.
- Legacy ordinary and owner-executable digests passed. Changing a retained helper's owner-execute bit caused rejection. Owner-execute on the separately checked selection did not change the approved digest.
- All 120 tests across six focused files passed. TypeScript and the staged whitespace check passed. The first expanded attempt used a fixture name outside the supported install character set and a temporary parent with the wrong macOS alias and group. Correcting the fixture and using a private directory under the user's canonical macOS temporary location resolved all three failures.
- The independent source review covered the reader and controller regressions and reported zero material findings. Root reviewed the later digest-parity test.

## Direct Reader Timing

Staged Node 24.20.0 read eight installed bundles on the same immutable fixture. The bundles contained 1,016 approved files totaling 126 MiB, with a largest file of 16,478,933 bytes. A warm-up preceded six paired rounds that alternated reader order. All snapshot identities, state records and icon bytes matched. The fixture root was verified and removed after the comparison.

| Reader | Median for Eight Installations |
| --- | ---: |
| Before | 65.04 ms |
| Streamed | 59.86 ms |

The median fell by 5.19 ms, or 8.0%. This measures the direct `savedMenuSnapshot()` path in Node, without controller discovery, native publication or teardown. Electron's 727.82 ms figure remains the latest measured final pause.

## Next Verification

Measure a fixed number of in-process workers across distinct bundles before expanding the product path. Keep each bundle's digest order, descriptor and namespace checks, and perform the final join and publication in the same turn. Test parity, fail-closed mutation handling, resource bounds and worker retirement. Repeat the representative signed Electron restore and real native teardown after selecting and verifying the product implementation.
