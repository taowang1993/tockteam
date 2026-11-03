# Metadata Census Preparation

A first-party helper now counts package namespaces before payload-read budgets are chosen. It reads identity metadata and raw symlink text, hashes the metadata stream, and reports the exact encoded width needed by the existing payload inventory format. It never opens payload files or manufactures content hashes.

The helper checks the original root identity, ownership, modes, complete directory listings, names, paths, depth, sizes, and ancestors. Two complete traversals must agree. A shared limit of one million trusted port calls covers both passes; entry and depth ceilings are independent limits. The result explicitly records `atomicSnapshot: false`. A caller still needs an aggregate limit and a watchdog.

The unchanged positive fixture failed against the empty implementation and then passed. The operation-budget regression also failed before the fix and passed afterward. The final behavioral change passed 28 distinct checks: three budget cases and 25 existing cases, with no skips or cancellations. The later addition of `atomicSnapshot: false` was verified as an exact 21-byte claim clarification with no behavioral change. Earlier fixture corrections and the partial implementation-tool failure remain preserved.

The saved census inputs map all 85 source roots to their original parent directories. Root independently rebuilt every mapping and all 177 deduplicated directory rows from the sealed 506-row production witness array and 1,497-row earlier builder witness array. There were no missing or conflicting parents: 173 rows prefer production witnesses and four use earlier builder witnesses. This is a saved-data check.

Root and independent review applied all three review references. The confirmed performance finding was fixed by the call limit. Trusted ports remain a tooling boundary, with no filesystem sandbox or total-heap claim.

No real namespace census or payload inventory is admitted by this checkpoint. Separately drafted reader/caller code is outside this publication and has only passed syntax checks. The next step is its fresh Root and independent scope review, followed by the single bounded metadata observation if admitted. Full production, tool and Electron payload inventories, stage joins and seals, full-stage cost, packaging supervision and static bundle inspection remain open.

Task `tockteam-qwzg.10.5.12.11` remains preparation only. No package owner, builder execution, signing, app or installed action occurred. The original 37 groups, 131 clauses, exactly three exclusions and approved extra controls remain incomplete.
