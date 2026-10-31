# Process Ownership Compatibility Review — 63b1

## Scope and result

Read-only review of the nine requested files at `63b1f274df79cb8f02b318a4bf55c293550cc6cd` against baseline `46463044b552bffca25803f39b0f391f91db3a82`. The working tree was clean at review start. **Confirmed product findings: 1 (P2).** The changes replace lifecycle authority and cleanup custody while retaining the public source/build commands and worker contracts described below.

All three review references were applied: code simplification, security and hardening, and performance optimization. No tests, builds, process/PID queries, staging, app/native execution, or probes were run in this review.

## Current source pins

| File | SHA-256 |
| --- | --- |
| `scripts/trusted-raycast-process.mjs` | `1b1bf3722d49a7d6d8c938061ecf9e6dbee7cee0a8abcf0fba0bdafd84631981` |
| `src/user-raycast-process.ts` | `15d942c3676df64e8cd5505592b6b016affbb6de531c38e43819e5bd1b21d1a4` |
| `src/user-raycast-manager.ts` | `dcd0d53bd024e28eba454e9f2036fb01ddd6f61f91989ee50524bd587d704b86` |
| `src/user-raycast-git-source.ts` | `391a14c01c768262ae7f2e78f13e31f73a6636f048fed55f4e07e086a54cc1cb` |
| `src/user-raycast-source-build.ts` | `3ae7172e56c3c863d18124b98f725019eeb44a8c4d10599d252125209765cc38` |
| `src/user-raycast-application-helper.ts` | `47a696be425bea2078fb234e51892d132b63190aad36c231379fff72cf8faf50` |
| `src/user-raycast-clipboard-preparer.ts` | `e03fdf3b2472cfeb21c7e73d44cc0f6347412eeba9040cae2f40644eb3fdca5c` |
| `scripts/user-raycast-applications-build.mjs` | `4c9b583f3fda2874cb767c4357e6e7cbf30200c2f9ea63f89e658fdc58d0d5a4` |
| `scripts/user-raycast-clipboard-build.mjs` | `dceb2d0df2f5d7aa060068040762bce4a97aa4f90191621c45486818dfc3e067` |

## Semantic mapping

| File | Behavior change and compatibility effect | Evidence |
| --- | --- | --- |
| `scripts/trusted-raycast-process.mjs` | Replaces negative-PGID TERM/KILL and post-close signal-zero polling with a WeakMap keyed by the actual `ChildProcess`, actual-close tracking, live-root `child.kill`, bounded metadata censuses, and positive descendant signals only for captured identity/ancestry matches. Failed or ambiguous retirement rejects and retains custody. Adds a one-operation/one-cleanup-closure gate for retryable private roots. | Ownership repair `1c610855`; unknown-birth fence `835816e4`; final child-retirement contract `716c6a73` / `14cd331f`. Current helper pin is independently bound by the retirement-receipts `checks.json`. |
| `src/user-raycast-process.ts` | New typed facade exports the same spawn overload, registration, stop, retirement-read, and cleanup-gate APIs to TypeScript callers. It does not add another owner or process record. | Retirement-receipts `checks.json` pins the current helper and facade; its 15/15 read-only contract regression covers exact object, actual close, successful stop and group proof. |
| `src/user-raycast-manager.ts` | Uses the tracking spawn wrapper for its existing detached command child and calls shared group retirement during existing close handling. Environment, command launch and session behavior are unchanged. | Ownership/caller-migration evidence; retirement-receipts proof distinguishes actual child close from PID state. |
| `src/user-raycast-git-source.ts` | Keeps the fixed public Git URL/local-test exception, restricted Git configuration, file/path/byte checks and extraction rules. Adds tracked detached children, cancellation-to-owner cleanup, a pinned private temp root, and a retained cleanup retry before another fetch can allocate a root. | Process-ownership report's integrated Git/compiler VM cases (6/6) cover cancellation, failed cleanup and later retry. Main shutdown has a separate source-fetch drain/retry branch with five passing fixture cases in that report family. |
| `src/user-raycast-source-build.ts` | Replaces its local npm/SDK tool runner with the retained build-tool owner. Keeps `npm ci --ignore-scripts --no-audit --no-fund`, SDK CLI validation, `node … build -e dev -o …`, output/asset checks, and optional caller-owned lifetime. Workspace-owner equality/currentness checks are added before reading/copying source. | Build-tool-owner report pins this source file and records 70/70 focused owner/build selectors, 12/12 independent checks, and TypeScript exit 0. Those are saved historical results, not rerun here; its report explicitly predates Main integration. |
| `src/user-raycast-application-helper.ts` | Replaces `spawn`'s abort option with an abort race followed by retirement through the retained child owner; keeps request bounds, 5-second timeout, JSON framing, concurrency bound, and fixed helper path. This prevents abort from bypassing observed cleanup. | Process-ownership report's fake-process helper cases and integrated VM; fake numeric signals throw. |
| `src/user-raycast-clipboard-preparer.ts` | Imports spawn/stop from the typed facade; the worker args, detached launch, environment allowlist, framed protocol, quotas, and injected test stop seam remain unchanged. Production uses the shared owner. | Caller-migration and process-ownership reports; clipboard-specific product/native runtime is not established here. |
| `scripts/user-raycast-applications-build.mjs` | Keeps the same fixed first-party Objective-C compiler argv and output publication. Serializes builds, tracks the actual compiler handle, pins its private temp root, retires before publishing/removal, and retains failed cleanup for retry. It does not compile selected extension source. | Integrated compiler/root-guard VM cases in process-ownership report; temporary-root private filesystem cases (7/7) in the same evidence family. |
| `scripts/user-raycast-clipboard-build.mjs` | Keeps the same fixed first-party C++ compiler argv, headers, helper copy, and output publication. Adds the same serialized owner/root guard/retry behavior. It builds the addon but does not load it. | Integrated compiler/root-guard VM cases; no native addon load or runtime acceptance is claimed. |

## Confirmed finding

**P2 — A newly registered child can share a census started before its ownership existed.** In `scripts/trusted-raycast-process.mjs`, `trackOwnedChild` creates and stores the new state at lines 13–20 but does not advance `mutation`; `census()` records that counter at lines 56–67 and shares a pending query when its generation is current at lines 58–63. Therefore a first group stop can consume a census launched before this child was registered. `capture()` can seed a new state’s root and descendants from rows in that snapshot (lines 100–123). Its later saved-member path accepts the same saved PID/UID/birth/PGID/session without requiring current ancestry to the newly registered root (lines 105–107).

Concrete sequence: an earlier detached root has a descendant that changed session/group and remains alive; a census begins while that earlier root and descendant are visible; the root exits and its PID is reused by a newly registered detached child before the census result is consumed. The new child’s first stop may adopt the old root/descendant from the pre-registration result. A subsequent fresh snapshot can still identity-match the old descendant and authorize a positive signal to it, even though it is not a descendant of the new child. This violates the helper’s stated query-generation rule and can direct cleanup at an unrelated process. This was identified by static control-flow review only; no VM or OS run was performed here.

Recommended correction for the owner: advance the census mutation generation exactly once when a new child state is registered, so its first cleanup cannot consume a query started before registration; keep repeated tracking of the same object idempotent. Add a pure mocked regression with a pending old census, prior root PID reuse, a surviving descendant in a different session, and assert that a new census is required before the new child’s first capture/signal.

## Evidence boundaries and residual work

The ownership report records 26/26 focused outer checks plus 17 nested VM cases, a 6/6 integrated mocked VM, two first-party private Node fixtures, and a typecheck pass. Those saved suites do not cover the spawn-during-pending-census generation race described above. The caller-migration report records an unknown-birth regression (12 pass/1 fail before the fix, then 13/13), a 5/5 actual first-party descendant matrix, and a static import migration. The retirement-receipts report records the final helper/facade pins, 15/15 retirement-contract cases, 3/3 observer cases, and 8/8 migrated command cases. These reports explicitly do not establish process confinement, native/app/GUI/provider/installed acceptance, or complete requirement compatibility.

The build-tool-owner report records 70/70 focused selectors and 12/12 independent checks, but its `mainIntegration` field is false for that checkpoint. Later Main shutdown evidence in the process-ownership report covers retained build-owner close and source-fetch retry. No real Raycast SDK install/build or compiler execution is established by this review.

One verification migration remains separate: `tests/user-raycast-source-build.test.ts` still contains `process.kill(pid, 0)` and `process.kill(-pid, 0)` assertions at lines 12–14, called from test bodies. I did not run that selector or query any saved identifier. This is a test-caller migration limitation, not a confirmed regression in the nine product files. The broader caller report states that old numeric-process assertions remain open.

Known algorithm limits, not new defects: censuses are snapshots rather than kernel handles; a descendant can appear or escape between observations; same-user filesystem races remain possible after final pathname checks. Captured same-birth rows with changed/unknown ownership metadata preserve the cleanup fence, favoring safe failure over fresh work. No new SDK command, packaging, protocol, or native-loading behavior was found in these nine files.
