# Saved-Menu State Admission

**dcac9240** uses one opening ancestry admission for an immediate saved-menu state read. The file read binds to the first observed inode and revision. Full ancestry and file checks still run after the read. Durable state handles retain their opening baseline comparison on each read and update. The two public restore regressions failed on the baseline and passed with the change. The substituted inode contributed zero bytes and the restore published zero buttons in that test. All 163 focused checks, both aliased temporary-path reruns, and TypeScript passed. Parent and independent review found zero material issues. [Verification](verification.json)

The paired comparison used staged Node, the same signed ABI-6 native addon, and one 64-menu fixture with 8,643 files and 907,877 bytes. Each arm warmed up once and ran seven timed rounds in alternating order. The timed runs used in-memory menu handles, identical normalized wires, the same catalog and member receipt reads, and one close per button. The earlier file identities and bytes matched before the fixture was removed. [Probe](probe.mjs) · [Raw Comparison](comparison.json)

| Measurement | Baseline | Candidate |
| --- | ---: | ---: |
| State Directory Opens During Final Validation | 384 | 256 |
| JavaScript Path Metadata Reads During Final Validation | 28,082 | 26,482 |
| Median After Last Native Batch | 48.99 ms | 43.84 ms |
| Median Final Validation | 137.73 ms | 132.63 ms |
| Median Longest Event-Loop Gap | 138.86 ms | 134.14 ms |

The paired median saved 5.39 ms after the last native batch. Final validation was faster in six of seven pairs. The preset timing gate was at least 4 ms saved after the native batches and faster final validation in four pairs. The first probe stopped before fixture creation because its module selectors differed. The second assumed catalog-directory metadata reads would stay flat, but the saved-state walk also passes through that directory. The accepted run verifies 128 fewer metadata reads of the catalog directory and identical catalog receipt reads.

The updated source still needs the full signed Electron measurement. The current signed production reference remains **b5b13a45**. The remaining pause and the full compatibility goal stay open. [Signed Production Restore](../launcher-saved-menu-production-width/report.md)
