# Pure Dependency Collector Checkpoint

The preparatory collector now passes **20 focused checks across eight exact test files**. It has run with in-memory data only. No actual dependency graph, package manager, builder, signer or app was run.

The supported slice records one seed and ordinary dependency edges, deduplicates queued paths, requires a complete source seal, rejects malformed paths and limits node and edge reads. Paths must be normalized absolute UTF-8 strings, at most 4,096 bytes and 64 components. The node limit is at most 512; the edge limit is at most 4,096.

The retained `{nodes, edges}` JSON has a 3,932,160-byte default limit and a 65,536-byte serialized row limit. Its count includes the wrapper, records and commas. Exact-boundary tests and callback-mutation regressions confirm that private JSON snapshots preserve the measured data. These limits apply after a source port supplies a record; they are **not a total heap limit**. The future filesystem port must cap and validate its input before serialization or dependency enumeration.

Seven genuine red/green cycles cover the isolated seed, an ordinary edge, node count, traversal rejection, path boundaries, edge count and encoded bytes. Test files and commands stayed identical within each pair. The first six cumulative pairs contain 41 repeat TAP occurrences, not 41 unique tests. Cycle seven used the narrow two-test command, followed by a full aggregate. Two later mutation regressions tested behavior already implemented, so no eighth failing cycle is claimed. The final aggregate observed status 0, 20 passes, no skips and no cancellations; all pinned inputs remained unchanged.

Confirmed new defects: **0** in the claimed pure slice. Inherited open architecture gates: **1**.

1. **[P1, Open] Legacy deployment disables frozen settings.** The previously captured pnpm 11.21.0 source forces frozen options off in its legacy deployment path. A CLI flag alone cannot prove the dependency set is frozen. The package protocol remains blocked pending independently authenticated inputs and an owned destination plan. See the preceding dependency-preparation checkpoint for the exact source projections.

Independent review applied simplification, security and hardening, and performance perspectives. The collector remains incomplete: source input/schema limits, dependency-name validation, filesystem identities and aliases, async/queue cases, optional/peer and missing declarations, multiple seeds, and the filesystem adapter still need implementation and verification. No actual graph query or package execution is approved by this checkpoint. The full-stage copying cost and packaging driver are also open.

Task `tockteam-qwzg.10.5.12.11`, its parent and the full Raycast objective remain in progress. Product source, staged runtime and build outputs were not changed by this work. Native, installed, provider, fidelity, release and human acceptance gates remain open.
