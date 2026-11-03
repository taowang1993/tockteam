# Multiple Production Roots

The pure declaration collector and graph-to-witness reconciler now support one to ten explicit roots. The collector validates all roots before port callbacks, counts them against its node budget and walks shared descendants once. The reconciler requires the graph to begin with the complete ordered seed set and rejects nodes unreachable from that set. The existing declaration, identity, manifest and alias witness checks remain in place.

The final explicit seven-file fixture run passed 14/14 tests with no skips or cancellations. It covers shared cycles, ten independent roots, malformed seeds, duplicate and oversized seed sets, node-budget accounting, foreign-realm arrays, input mutation and the joined collector/reconciler contract. All ports and witnesses in these tests are synthetic.

Both feature changes have genuine unchanged-test RED/GREEN evidence. Independent review then found one P3 boundary defect: Array.from could consume a custom iterator after checking the array length. A new two-case regression failed 0/2 against those bodies. Both helpers now capture the validated count once and copy elements by numeric index through a fresh non-iterable array-like object. The unchanged regression passed 2/2; the final 14-test run uses these corrected sources. Original bodies, failures and the earlier 12-test receipt are preserved.

Root and the independent reviewer applied the simplification, security and hardening, and performance references. The final review found no remaining issues in this finite scope. The saved artifacts also preserve a fixture-saving orchestration error and its recovery from the already-created file, without recreating it or replaying any test or producer.

These are new source versions. Collector02 and reconciler01 remain unchanged authorities for their earlier real-data captures. Existing node, edge, witness and encoded-byte budgets remain; no heap bound or full-stage cost is established.

The next work is a separately reviewed read-only query of all ten installed production roots and reconciliation with the saved source lock metadata, including peer-context identities. No such query has run with these helpers. Physical read-set verification, actual manifest-body matching, complete payload/link membership, composite seals, full-stage cost and package supervision remain required.

Task tockteam-qwzg.10.5.12.11 remains in progress for preparation only. This checkpoint does not admit installed dependency resolution, a production closure, a package graph or package execution. No package owner, acquisition, builder, signing, app, native, GUI or installed action ran. The full 37-group, 131-clause goal, its three exclusions and approved extra controls remain incomplete.
