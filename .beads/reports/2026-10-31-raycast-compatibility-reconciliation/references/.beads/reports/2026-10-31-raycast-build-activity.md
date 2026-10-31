# Build Tool Activity Journal

The Host-only build workspace lease now records tool intent, started PID/group, and stopped or never-started events in exclusive receipts outside the build folder. Each transition syncs its file and directory before returning. A terminal release includes the exact tool summary; it refuses pending/running tools and retires the creator lease. Reopening provides status only, never a tool writer or process authority.

The journal allows at most two sequential install/build tools. Reads bound directory enumeration, reject unrelated or inconsistent receipts, enforce canonical full bytes, private modes, no links and exact workspace/namespace/tool identities, and repeat the complete read. Malformed activity is `unknown`; invalid base custody still throws. Every retained writer checks both its original ownership pair and its exact prior journal before and after appending. A failed sync leaves existing evidence intact and prevents that writer from adopting an unacknowledged receipt.

These are same-account consistency records, not authentication against trusted code running as that account. A missing release file alone is indistinguishable to a fresh reader from a never-released active journal. The old retained lease still rejects that change. A retained release summary whose referenced tool history is missing is inconsistent and becomes `unknown`.

Confirmed findings: **0**. Parent and independent review applied all three review references: simplification, security/hardening and performance. No unresolved confirmed findings remain in this finite slice.

Verification:

- The first public check failed because `readActivity` did not exist; the first implementation passed 12/12 with existing workspace ownership checks.
- Final Parent and independent selections passed **22/22** across the exact five files below. They cover full lifetime/reopening, malformed and valid-looking foreign activity, transition refusal, original base pins, release consistency, bounded enumeration, and file/directory sync failures during intent/start/stop/release.
- No-emit TypeScript and diff whitespace checks passed. Typechecking was performed for this slice before the following tool-owner test was added as its separate RED; that later implementation is not part of this checkpoint.
- The Luna preliminary receipt contains an expectation failure for deletion of an empty release file. Its expectation was clarified as described above; that receipt is preserved unchanged and is not counted as a product bug.

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-build-activity.test.ts tests/user-raycast-build-activity-boundaries.test.ts tests/user-raycast-build-activity-write-failure.test.ts tests/user-raycast-build-workspaces.test.ts tests/user-raycast-build-workspace-ownership.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
git diff --check
```

The focused tests use only fresh private filesystem fixtures and inert child-free journal records. No process probe, spawn, signal, deletion of user roots, actual extension build, app/native/GUI, installed app, provider/account or user-profile operation occurred in this slice. The sync-failure fixture changes built-in exports only inside its isolated test worker and restores them in `finally`.

The journal is not yet used by Main. Its `stopped()` and `release()` calls are caller-proven events; the next owner layer must retain actual newly spawned child handles across bookkeeping errors and call `stopped()` only after existing group cleanup confirms exit. Full outer import/shutdown accounting, recovery admission, measurement/removal and Storage UI remain open. No destructive recovery algorithm is introduced here.

The full 37-group / 131-clause / 3-exclusion macOS plan plus approved extras remains incomplete. The 735.324 ms saved-menu restore gate and native/physical input/fidelity/provider/installed/human gates remain open. Actual desktop verification still requires the supplied extended-display route, which is unavailable in this session. The prior recorder UX requires a fresh build and Electron restart; neither was performed here.

Supporting source pins and unchanged raw receipts are indexed in the adjacent `2026-10-31-raycast-build-activity` directory. Historical ledgers and prior reports remain unchanged.
