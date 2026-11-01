# Saved Menu Custody Small Matrix: Publication Addendum

Review date: 2026-11-01

## Conclusion

**Confirmed findings in the final archive tooling: 0.** The second archive attempt completed and the saved checksum receipt reports every archived checksum row valid. The first archive attempt stopped on a metadata assertion before creating the destination; its source and failure receipt are preserved. Four archive-only tooling defects are recorded below as historical findings, all corrected before the final archive completed. None changes the custody producer evidence. Product findings remain 0.

This is a saved-files-only publication addendum. I did not rerun the archiver, checksum command, collector, tests, process/resource queries, signals, or application/native code.

## Actual Archive and Receipt Review

The final destination is `/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-saved-menu-batch-contracts/custody-small-matrix`. Its saved execution receipt records `f37c5d`, exit 0, 143 artifacts, 145 files, and 915,288 artifact bytes. The recorded `checks.json` SHA-256 is `edeb72868eec272e8caf8631e894914b7c9134c0e27a4fbed5b169102359c1d2`; `SHA256SUMS` is `a3baf0074c609bbca49532d854bbe1d9c40805dac5158b357281edd2336ee9ec`. The separate checksum receipt records `e385fa`, exit 0, and all 144 checksum entries valid (143 artifacts plus `checks.json`).

I read the archived `checks.json` and confirmed its counts and flags match the report: 135 inventory rows (129 leaves in eight roots plus six fixed standalone inputs), eight supplements, 143 artifacts, 145 final files, and 915,288 artifact bytes. The archive carries `launchApproved`, `requirementAuditComplete`, and `fullGoalComplete` as false; the actual phase history remains explicitly present. Targeted SHA-256 checks of the archived report, post-review, inventory, matrix, tool-origin record, checks, and sums match their source pins and saved receipts. The destination is owner-only mode 0700. No file content or producer evidence changed during these checks.

The report and evidence retain the important distinctions: success exited 0; the intentional failure exited 1 with child code 7; hold exited 1 after watchdog termination with SIGTERM. Successful cleanup does not promote either negative outcome. The 12 synthetic assessment checks and previous 23-control suite remain separate from the three actual child phases. Origin authentication is still external: the archived checksums verify byte consistency, not that a self-authored origin record alone proves execution API provenance.

## Historical Archive-Tooling Findings

The archived source `work/archive-saved-menu-custody-small-draft-02.mjs` is the exact first-attempt implementation, SHA-256 `a20f97cec34cdac54f931fab449ad37cc287d2446105d374b88ffad54010de5e`. It was preserved after the first invocation failed at the root-key field-set assertion. That failure is recorded as `d1f8de`, exit 1, in `work/saved-menu-custody-small-archive-first-error-exec-result.json`; the source path reaches this assertion before destination creation. The final archiver sorts both sides of the exact-key comparison. Its only semantic delta from that preserved source is this ordering fix and the corresponding final report SHA pin.

Four tooling findings were corrected; none is a current product or archive-copy finding:

1. **P2 — Six standalone inventory files were rejected as unlisted roots.** The final code admits only the six exact reviewed extras and separately checks the 129 rooted leaves.
2. **P2 — Repeated tree validation reused a populated duplicate-detection set.** Each tree recheck now uses a fresh set and compares its complete leaf list with the inventory.
3. **P2 — A file’s initial size check did not bound the subsequent read.** Reads are now chunked with a maximum-plus-one bound, `O_NOFOLLOW | O_NONBLOCK`, and descriptor/path identity checks; operation and close errors are retained.
4. **P2 — The expected root-key array used the wrong lexical order.** The first run exposed this as a pre-destination assertion failure; the final code sorts both key arrays. This was an archive-tooling correction, not a product or TDD finding, and required no producer rerun.

The final byte pins and outcomes are:

| Artifact | SHA-256 / Result |
| --- | --- |
| final archiver `work/archive-saved-menu-custody-small.mjs` | `3a81822d6319f86138607baef4edf915293d31a3adc7f26cedfd1a66cd4c92d4` |
| archived report `work/saved-menu-custody-small-report.md` | `fdf4a779b39c79650b62befda3f28266ec19ed6bccf96e486386c71f4eeaa475` |
| independent publication review `work/saved-menu-custody-small-publication-review.md` | `5f4103d97831c275e0d2d8e748c0807f3d2e206397b6e52dea791b54dda054c3` |
| independent custody post-review `work/saved-menu-custody-small-post-review.md` | `23d2001cee8a5c15a89656f82ed96a78c0b3c994daf054133b4765271c2b8f3b` |
| first archive failure receipt | `53ca7f9d8a6631e3e27a3cfc4f713b1c5bc75ed74b46313f424b50db88fab400` |
| successful archive receipt | `d27f4439fd011de318f38c3ee87c74f7752c5e7310ec30722267be8b953ae713` |
| checksum receipt | `c87cce8f35495eae77a35f2b249b373e43df692c28174ab86b8728aa22583420` |
| archived `checks.json` | `edeb72868eec272e8caf8631e894914b7c9134c0e27a4fbed5b169102359c1d2` |
| archived `SHA256SUMS` | `a3baf0074c609bbca49532d854bbe1d9c40805dac5158b357281edd2336ee9ec` |

## Scope and Review References

All three review references were applied: Code Simplification, Security and Hardening, and Performance Optimization. The archive is an exact, bounded evidence copy with exclusive writes and pinned output contents. It does not establish same-UID isolation, descendants in the actual phases, native-addon safety, large-fixture capacity, performance improvement, GUI behavior, or completion of the broader compatibility goal.

