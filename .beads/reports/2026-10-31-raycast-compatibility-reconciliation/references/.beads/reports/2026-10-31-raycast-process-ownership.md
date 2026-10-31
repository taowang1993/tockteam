# Raycast Process Ownership and Failed Cleanup

Source commit: `1c610855f43d234eff50c4ef32011c36a4eb02e9`, following the CPU controls-build evidence at `1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e`.

The shared product cleanup previously sent TERM/KILL to `-child.pid`, then probed that numeric group after the root had closed. A reused group could therefore receive another command's signals. The actual public build-tool owner and shared helper reproduced this in an isolated VM before implementation. The repair now retains spawn-time ownership and actual close events, signals roots through their live `ChildProcess` handles, and signals only freshly matched captured descendants by positive PID.

This is a finite source/private-fixture repair. Parent `tockteam-qwzg.10.5.12.2` remains open; verification-caller migration is tracked by `.12.2.1`. The full requirement remains **37 groups, 131 clauses, exactly three exclusions, plus the approved launcher controls**. Neither the requirement audit nor the full goal is complete.

## Result

| Gate | Result | Scope |
| --- | --- | --- |
| Parent focused selection | 26/26 outer checks; 17/17 additional cases inside two isolated VMs | Six exact selectors, concurrency four; zero failures, skips or cancellations |
| Independent integrated VM | 6/6 | Actual frozen Git/compiler/helper/gate/root-guard modules; all filesystem, spawn, census, signal and timer effects mocked |
| Independent private Node fixtures | 2/2 | Actual new first-party root children, cancellation/escalation, actual close and workspace release |
| TypeScript | Exit 0 | Direct staged-Node `tsc --noEmit` |
| Whitespace | Exit 0 | Source diff |
| Independent final review | Zero confirmed blockers | Simplification, security and hardening, and performance references; static review |

The nested VM cases and independent reruns are reported separately rather than added to the outer test count. The two real Node fixtures do not establish actual descendant, native, Desktop, provider, packaged or installed acceptance.

## Ownership and Retry Behavior

`scripts/trusted-raycast-process.mjs` owns a private `WeakMap` keyed by the actual child object. Its typed facade is `src/user-raycast-process.ts`. Product managers, the application helper, clipboard preparer/proof, Git fallback, build tools and both first-party compiler paths register at spawn. Build tools also register injected launches when using the default stop implementation; an injected stop seam owns its own fixture protocol.

The retained root receives signals through `child.kill` only while live. Metadata censuses contain PID, parent PID, PGID, UID, birth time and session metadata, without argv or environment. Descendant authority comes from captured ancestry and matching identity, never group/session equality alone. Darwin's opaque session token is additional corroboration when available; zero is treated as unavailable. Unknown original-group rows and captured descendants with changed metadata preserve the fence. A failed launch with no PID requires an observed error and actual close before it becomes a terminal no-process outcome.

Each census is limited to 2 MiB and 32,768 rows. Captured member history is limited to 4,096 identities. Only an in-flight census can be shared; a query begun before an owned mutation cannot authorize the next phase. A hard 1,000 ms caller deadline rejects cleanup and attempts SIGKILL through the retained query handle. Its singleton slot remains occupied until actual close, preventing replacement queries from accumulating. Even census failure cannot bypass stopping the actual owned root. Successful stop is memoized and never probes retired numeric IDs.

Git and each compiler have one active operation and at most one retained cleanup closure. A subsequent call retries that exact closure before allocating a new root or child. The gate preserves body and cleanup errors, and clears pending custody only after retirement and root removal both succeed. Retirement promises prevent duplicate cleanup attempts within one failed operation. Main aborts and drains an active source fetch, then retries its retained cleanup independently of other resource shutdown.

The new temporary-root guard is registered immediately after creation and pinned before spawning. It checks directory type, private permissions, UID, device, inode, birth time and canonical path. Retirement precedes revalidation/removal. A missing, moved, replaced or uncertain root stays preserved and fenced. Only successful removal sets the idempotent completion bit; later occupants at that retired path are never adopted. A second identity check follows canonical resolution, and removal does not suppress ENOENT errors.

Application-helper cancellation now races an owner-held promise rather than giving `spawn` an `AbortSignal` that could kill the root before observation. Trusted-manager preview/session teardown removes only its own listeners, preserving the cleanup observer.

## Failed Receipts and Corrections

All original receipts are retained unchanged in the adjacent directory; `checks.json` binds 53 artifacts and 19 source-commit paths by byte length and SHA-256.

- Original default-owner RED: two failures, followed by the expanded seven-case RED with two passes/five failures. The initial shell wrapper's readonly-variable error occurred after Node ended and remains historical; it is not a setup-free wrapper success claim.
- Initial implementation: seven VM cases passed. Independent review then found failed-spawn lease retention, an omitted spawn overload and a captured descendant changing group/session. Three public regressions reproduced them: seven passes/three failures, then ten passes after the source corrections.
- Query-owner extension: the first fixture attempt compared arrays across VM prototypes and failed setup assertions. Converting the asserted argument list into the receiving realm preserved its exact ordered contents; the unchanged production source then passed all eleven cases, including query deadline/failed-kill/singleton fencing.
- An existing fake-stop listener check reproduced an extra observer in the injected seam. The source now leaves that seam's protocol with the injected stop; its assertion was retained. All twelve existing fake-owner checks passed afterward.
- Original Git/compiler/application-helper modules produced five intended failures: three unsafe root deletions, fresh work bypassing retained cleanup, and direct spawn cancellation. The final integrated six-case VM uses the actual repaired helper/gate/root guard and covers both failed retry and later successful cleanup before fresh allocation.
- The first root guard incorrectly treated an externally missing root as success and could revisit a later occupant after its own removal. Two real private-filesystem regressions failed alongside five passes; both source corrections now pass all seven checks.
- Main shutdown's missing retained-source retry reproduced two failures alongside three passes; all five pass after the independent shutdown branch was added.

Earlier integration-harness setup attempts and debug logs are also preserved. They are not counted as behavioral RED or acceptance passes. No expected production outcome or existing assertion was relaxed.

## Exact Final Commands

```text
.stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/user-raycast-process-ownership.test.ts \
  tests/user-raycast-owned-temporary.test.ts \
  tests/user-raycast-build-tool-owner.test.ts \
  tests/user-raycast-build-tool-owner-boundaries.test.ts \
  tests/user-raycast-build-tool-owner-regressions.test.ts \
  tests/user-raycast-build-shutdown.test.ts

env -u NODE_OPTIONS -u NODE_PATH -u NODE_COMPILE_CACHE NODE_DISABLE_COMPILE_CACHE=1 \
  .stage/node-runtime/bin/node --test --test-concurrency=4 \
  tests/trusted-raycast-process.test.ts tests/user-raycast-build-tool-process.test.ts

.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit
```

The independent integrated VM uses the seven frozen implementation inputs recorded in `checks.json` and `product-process-integration-updated.test.mjs`. Repository fixtures resolve the current source from their own location; the archived work harnesses retain their original caller-pinned paths as provenance.

Final Parent raw SHA-256: `5a78308936582e962105f923ce470584861ed095e0e8dd05e0521774dbc6f553`. Independent integrated VM raw: `fecac06b8831a44e67284826e8fd7836f06e6b65bfcd4ee93d23cd7950b724dd`. Independent real-Node raw: `2b9ced08ca167c70600c37dad2c6b7ea70418e7db0c71a2df4704450d60a6420`. Staged Node remains 24.20.0, SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`.

## Limits and Remaining Work

Cleanup covers the retained root, captured descendants and absence of its original group. A child that appears between observations, changes group/session and loses its observed parent can escape that evidence. Trusted extensions retain account-level authority; this is not an OS sandbox. Filesystem pathname checks and recursive removal are not atomic against a same-UID actor racing after the final check. Known metadata changes conservatively reduce availability by keeping cleanup pending.

The pre-migration inventory records 80 direct/facade importer files, 101 stop-call lines and 56 raw negative-group/signal-zero lines. It is a pinned mechanical inventory, not a fresh whole-repository safety pass. Older verification callers still require migration and unsafe retired-PID assertions remain excluded. The two prohibited selectors were not run. No saved/fake PID was sent to an OS probe, and no retired native/app handle was reused.

There is no fresh product build, stage refresh, package, application launch or install for this source repair. The controls CPU build remains the prior finite checkpoint. Actual GUI/native verification still requires the supplied guarded display capability; none was used here. The 735.324 ms restoration pause, unused child-bundle initializers, fidelity/provider/installed/human acceptance and full compatibility audit remain open.
