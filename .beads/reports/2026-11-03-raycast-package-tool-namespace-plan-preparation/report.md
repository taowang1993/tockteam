# Tool Namespace Plan Preparation

This checkpoint prepares saved input bindings and a pure planner for the next read-only tool namespace census. Current target existence, namespace, payloads and dependency closure remain unverified.

| Metric | Saved Value |
| --- | ---: |
| Builder Roots | 262 |
| Production Roots | 85 |
| Exact Shared Roots | 17 |
| Additional Tool Roots | 245 |
| Original Graph Directories | 833 |
| Complete Root-Chain Directory Union | 815 |
| Selected Tool Directory Union | 762 |
| Small Input Shards | 9 |
| Final Planner Checks | 30 Passed |

Root derived the input shards from sealed saved metadata, preserving original builder indices and exact root/manifest/parent identities. The 17 shared roots match literal paths, declared names and versions, root identities, manifest bytes, digests and identities. The remaining 245 indices are the exact complement. Root separately matched all 18 graph directories outside the root chains to saved alias parents.

The pure `prepareToolNamespacePlan` helper validates the fixed schemas, counts, paths, seven-field identities, ownership and modes, canonical parent chains, overlaps, complement and false admission fields. It returns copied, deeply frozen plans and the 762-directory union. The caller must authenticate the exact saved input files before calling it.

## Verification and Preserved History

The initial implementation reached one intended failing positive assertion; the same test then passed. Two additional regression cases reproduced acceptance of inconsistent `sourceProjectionAdmitted` and `actualDependencyResolution` flags. Both pass after explicit false checks. The final profile passed all 30 checks across three exact test files, with no skipped or cancelled cases. The global count of completed genuine red/green cycles is 34.

Independent review applied all three review references and found no current source issue within the exact pinned-input contract. Root read that review and independently verified all 25 recorded small-file bindings. Source, tests, raw profiles, earlier source versions and review records accompany this report.

The following tooling history is preserved:

- A helper read the 1 MB saved graph in one buffer. That derivation stopped. Its output was not admitted; Root used bounded streaming hashes and sealed arrays for the corrected derivation.
- The first index builder wrote nine exclusive shards and then hit the 65,536-byte index limit because it used the wrong saved edge-status label. Recovery reconstructed and verified every existing shard byte, recorded postfailure identities, and created only the absent index.
- Three positive-fixture errors and one boundary dispatch error were corrected before the first affected test runs. Their original files are retained. These edits are not counted as red/green cycles.
- The two planner admission consistency checks were corrected through the actual failing regression cases above.

The saved hoist source was also reviewed as data. Hoisting itself transforms an in-memory graph, while its collector caller retains package-manager and filesystem effects. No packaging route is selected by this source inventory.

## Remaining Gates

The traversal session contract specifies cumulative bounds, original identity guards, synthetic fixture callbacks and a one-argument production path. Session orchestration, its private verification, source/default-path review, reader/caller integration, preflight, watchdog and exact launch binding remain required before a live census.

Every saved input file and complete parser row remains limited to 65,536 bytes. Larger known metadata outputs require the explicit 4 MiB streaming/sealed-reader path. These encoded bounds are not a total heap guarantee or full-stage cost measurement.

No new tool-root namespace or payload query, package-manager CLI, builder import, package owner, acquisition, signing, application, GUI, native or installed action ran for this checkpoint. The earlier 84-root production capture remains a separate completed observation. Task `tockteam-qwzg.10.5.12.11` remains preparation only and in progress; the full 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete.
