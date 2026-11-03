# Production Payload Observation

The frozen read-only capture completed once at clean main `72de8f8f0ba6267582f0c1924adf5f1d9dcf45bc`. The worker and independent caller matched every selected record and root summary. Root then bound the saved dataset and raw logs to the actual external tool exit.

| Metric | Observed Value |
| --- | ---: |
| Selected Production Roots | 84 |
| Entries | 4,514 |
| Files | 4,126 |
| Directories | 388 |
| Internal Symlinks | 0 |
| Logical File Bytes | 16,092,368 |
| Payload Hash Passes | 4 |
| Combined Payload Hash Bytes | 64,369,472 |
| Combined Payload Hash Limit | 67,108,864 |
| Dataset Bytes | 1,566,084 |
| Encoded Record Array Bytes | 1,525,875 |

The dataset stores hashes, identities, namespace summaries and control metadata. The selected roots exclude the js-yaml root at saved index 9; its earlier 45-entry capture remains separate historical evidence.

## Verification

The production reader and caller invoke the pinned capture runner with exactly one argument. Source review, final launch review and post-observation review applied all three review references and found no current blocker in their stated scopes. Root independently checked the review bindings and exact command, environment, clean HEAD and initially absent output paths before issuing the one-time read-only GO.

The reader and caller each performed two complete payload hash passes, verified 177 original parent-directory bindings and all 84 root/manifest bindings, and compared all 4,514 records and 84 summaries. Captured-identity postchecks completed after output persistence. Small retained files and complete parser rows stayed within 65,536 bytes; the metadata dataset stayed within its explicit 4 MiB bound.

The caller preserved worker stdout, stderr and observed status before asserting success. The outer supervisor did the same for the caller, enforcing a 180-second deadline, five-second drain limit and 32,768-byte limit per output stream. The worker, caller and external tool all reached exit 0. Both stderr files are empty. All owned handles are retired and must never be queried or reused.

Root sealed both saved dataset arrays with pre-read and same-descriptor second hashes, complete row counts, EOF and close checks. It recomputed the record digest and every canonical namespace/root/manifest join, checked all raw-log and terminal bindings, and rechecked the frozen code/input/output pins and clean HEAD. These were saved-data checks; the completed source producer was not replayed.

## Evidence

- Dataset SHA-256: `b33ea223a9121f21d5c664672e8455af3f8c757a91baca7a82b656455a17a79c`.
- Record Array SHA-256: `d54c54e66ad47028ab70e2f84441add5b5bb487da47651325c46246574059100`.
- Root Summary Array SHA-256: `d9179e5e4392b651ce2f4948579f38df614e7c8223105e878c46727c799d3208`.
- `launcher-package-production-payload-actual-tool-return-01.json` retains the original external tool returns.
- `launcher-package-production-payload-terminal-binding-01.json` binds actual terminal status, raw logs, dataset seals and the finite observation.
- The source, preflight, exact command binding, source/launch/post-observation reviews and bounded raw outputs accompany this report.

The supervised capture duration was 5,054.237 ms. This duration covers this capture; full-stage copy cost and the saved 735.324 ms restore pause remain open.

## Review History

The first post-observation review mixed the earlier namespace-census packet history into this payload capture. Review 02 corrects that P3 recording error and preserves Review 01. Root verified that all other fields are identical and independently checked all 54 recorded file bindings. The current capture succeeded on its first and only invocation.

## Remaining Gates

This checkpoint accepts a finite observation of the selected current source identities and hashes. Atomic snapshot, package provenance, source projection, actual dependency resolution and production closure remain unadmitted. Original-stage joins, complete toolchain/Electron payload and link admission, full-stage copy cost, the general package supervisor and static bundle inspector remain pending.

No package owner, dependency acquisition, builder import, signing, application, GUI, native or installed flow ran. Task `tockteam-qwzg.10.5.12.11` remains preparation only and in progress. Actual packaging requires complete preparation followed by a separate fresh Root and strong review decision. The full 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete.
