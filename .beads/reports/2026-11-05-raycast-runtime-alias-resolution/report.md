# Pure Runtime Alias Resolver

The new pure resolver passed eight focused cases after the same tests first failed against the null placeholder. It resolves link targets as data and deliberately leaves file-target membership unverified. The real runtime's 18,831 links have not yet been resolved.

The genuine RED run `cb11fa` produced eight assertion failures, exit status 1, and no stderr. Root then replaced the known 61-byte placeholder with the 9,963-byte implementation. The GREEN run `619486` passed the same eight named cases with exit status 0 and no skips, cancellations or stderr. The test file's bytes and full seven-field identity remained unchanged across both runs. No implementation changes followed GREEN.

The resolver registers bounded directory paths and alias literals, then emits one frozen record at a time in insertion order. It processes each encountered symlink before a later `..`, permits finite repeated alias use, detects repeated resolution states, and stops growing chains at explicit limits. Its outputs distinguish known directories, candidate files whose membership needs checking, and unresolved targets.

The cases cover path semantics and cross-runtime links; cycles and growing chains; absolute, escaping and unselected targets; missing parents and directory requirements; Unicode and escaped path boundaries; callback-free DATA inputs and snapshots; duplicate registrations, budgets, poisoning and lifecycle. Every emitted record is checked for freezing, exact fields, metadata-only flags and byte limits. Both terminal and intermediate paths at 335/336 UTF-8 bytes are covered, including an overlong intermediate followed by `..`.

| Bound | Default or Maximum |
| --- | ---: |
| Directory Registrations | 40,739 |
| Alias Registrations | 18,831 |
| Source or Resolved Path Bytes | 335 |
| Literal Target Bytes | 196 |
| Expansions per Alias, Including the Source | 64 |
| Steps per Alias | 4,096 |
| Pending Path Bytes | 4,096 |
| Retained Lexical Input Bytes | 25,165,824 |
| Record JSON and Newline Bytes | 4,096 |

A conservative field-by-field serialization envelope is 2,244 bytes; the record cap is intentionally larger. Limits may only be tightened. The implementation snapshots exact plain or null-prototype DATA inputs, rejects native proxies before reflection and rejects getters or unknown fields without invoking them. API errors poison the resolver; unresolved link results allow remaining aliases to be examined. It imports only Node's assertion and utility modules and performs no filesystem, process or caller-callback operations.

The runner binds RED's module to the literal relative import and historical placeholder pin. GREEN binds the RED receipt to the same head, scope, runner, test and placeholder, while the separately preserved placeholder copy is matched by bytes and hash. Parent receipts saved native output as bounded base64 JSON before assertions. Root independently decoded all four native streams and checked the same eight names and counts. Descendant quiescence is not independently attested.

Root and independent reviews covered code simplification, security and hardening, and performance optimization, with zero material findings after corrections. Earlier unexecuted fixtures and harness revisions remain in WORK. Their corrections preceded RED; no preparation error is presented as a failed behavior test. The new eight cases are separate from the prior eight inventory-join, six row-normalizer and four ancestor-guard cases, and the unchanged legacy counts of 60 global and 47 private helper cases. Completed tests will not be replayed for documentation or publication.

The full inventory join already produced 292,383 entries in 3,740 independently verified candidate files. Its evidence is committed at `3e8b142a` and exported in `launcher-package-runtime-full-stream-3e8b142a`. The next functional step applies this resolver to that new candidate inventory, then checks terminal membership in a second pass. No old source witness packets or original runtime files need reopening for this data-only step.

This unit does not establish physical link closure, runtime payload hashes, copy eligibility, package execution, owner approval or full-goal acceptance. The replacement app is unbuilt, the 735.324 ms pause remains open, and the failed 512 MiB memory-floor attempt has not been retried. Product, stage, app, installed data, accounts and profiles remain unchanged.
