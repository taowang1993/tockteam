# Static Inspector Input Contracts

The remaining archive-reader dependencies, canonical-path helper and release-contract data are now recorded as bounded preparation evidence. This supplies concrete inputs for an independent inspector; no inspector or package is admitted. Source base `17a4261d526b69426303b204796b7c21f2822efa`, product `0745183c`, CPU source `c707508c` and evidence `b31718ba` remain unchanged.

The original helper was read only as data. The new pass captured two exact gaps totaling 1,606 bytes; the 85-byte `sha256` function was inside one gap and was retained once, with a six-byte name label. Cumulative retained helper text is 22,156 of the 44,000-byte phase budget. Raw evidence preceded final assertions; the terminal-zero pass `e9c6a8` is spent. Root fully read the saved gaps.

## Reader and Path Findings

The remaining archive code walks parsed header entries, rejects directory/link reads, and permits entry buffers up to 64 MiB. It performs one positional read and lacks the independent file-identity and safe end-offset checks required by the new path. Notice verification uses substring inclusion for each contract license and attribution. These implementations remain unadopted.

The 2,520-byte path helper can append a missing suffix to the nearest existing real path. Its containment function compares derived strings. That is not an existing-file or opened-descriptor witness; the independent inspector still needs its own path and descriptor checks.

## Authenticated Contract Data

The metadata-first two-file pass `9098f6` verified current Git blobs against CPU source `c707508c`, actual body Git hashes, full identities, fatal UTF-8 roundtrip and the existing bounded reader's EOF/close checks. It read the path helper under an 8,192-byte limit and the 25,925-byte release contract under the unchanged 65,536-byte limit. The original modules were not imported, evaluated, syntax checked or run.

The projected release data contains five identity fields, 19 builder-file patterns, 65 reference asset path/hash pairs and four notice rows. All five identity fields match the saved manifest. The contract has an exact canonical JSON roundtrip; only the required fields were projected into the raw evidence.

A separate saved-metadata join matched all 65 reference hashes to the admitted historical CPU output rows. That CPU inventory contains 66 launcher asset files, including the owned logo. This does not hash current assets, establish the logo's current source match, verify notice text in an artifact, or verify a package.

## Verification and Remaining Work

Strong review applied simplification, security and hardening, and performance perspectives to the final readers and saved observations. A pre-read P2 found that the first draft could continue to the second file after a first-file error. Root preserved that unexecuted draft and fixed both metadata and body loops to stop immediately, before either source file was queried. This correction is not RED evidence. Genuine cycle counts remain 48 global and 35 current-private; the earlier six passing collector checks were not rerun.

The next approved implementation slice is a small pure ASAR entry-span planner. It will use checked integer arithmetic, reject non-file entries and unsafe ranges, enforce retained-read limits, and return only span/chunk metadata. It will be developed with meaningful tests. Parsing, path/descriptor checks, name and entry-count policy, resource payloads, tool custody, copying and package-owner admission remain separate unfinished work.

Beads `tockteam-qwzg.10.5.12.11` stays in progress for preparation. The full 37 groups and 131 clauses, exactly three exclusions and approved extras remain incomplete. All whole inventory, final selection, dependency resolution, provenance, projection, application copy, package, owner and full-goal flags remain false. No package owner, acquisition, product build, signing, app, native, GUI or installed acceptance occurred. Both source observers are spent; no completed producer or test was replayed for publication. The earlier whole-buffer peer incident remains a violation and unadopted.
