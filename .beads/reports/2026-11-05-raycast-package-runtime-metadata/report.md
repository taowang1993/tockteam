# Current Runtime Metadata Verification

The first current-runtime metadata observation passed at source head `952ba80d86623c10102ad2cd226544170f358aa0`. All 292,383 entries matched the recorded directory-summary digest `e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6`.

| Observed Metadata | Count |
| --- | ---: |
| Regular Files | 232,813 |
| Directories | 40,739 |
| Literal Symlinks | 18,831 |
| Logical File Bytes | 2,626,608,809 |
| Saved Witness Records | 351,953 |

Eleven recorded directories and eight recorded files retained their expected seven-field identities. The three parent-directory updates and four file updates from the approved staged refresh were applied as expectations. The recorded ancestors and four published files were checked before the broader traversal. Other identities remained provisional until the complete digest matched. The app dependency observation's thirteen run-only parents were not used as stage authority.

Directory names were enumerated to EOF, sorted in JavaScript code-unit order, and checked against the logical inventory's JSON-array names digest. The historical physical metadata digest uses a separate format: JSON-stringified name lines, child lines containing name, identity and an optional literal symlink, followed by directory summaries in depth-first close order. File/directory child lines omit the symlink property. The original seven identity keys and summary-property ordering were preserved. A synthetic fixture was independently recomputed before execution.

The observer reported 40,739 directory opens, closes and EOF seals, 333,121 directory reads, and 18,831 literal link reads. It made zero runtime payload open, read or hash calls. All expected handle counts balanced, with no live directory handles or close errors. The source interval was 56.402 seconds; this is an elapsed observation interval, not a performance benchmark.

The caller independently joined every saved identity, link and directory witness with the expected logical stream, recomputed the historical digest, and checked the new metadata files' bodies, identities, names and index links. This verifies the saved evidence; it is not an independent physical rescan or an atomic snapshot.

The new private evidence directory is:

`/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-runtime-current-metadata-EMWwMF`

It contains 1,503 data shards, 32 index pages and three controls: 1,538 files totalling 49,770,544 bytes. The body stream digest is `80b275e78be9865e4c30509ee966b052008e72333cc216d03550f6bfbdf8e4f4`. The large witness bodies remain in the synced private directory; this publication copies the small controls and reviewed code. The original gzip, parser and prior tree producers were not replayed.

The input join retains only 40,739 directory shapes, with an exact 12,686,203-byte encoded bound. Active traversal is bounded at 3,917 pending names, 64,091 UTF-8 name bytes, 4,402 array slots and depth 18. Normal 65,536-byte retained-file limits remain unchanged. The owned output directory is scanned and sorted around each write; its quadratic cost is bounded by the 4,352-file limit. No peak-heap or throughput bound is claimed.

Pre-execution review corrected a nonexistent raw-success field, a permissive path prefix, and incomplete deadline checks. Observer versions 1–3 remain preserved and unexecuted. Version 4 checks the 300-second deadline from preparation through final output and success, while the caller has a separate 310-second process timeout. Caller version 2 removes a quadratic membership check. These were static corrections, not test failures. The preserved first metadata-lookup receipt also contains an unverified tool-chunk placeholder; authority version 2 records the correct retained chunk and explicitly rejects that placeholder.

Root and strong pre/post reviews covered code simplification, security and hardening, and performance optimization, with no remaining material finding. No product code or test suite changed; the existing genuine test counts remain 60 global and 47 private. The successful observer and session 55987 are retired and must not be replayed for context, documentation or publication.

Runtime payload contents, provenance, physical closure, copy eligibility, package execution and the whole goal remain unverified. Next work covers the PNG/Mac icon/command-file resources, exact packaging tools and Electron 42.3.0, then a separately reviewed copy/package and inspection. Mac/native, installed-app and the 735.324 ms pause checks remain open. The dependency/runtime task stays in progress, and the full 37 groups / 131 clauses / exactly three exclusions plus approved extras remain incomplete.

Prior evidence: [Current App Source](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-current-app-source-065a574f/report.md) and [Historical Runtime Logical Inventory](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-package-runtime-logical-952ba80d/report.md).
