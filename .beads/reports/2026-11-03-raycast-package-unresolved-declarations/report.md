# Unresolved Declaration Records

The new collector version retains missing declared aliases as unresolved records and continues through present targets. It passes **60 focused checks across 18 files**, including two tiny private filesystem fixtures. No new installed-package query has run.

The result separates two facts: `declarationWalkComplete` means enumeration finished for the reached manifests; `traversalComplete` and `allDeclaredAliasesPresent` stay false when unresolved edges remain. Dependency resolution, graph admission and tool execution stay false. Declarations behind missing aliases remain unexamined.

A missing edge must have an explicit in-prefix absence record and no target. It counts against both the edge and encoded-JSON limits. The collector retains the edge, increments `unresolvedEdges`, and continues without queuing a target. It records absence for any declaration kind without interpreting semver or deciding runtime policy.

The new behavior has one genuine red/green pair: the unchanged 2,809-byte missing-optional-declaration test failed against the copied present-only collector, then passed after the small implementation. Its recorded Node command used the exact staged 24.20.0 runtime:

```sh
/usr/bin/env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 --test-timeout=30000 /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-missing-02.test.mjs
```

Root independently checked 14 compatibility copies byte-for-byte against the original pure tests; only their collector import changed. All assertions and fixtures in the 53 original tests remain unchanged. Four added regressions cover mixed present/missing targets and malformed absence records. Two real filesystem cases prove ordinary missing aliases and mixed missing/present aliases, including a matching sealed absence, present-target traversal, two manifest witnesses in the mixed case, and exact known-path cleanup. These regressions are not additional genuine red/green cycles.

Root corrected a boundary-test draft before its first execution: the helper needed declared dependencies to reach the intended edge checks, and the contradictory target belonged on the edge. The draft is preserved; assertions were not weakened. The mixed filesystem helper differs from its pinned predecessor in exactly two lines.

The final aggregate exited 0 with 60 passes, no failures, skips or cancellations, and unchanged source/test pins. Root and an independent reviewer applied the simplification, security/hardening and performance references. The review found **0 new confirmed findings**.

One inherited architecture gate remains open:

1. **P1 — The legacy deployment route lacks frozen-install integrity proof (open).** The previously captured pnpm 11.21.0 route forces `frozenLockfile: false` and `preferFrozenLockfile: false` and removes its destination. The CLI flag alone does not admit that route. The earlier query checkpoint preserves the evidence and two fixed checker defects.

Version 01 and the files bound to its completed query are unchanged. The next step is a separately reviewed worker/caller for this new declaration-enumeration behavior. It must preserve the earlier captured baseline and reconcile unique unresolved alias paths with sealed absence witnesses. No package owner or execution approval follows from this checkpoint.

Product source, the accepted CPU build and stage refresh remain unchanged. The packaging preparation task, Mac-app verification and full 37-group/131-clause goal remain open. No Electron restart is needed.
