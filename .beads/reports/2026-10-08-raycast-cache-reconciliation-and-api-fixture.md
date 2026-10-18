# Raycast Cache Reconciliation and API Safety Fixture

## Scope and Result

Fresh serial source/evidence window: **2026-10-08 07:01–07:46 UTC**, closure by 07:51 UTC, under the active full Raycast compatibility goal. This is a focused source checkpoint, **not full Cache, SDK, Desktop, installed, native-effect, or human acceptance**.

The returned TockTutor state was independently reconciled before this phase: all **2,748 census tuples and 656 SourceTree tuples**, receipt hashes, `HEAD` `41bee1024197498ee72003fc43717959c2c72b22`, empty index, and recorded actor/group probes matched. Both peers explicitly reported no queued/running Root or Cache-file conflict. Their acknowledgments provided resource coordination, not package or source authority.

All five current Cache source/test/fixture tuples match the later **173-check October 5 checkpoint**, not the older 156-check checkpoint. No Cache production, schema, quota, directory, ownership, recovery, subscription, or rollback behavior was changed here.

## Confirmed Findings: 1

1. **[P2] The public API safety fixture rejected the existing owned Grid helper.** Affected path: `tests/user-raycast-action-aliases.test.ts:28,84`. Current `trusted-raycast-compat-api.ts` legitimately imports `user-raycast-grid-content.ts`, but the fixture still admitted only five source files, preventing its 17 public alias checks from running. The isolated pre-change run failed at that exact graph assertion. **Fixed and verified:** add only that sixth explicit first-party path to the existing input-byte/identity census and update the diagnostic. Exact external equality (`node:crypto`, `node:http`, `react`), before/after source and output checks, approved React 19 artifact, one-MiB bounds, non-invocation of effects, and owned cleanup remain intact. The isolated post-change run passed **17/17**. An inverse-transform hash check proves only the two declared regions changed; inherited dirty hunks were not overwritten.

## Fresh Verification

- **Native Cache:** **88/88 passed**, using exact reviewed Node **24.20.0**, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`, and SQLite **3.53.4**. These are first-party fixtures and owned temporary data, not selected third-party command or installed evidence.
- **Public alias checks:** isolated assertion failure before the fixture update, then **17/17 passed**. The measured public API graph now has exactly **six** explicit inputs and the same **three** external modules; the historical five-input/compiled-hash claim is not reused.
- **Combined focused regression:** **186/186 passed**, no failures, skips, cancellations, or TODOs. This includes the 88 native Cache checks and current storage/install/environment/launch/alias checks; it does not relabel the historical 173-check command as current.
- **Focused TypeScript:** six selected source/test roots and their actual **213-file** import/type closure, zero diagnostics, exit 0, `noEmit: true`, `incremental: false`. This is **not the global Root typecheck**; the returned Gallery failure and other historical failed gates are not retroactively green.
- **Recorded cleanup:** each focused run records PID/process-group probes and empty fixture directories. The combined-run receipt reports **273 cumulative recorded probes** absent. This is not strict memory, unknown-descendant, power-loss, or broker-crash-independent containment.
- **Review:** all three review references—code simplification, security/hardening, performance—were applied to the two-line fixture change and the source checkpoint. No further material finding was confirmed. A static allowlist entry is smaller and safer than broadening the graph check or admitting arbitrary imports. There is no performance optimization claim.

Exact regression command:

```sh
env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE -u ESBUILD_BINARY_PATH \
  NODE_DISABLE_COMPILE_CACHE=1 \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /tmp/tockteam-cache-reconcile-20261008.noindex-LxpMw9/run.mjs regressions
```

Exact type command (executed in the owned process-group wrapper):

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  /Users/taowang/projects/tockteam/node_modules/typescript/bin/tsc \
  --project /tmp/tockteam-cache-reconcile-20261008.noindex-LxpMw9/tsconfig.focused.json \
  --noEmit --incremental false --listFiles
```

## Native Requirement Mapping

- Canonical current metadata rejects an impossible mutation before filesystem intent, candidate allocation, cleanup, eviction, or callbacks; the previous snapshot has its separate bounded allowance. The admission fixture and maximum previous-size check passed.
- The actual **512-page `SQLITE_FULL` set** rolls back metadata and preserves current, previous, and legacy data, retaining only identity-proven charged work. This is real SQLite behavior, not an injected page error.
- All **nine actual creation/initialization interruption points** passed, including Root/database/journal/allocation/receipt, namespace/custom-parent, and before/after initialization commit. The exact-runtime early recovery that removes a known journal still stops with Needs Owner; no journal is recreated or adopted.
- Both actual concurrent intent/payload publication checks passed with bounded contention and explicit cleanup retry.
- Payload, cleanup-directory, and finalization sync failures passed as **explicit fault injections**, not real disk or power-loss proofs. Known commits notify locally; unknown outcomes do not invent or replay callbacks.
- Counter exhaustion, raw Unicode interrupted work, partial/short reads, existing ownership/schema/settings/hot-journal, cross-command, recency/eviction, and distinct current/previous/work reserves passed in the durable suite.

This mapping does not establish a complete real physical-failure matrix for every public operation, packaged rollout, user-data migration, every supported command, or final installed behavior. Those distinct gates remain open.

## Setup Failures and Evidence Limits

The first private runner used shared test-process isolation. An obsolete top-level `before` hook then marked all 186 selected tests `hookFailed` without running their bodies. That failed attempt is preserved and **is not 186 Cache bugs, a Cache RED, or acceptance**. The runner was corrected to the normal process-isolated, one-worker mode before native and alias evidence was gathered.

The first disposable TypeScript configuration could not locate Node declarations from `/tmp` (`TS2688`). Its failed receipt is preserved; the corrected private configuration names the existing Root type directory and the fresh 213-file run passed. No production type or package was changed to suppress the failure.

CodeGraph was consulted through a byte-identical private read-only semantic-index snapshot to avoid forbidden shared-index writes. Its index predates the latest source and contains no Cache target entries; no up-to-date structural result is claimed. Current source and fixture files were therefore read directly.

No Root/nested product build, staging, shared-output emission, package/lock change, installation, app copy, GUI/browser/display launch, Gallery update, account/Keychain/clipboard action, Git/index mutation, commit/push, or issue closure occurred. Frozen Graph/TockTutor/Tag evidence and their historical blocked/failed counts remain preserved.

## Evidence and Remaining Work

Private receipts, failed attempts, actor journal, owned-change pin, source/type proofs, and exact scope:

```text
/tmp/tockteam-cache-reconcile-20261008.noindex-LxpMw9
```

Independent pre-phase return audit:

```text
/tmp/tockteam-root-return-audit-20261008.noindex-KG7lZx/independent-return-audit.json
```

The CommonMark candidate remains private and unintegrated; its prior 11 semantic checks, no-emit, and write-false bundle do not grant the pending package update or Desktop/SDK/installed acceptance. Detail links/images, other documented API families and native adapters, provider/cleanup requirements, final behavior ledger/command matrix, and coordinated product/installed gates remain unfinished. The broader goal and the Cache parent remain open.
