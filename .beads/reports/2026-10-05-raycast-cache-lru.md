# Raycast Cache: Make Room Without Losing Old Data

## Result and Scope

**The bounded LRU slice passes; full compatibility remains open.** Explicit `set` now removes the least recently used new-store values when needed, first within the caller's namespace capacity, then across the approved directory slots for shared logical bytes, encoded bytes and the 256-live-entry ceiling. The requested value is never a victim. Legacy values stay protected and unranked; masked old values cannot reappear after eviction.

Only `src/user-raycast-cache.ts` and `tests/user-raycast-durable-cache.test.ts` changed in this continuation. The implementation reuses the existing native transaction, durable sequence, filesystem ownership and disjoint reserves. No schema, budgets, public API, directory authority, dependency or recovery policy changed. Different instance capacities remain caller-specific; constructors, presence checks and reads do not trim.

The real public-API manager/child fixture now verifies `get` recency across two separate command processes: the restarted command evicts B after the earlier command touched A. A fresh factory also observes committed values and recency. There is still no cross-process push-notification claim.

## Confirmed Review Findings

**Total: 1 confirmed source finding; fixed and reverified.** The missing LRU behavior was the planned feature, not an additional bug.

1. **[P2] Medium — Legacy-mask exhaustion was checked after filesystem staging.**
   - Impact: a write that could never fit its bookkeeping quota created an unnecessary orphan payload; removal also advanced the allocation record before rejecting. Visible data survived rollback, but avoidable work and reconciliation were left behind.
   - Affected path: `src/user-raycast-cache.ts:437–505`.
   - Fix/status: the shared set/remove path checks whether a new mask is required and admits its count before allocation, cleanup or eviction. It reuses that decision at commit. Both assertion-level RED cases are preserved in `mask-admission-red-return.json`; fresh GREEN verifies unchanged payload inventory, allocation bytes, database bytes, old values and callbacks. A full ledger still permits existing-mask reuse and namespace-clear protection.

Parent self-review applied all three references: simplification, security/hardening and performance/operability. Native admission precedes victim planning, keys remain parameterized/encoded, and eviction never deletes safety or unproven files to force admission. Binary ASCII tie order uses the standard library. The simple scans have the existing 256-entry ceiling; their deliberate limit and future running-total upgrade are documented in code. No speed improvement is claimed.

## Fresh Verification

```sh
node /tmp/tockteam-cache-lru-20261005-XXXXXX.noindex/run.mjs lru-final-regression \
  tests/user-raycast-durable-cache.test.ts tests/user-raycast-cache.test.ts \
  tests/user-raycast-storage.test.ts tests/user-raycast-install.test.ts \
  tests/user-raycast-action-aliases.test.ts tests/user-raycast-environment.test.ts \
  tests/user-raycast-launch.test.ts
pnpm exec tsc --noEmit
```

**138 passed: 53 native Cache checks and 85 focused existing checks; zero failed, cancelled, skipped or pending.** Typecheck and tracked scoped whitespace checks returned zero; both untracked source/test files were separately checked for trailing whitespace and final newlines. The native binary is the exact reviewed Node 24.20.0, SQLite 3.53.4, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

New checks cover get-versus-has recency, fresh-instance/cold-command persistence, caller-specific capacity, impossible single-entry rejection, independent shared logical/encoded/count limits, binary key/namespace/directory ties, masks and unranked legacy values, ordered local callbacks, callback exceptions, and payload/pre-COMMIT failures with no visible eviction or callbacks. Counter exhaustion and system-boundary injected native page/commit failures return no value and preserve data, previous references and allocation bytes. The injected page failure is **not** a new actual native page-fill or crash-proof claim.

One real staging check measures physical files without opening a second database descriptor under the writer's POSIX lock. Before metadata commit: **live = 9 MiB + 2 bytes; safety = 0; work = 7 MiB + 1 byte**. After commit: **live = 7 MiB + 1 byte; safety = 9 MiB + 2 bytes; work = 0**. Victim notifications follow durable order even when namespace planning selects a newer victim before shared planning selects an older one. The prior full-reserve A/B/C and no-safety-rotation get checks also pass fresh.

The regression reran both real hot-journal scenarios. Early recovery still removes the known journal and stops at **Cache Needs Owner**, without recreation or adoption. The two-process contention check measured **334.350 ms** whole-call time; 250 ms is still a per-native-wait setting, not an API deadline.

The public API bundle remains byte-identical (`527f0a76…`) with exactly the same five inputs and `node:crypto`, `node:http`, `react` externals. SQLite remains private. Custody verifies **2,535 protected file/directory tuples unchanged**, including UI, other SDK sources, product artifacts, frozen plans and prior reports. **102 recorded process groups and 11 wrappers were verified absent**; the temporary fixture directory is empty and retained proof content totals 4,854,328 bytes.

```text
/tmp/tockteam-cache-lru-20261005-XXXXXX.noindex/lru-final-regression-return.json
/tmp/tockteam-cache-lru-20261005-XXXXXX.noindex/final-lru-source-return.json
```

An exploratory diff initially named a missing disposable before-file. This proof-setup mistake was corrected by reconstructing the original text **only in `/tmp`**, verifying its exact frozen `fcb40e60…` hash, and then reviewing the true incremental diff. No repository file was reverted. No product finding or acceptance is inferred from that setup error.

## Remaining Gates

Complete logical-metadata/page preflight coverage, remaining data/allocation-counter and publication/crash/commit-ambiguity cases, coordinated packaged/installed checks and broader SDK acceptance remain open. Existing runtime safety results and these finite macOS fixtures do not prove arbitrary-crash availability, same-user race confinement, an OS sandbox, other-platform or release readiness.

No root/nested product build, staging, display, index/HEAD change, commit or push occurred. HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; the index is empty. UI changes remain parked for human review. Do not rebuild/restart Electron for release acceptance on the strength of this slice.

**Overall Verdict: Correct for the Bounded LRU Slice; Needs Attention for Full Cache Acceptance.** Close only `.8.2.8.7`; keep the parent Cache, native rollout, installed and full-compatibility gates open.
