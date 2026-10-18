# Raycast Larger Cache Value: Native Source Check

## Result and Scope

**Larger values are verified in isolated first-party commands; full Cache acceptance remains open.** The 5,000-character-plus Unicode value saves into its actual namespace directory and survives a cold command reopen. Raw and typed LocalStorage bytes, identities and modes remain unchanged. This uses the separate SQLite metadata/value-file backend, not a raised legacy 4 KiB limit.

Source changes are uncommitted. No root/nested product build, staging, Desktop launch, installed smoke, index change, commit or push occurred. Temporary test bundles exercised the manager/child/public API path. UI work remains untouched and parked for human visual review.

All three review references were applied: simplification, security/hardening and performance/operability. This is parent self-review, not an independent reviewer or full-SDK approval.

## Confirmed Findings, Highest Severity First

**Total: 4 newly confirmed findings in the resumed native-source review; all 4 fixed and reverified.** Earlier design/prototype findings and earlier implementation checks remain separately recorded.

1. **[P1] High — A close error hid a known committed write.**
   - Impact: an error closing the connection after COMMIT lost the `committed: true` result and suppressed the committed subscriber event.
   - Path: `src/user-raycast-cache.ts:367`.
   - Status: fixed at transaction teardown; assertion-level RED in `close-red-return.json`, focused GREEN and final regression pass. The saved value and callback are both verified.

2. **[P1] High — The compiled temporary-storage policy was not admitted.**
   - Impact: checking version numbers alone accepted an unreviewed disk-temp compile setting, contrary to the zero-disk-temp gate.
   - Path: `src/user-raycast-cache.ts:156`.
   - Status: the runtime now also requires the reviewed `TEMP_STORE=1` compile option. A first-party fault-injection RED is recorded in `compile-option-red-return.json`; the final check rejects it before allocating the root. This is not a claim that the actual pinned binary has an unsafe compile setting.

3. **[P1] High — Table names did not prove the approved schema.**
   - Impact: removing a metadata uniqueness constraint was accepted despite changing the bookkeeping contract.
   - Path: `src/user-raycast-cache.ts:222`.
   - Status: creation and admission reuse the same exact schema definitions. Actual temporary-database tampering produced assertion-level RED in `schema-red-return.json`; final checks reject it and preserve bytes.

4. **[P2] Medium — Malformed bookkeeping escaped as a raw parse error.**
   - Impact: invalid metadata lacked the required owner-review outcome and exposed parse details instead of a controlled diagnosis.
   - Path: `src/user-raycast-cache.ts:333`.
   - Status: malformed JSON now reports `Cache Needs Owner`. RED is recorded in `invalid-json-red-return.json`; final checks verify no return or data mutation.

## Fresh Verification

Exact packaged Node: **24.20.0**, SQLite **3.53.4**. Runtime SHA-256: `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

```sh
node /tmp/tockteam-cache-implementation-20261005-WNiWql.noindex/run.mjs final-reviewed-native-slice \
  tests/user-raycast-durable-cache.test.ts tests/user-raycast-cache.test.ts \
  tests/user-raycast-storage.test.ts tests/user-raycast-install.test.ts \
  tests/user-raycast-action-aliases.test.ts tests/user-raycast-environment.test.ts \
  tests/user-raycast-launch.test.ts
pnpm exec tsc --noEmit
git diff --check -- src/user-raycast-cache.ts src/user-raycast-child.ts \
  src/user-raycast-manager.ts src/user-raycast-storage.ts \
  tests/user-raycast-durable-cache.test.ts tests/user-raycast-storage.test.ts
```

The wrapper verifies and launches the exact packaged binary. **117 passed; 0 failed, cancelled, skipped or pending.** Typecheck and scoped diff checks returned zero. Public API bundle externals remain exactly `node:crypto`, `node:http`, `react`; SQLite stays private to the child/backend.

Additional checks cover separate live/previous/work reserves, full-work-reserve gets without safety rotation, cleanup proof across SQL rollback, one 64-file cleanup batch and explicit retry, namespace/custom isolation, masks, two-process serialization, stale-hit recheck, unreceipted empty-candidate preservation and subscriber exceptions. Every writing connection verifies the reviewed settings and disabled unsafe modes. Near-limit approved ancestry and worst-identity encoding fit the 32 KiB root receipt in the tested fixture.

Two real native COMMIT interruptions observed the actual hot-journal header without manufacturing bytes or changing spill mode. Read-only APIs return `Cache Needs Recovery` without changing the files. Recovery before durable touch or explicit mutation removes the known journal; the backend then returns `Cache Needs Owner`, preserves payload/allocation bytes and never recreates or adopts that journal. No callbacks occur. Whole-call native contention measured **307.598 ms**; 250 ms remains a per-native-wait setting, not an API deadline.

Final custody verified **2,530 protected file/directory tuples unchanged**, including peer UI/artifacts, frozen plans and prior reports. HEAD remains `41bee1024197498ee72003fc43717959c2c72b22`; index is empty. Across the implementation harness, **378 recorded process groups and 23 wrapper PIDs** were verified absent; no remaining owned processes.

```text
/tmp/tockteam-cache-implementation-20261005-WNiWql.noindex/final-reviewed-native-slice-return.json
/tmp/tockteam-cache-implementation-20261005-WNiWql.noindex/final-native-source-return.json
```

Two fixture/proof mistakes were corrected separately, not counted as bugs: an earlier command used the wrong alias-test filename; and the ancestry fixture incorrectly assumed its full receipt must overflow. The final wrapper rejects missing paths and the final receipt check measures actual/worst encoding.

## Remaining Gates — Not Additional Findings

LRU eviction is intentionally not implemented in this slice: capacity pressure rejects rather than silently discarding data. Complete quota/counter/metadata/page-failure coverage, the remaining native publication/crash-phase matrix, coordinated packaged/installed checks and broader SDK acceptance remain open. The first-party native fixtures and prior exact-runtime safety checks do not establish arbitrary-crash availability, protection against trusted same-user races, an OS sandbox, other-platform acceptance or release readiness. Keep the Cache tracking gates open; no restart/release recommendation follows from this report.

**Overall Verdict: Needs Attention for Full Cache Acceptance.** The larger-value path passes its scoped checks, but the remaining gates above are not complete.
