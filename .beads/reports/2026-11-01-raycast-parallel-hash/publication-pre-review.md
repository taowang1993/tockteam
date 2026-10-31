# Parallel Hash Publication Pre-Review

Date: 2026-11-01

## Decision

**Unresolved confirmed findings: 0.** The report and assembler accurately describe and bind the saved limited-run evidence. All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. This was a saved-file review only; I did not run the assembler, load native code, run tests, or query processes.

During review, I found that the assembler did not bind the current summary to the summary copy inside the evidence pack. The current assembler now checks both the SHA-256 and exact bytes before constructing the ledger/report. The archive's `preparation/parallel-hash-summary.json` is 3,943 bytes with SHA-256 `57e9c8952bfcbfaebabd6530ae2e3086ad584b4ade1f7bcc9c57e059c7f3fd2e`, matching the current summary. No mismatch remains.

## Verified Claims and Scope

- The report's measurements match the saved measurement rows: 1,024 synthetic files; 133,706,816 file bytes; 133,730,964 framed span bytes; four ordinary and four executable jobs; 256 and 385 spans per job respectively; three balanced samples; and one eight-job batch per method per sample.
- The persisted medians are Node/OpenSSL `46.65149999999994 ms`, native one-thread `46.34375 ms`, and native four-thread `11.248041000000057 ms`. The ratio is `0.24110781003826398`; all three native-four pairs beat Node, and the largest native-four batch is `12.622499999999945 ms`. These satisfy the stated limited gate.
- The report correctly limits the conclusion to the measured 128 MiB in-memory workload. The 1 GiB measurement remains unverified, the saved 735.324 ms restoration observation is unchanged, and the experiment does not establish filesystem-reader or end-to-end restoration improvement.
- The report accurately states 89 reused private boundary checks, exact reused module identity, the six phase-attempt history and 10 captured actor rows. The text correctly bounds actor rows as observed ownership evidence rather than exhaustive global-process proof, and says all work is terminal without claiming that I queried saved process identifiers.
- The assembler pins and verifies the old compatibility ledger, checks all 1,057 existing source pins, deep-compares the ledger after removing only the two new probe entries, and leaves the full-acceptance, product, app, native, visual, provider, human, and goal flags false. The limited result is added as a scoped verification, not as completion of the larger objective.
- Output uses a new fixed report path and exclusive file creation. It does not overwrite existing files. If a write fails partway through, an incomplete new directory can remain and block an automatic retry; this is a one-off publication recovery limitation, not a current data-integrity mismatch.

## Pins

- Report draft: `work/parallel-hash-report.md`, SHA-256 `2713f2debfae5e68c4661d0cf6aef75f56298d5a8a014a43b89b132be1028f34`.
- Current assembler: `work/assemble-parallel-hash-report.mjs`, SHA-256 `c909d480bfec1f299aac4f5d327bf01e35297ace014404379f430883797545e5`.
- Summary: `work/parallel-hash-summary.json`, SHA-256 `57e9c8952bfcbfaebabd6530ae2e3086ad584b4ade1f7bcc9c57e059c7f3fd2e`.
- Evidence pack: `work/parallel-hash-evidence.json.gz`, SHA-256 `c0c4a71c6578bee354c0f11893b703e08845b30f8aa7cc19234885e2478cf868`; 123 files, 13,552,309 raw bytes, 2,079,145 compressed bytes.
- Prior saved-evidence review: `work/parallel-hash-post-review.md`, SHA-256 `27bbeb509b04cb6015c5d81e042b208e3d7367c1d670a8150e53f757ee96818d`.

## Review Perspectives

- **Simplification:** the assembler keeps publication and evidence validation in one bounded helper; the added summary-byte check closes a concrete provenance gap without another abstraction.
- **Security and hardening:** fixed paths and Git arguments, pinned inputs, exact archive bytes, source-pin verification, and exclusive writes keep this publication within the stated local evidence boundary. The evidence is not treated as authority to load or integrate the prototype.
- **Performance:** the report includes raw samples, medians, a predeclared gate, and workload bounds. It avoids extrapolating the limited CPU result to 1 GiB or restoration latency.
