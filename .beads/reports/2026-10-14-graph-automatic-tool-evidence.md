# Graph Automatic Tool Evidence

## Scope and Status

User approved **adding and testing automatic response recording without launching an app or a native check**. Task: `tockteam-nq5v.24.2`. Parent Graph task `tockteam-nq5v.24` remains open.

Implemented and verified a small normal-extension registration function and disposable-file tests. Final focused suite passes **32/32**, with **100% line/branch/function coverage** for the new recorder, plus syntax/focused no-emit/whitespace checks. Bounded independent source rereview found **0 remaining confirmed source findings**. The source-only child task is complete. It is **not loaded into a real child, installed in shared settings, or activated in any old/new native owner**. No real session/transcript/log/capability body was read; no SDK/provider was imported or constructed; no native/status/controller/socket/PID operation, Electron/browser/server launch, capture, packaging, staging, commit or push occurred. Unit-test Node processes finished normally; every fixture deletes only its own disposable directory.

Historical roots, frozen helpers, receipts/clocks, Gallery/screenshots, PIDs `48389`/`8712`, Raycast and unrelated dirty files remain protected. The existing session-binding helper was imported only into tests of **synthetic** SessionManager getters/files, not changed. The previous malformed evidence remains unresolved and untouched. The display needs no resizing for the documented CSS-emulated screenshot method.

New implementation:

```text
/Users/taowang/projects/tockteam/scripts/tocktutor-graph-tool-evidence.mjs
```

New tests:

```text
/Users/taowang/projects/tockteam/tests/tocktutor-graph-tool-evidence.test.ts
```

## What It Records

`registerGraphToolEvidence(pi, { sessionRoot, calls })` registers only normal Pi event handlers; it adds no tools or commands and constructs no SDK. Registration creates no directory, opens no session and starts no process.

The immutable call manifest contains exactly two ordered safety steps: `readiness` / `guarded_bash` / `json-lines`, then `inspect` / `extended_display` / `json-object`. Each has a separately admitted SHA-256 of the exact `JSON.stringify(input)` representation. No model-selected path, filename or command is executed by the recorder. Manifest digests do not supply authorization or a clock; those remain separate admission/approval gates.

The chosen **`tool_result`** hook is awaited at Pi's tool boundary before the result reaches the agent. It observes content, structured details, input/call identity, error status and optional fields. Pi may swallow result-handler errors; therefore recording failure sets sticky state and independently blocks every later tool through an explicit `{ block: true, terminate: true }` return. The hook never replaces text/details, including on failure.

The first approved call creates a **new exclusive** `tool-evidence` directory beside the exact private `own-sessions` root. No existing directory or receipt is adopted, removed, replaced or repaired. Files are owned 0600 single-link regular files, created with exclusive/no-follow flags, written and synced through held descriptors, and checked against their canonical paths. The owning directories stay canonical/owned 0700 with stable device/inode/owner/group/mode. Directory link counts are not immutable identity: APFS changes them when files are created, including legitimate readiness receipts. Regular-file singleton/full-nine-field checks remain intact.

Future receipt destinations, supplied here as a layout only, **not created for a new native run**:

```text
<new-private-root>/tool-evidence/01-readiness.json
<new-private-root>/tool-evidence/02-inspect.json
<new-private-root>/tool-evidence/complete.json
<new-private-root>/tool-evidence/failed.json
```

Each response receipt contains:

- SDK-event source label, safety step and the original defined event fields.
- Explicit `undefinedEventKeys`, preserving the difference between absent fields, `undefined` and `null` without silently dropping them.
- Admission and result-time metadata binding from actual SessionManager ID/file getters, held-FD identity and monotonic observed file size. No session bytes or UUID inferred from a directory/filename.
- Separate validation status. Malformed/error/unsupported/truncated results remain literal when representable; they are saved as **rejected**, never repaired or promoted to a PASS.

The inspection text must be one JSON object and match its structured details. Readiness text must contain nonempty JSON-object lines. This establishes representation consistency, **not the semantic success of native readiness/cleanup**. Unrepresentable data, silent JSON omissions/conversions, excessive size/depth, mismatched calls/inputs, reused IDs and missing/parallel/nested safety calls fail closed rather than producing a truncated accepted copy.

A one-time `complete.json` is emitted at **`agent_settled`**, not low-level `agent_end` which may be followed by recovery. It lists both exclusive response receipts with their SHA/full-nine-field tuples. The completion file itself is held/pinned and checked on repeated settlement. Failure writes a private exclusive marker when storage permits. **Before the snapshot exists**, missing valid completion is independently rejection even if the marker cannot be written. **After the snapshot exists**, a later marker write can fail while all earlier files/hashes remain unchanged. The files then attest only the historical two-response snapshot, never final recorder health or the absence of later failures. The persisted manifest explicitly declares `scope: "two-tool-response-snapshot-only"`, `finalRecorderHealth: "not-attested"`, `laterFailuresAbsent: "not-attested"` and `permitsFurtherTools: false`. Later tools cannot revive the finalized or failed recorder; those explicit blocks do not become a durable final-health witness.

## Required Future Acceptance

A parent must independently require **all** of the following before considering a future actor stage. The files-only predicate in item 3 verifies **a historical response snapshot only**, not final recorder health:

1. The new reviewed normal child definition/profile really loaded this recorder and the unchanged metadata/provider hooks in the admitted order; no unrelated transformation/silent fallback is admitted.
2. Exactly the approved two calls and actual SessionManager binding, with both recorded responses accepted and semantically checked against the fresh safety grant.
3. For snapshot acceptance only: a valid `complete.json`, **no `failed.json`**, exact independently checked manifest/source/receipt SHA and full-nine-field identities, canonical/private singleton custody and no unexplained changes. The absence of a best-effort failure marker proves **nothing about final health or later failures**. A known in-memory failure must still stop work. Do not promote a verifiable historical snapshot into a final healthy-run PASS when no independent final-health/closure evidence exists.
4. Separate final health/closure evidence and the remaining image/configuration/topology/progress/whole-host-and-broker/cleanup gates, followed by separate permission for Graph app work. This recorder does not supply that final-health witness or waive any such gate.

The hook observes the SDK result **at its position in extension order**. Earlier handlers could transform it; review/admit load order before use. It is not original OS bytes, actual loaded-image/kernel ownership, atomic configuration consumption, native closure proof or an OS security boundary against hostile same-user code. A permission guard and the extended-display safety mechanisms remain separate. No real owner/profile has been prepared or activated in this task.

## Verification

Five actual test-first RED → GREEN checkpoints:

1. No response receipt existed with the empty registration function → exact event/content/details saved independently of a malformed assistant-final copy.
2. Reusing one call ID across safety steps was incorrectly admitted → rejected before the second tool executes.
3. Hidden/symbol/accessor fields could silently disappear from a JSON representation → rejected without creating misleading accepted evidence.
4. A changed completion file was not detected on repeated settlement → full-nine-field completion pin detects it without overwriting the changed file.
5. Source review found that a later failure-marker creation error could leave an earlier snapshot verifiable and be mistaken for final-health acceptance → a synthetic post-completion `ENOSPC` fixture demonstrates that exact persisted state, later tools still block, historical files remain unchanged, and explicit machine-readable snapshot limits refuse any final-health/absence-of-later-failures/new-tool-permission claim.

The broader matrix covers literal invalid/error/empty/image/truncated/mismatched results, JSON-lines boundaries, Unicode/signatures/optional fields, size/depth/non-JSON data, missing/parallel/nested/duplicate/wrong-input calls, existing/symlink destinations, partial write/sync failures and descriptor closure, session rotation/alias/hard-link/replacement/truncation, directory/receipt changes, monotonic append, completion/shutdown and immutable manifests. All data is synthetic. The access-time-only test pin ordering was corrected; it was a fixture assertion issue, not a runtime product finding.

Final fresh focused result after the review correction: **32 passed, 0 failed, 0 skipped** (23 recorder tests + 9 unchanged session-binding tests). The new post-completion marker-failure regression failed RED for the missing narrow contract, then passed GREEN after the explicit historical-snapshot fields/contract were added. The preceding pre-correction 31-test run also passed but is not substituted for this final result. New recorder coverage: **100% lines, branches and functions**. Syntax and focused strict no-emit TypeScript fixture checks pass; whitespace diagnostics are absent and Git index is empty. The TypeScript 6 command requires `--ignoreConfig` for explicit file entry points; the first attempt's TS5112 was corrected without changing repository configuration.

Exact verification commands (following the preserved hygienic prelaunch gate; no HOME override, compile cache disabled):

```bash
set -e
checker=/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-openssl-startup.noindex-Ar5P6m/prelaunch-config-check.pl
pin=$(/usr/bin/shasum -a 256 "$checker")
test "${pin%% *}" = 0ff4ebed50e338196727e51e0349a793a2aa2a2d6de9da722617cec2c7f4d4fc
unset PERL5OPT PERL5LIB PERLLIB PERL_LOCAL_LIB_ROOT PERL_MB_OPT PERL_MM_OPT DYLD_INSERT_LIBRARIES DYLD_LIBRARY_PATH DYLD_FRAMEWORK_PATH DYLD_FALLBACK_LIBRARY_PATH DYLD_FALLBACK_FRAMEWORK_PATH DYLD_ROOT_PATH DYLD_IMAGE_SUFFIX DYLD_FORCE_FLAT_NAMESPACE DYLD_VERSIONED_LIBRARY_PATH DYLD_VERSIONED_FRAMEWORK_PATH NODE_OPTIONS NODE_PATH NODE_CHANNEL_FD NODE_CHANNEL_SERIALIZATION_MODE
export NODE_DISABLE_COMPILE_CACHE=1
/usr/bin/perl -T "$checker"
node=/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node
"$node" --check scripts/tocktutor-graph-tool-evidence.mjs
"$node" --test --experimental-test-coverage \
  --test-coverage-include=scripts/tocktutor-graph-tool-evidence.mjs \
  tests/tocktutor-graph-tool-evidence.test.ts tests/tocktutor-graph-session-binding.test.ts
"$node" node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false \
  --allowJs --checkJs false --target ES2024 --module NodeNext --moduleResolution NodeNext \
  --types node --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck \
  tests/tocktutor-graph-tool-evidence.test.ts
```

The JS implementation is covered by syntax/runtime tests; `--checkJs false` is not a claim of static JS checking. No broad product build, emitting typecheck, installer, Electron smoke or real SDK/native integration was run. They are outside this source-only approval and can rewrite externally owned paths or start an app. No new dependency was added.

## Source and Review Boundaries

Current installed Pi 1.2.0 docs, examples and source were read as text, not imported. `agent-session.js`'s `_afterToolCall` awaits `runner.emitToolResult`; `runner.js` composes result handlers and reports/swallow errors; declarations include the normal `tool_call`, `tool_result`, `agent_settled` and shutdown APIs. Current source is not historical mapped-image attestation. CodeGraph's local index is stale and did not resolve this untracked helper; no sync/rebuild was run, and current literal source was used instead.

Parent review applied the review skill's **all three** simplification, security/hardening and performance references. Standard library plus the existing bodyless inspector keeps this isolated from product UI/DSH/Raycast. No generic logging framework, raw SDK wrapper, replay facility, timer/watcher, model-copy repair, new tool registration or auto-launch/auto-retry was added.

## Source Review Findings

Total confirmed source findings: **1 P2 persisted-evidence/acceptance-contract finding; 0 confirmed native/runtime/product bugs**.

1. **P2 — Marker absence after an earlier snapshot could be mistaken for final recorder health.** Impact: after both responses and `complete.json` existed, a later denied tool could set sticky failure while creation of `failed.json` failed with `ENOSPC`/`EACCES`; unchanged snapshot/receipt SHA and full-nine-field metadata could still agree. Affected paths: the new recorder's failure/finalization contract and this report's original item 3. Fix/verification status: **resolved at source/contract level; final 32-test suite and bounded source rereview passed**. Files now explicitly attest only a historical two-response snapshot, not final health, absence of later failures or further tool permission. No failure/permission check was removed; future stages still require independent final-health/closure evidence. The synthetic storage-failure-after-completion regression exercises this exact case without altering/deleting completed evidence.

Reviewer `01a11737` read the new tests/implementation, unchanged metadata helper, this report and the mandatory review skill/references as source only. It identified the one issue above and no additional high-conviction source or mandatory structural findings; no tests/imports/SDK/native/session/log/root/PID/controller operation or writes were performed by the reviewer. Parent's checks are not independently executed runtime proof. Rereview of the same four authorized files found **0 remaining confirmed source findings** and confirms resolution only under the explicit historical-snapshot contract: it does not make marker writes reliable, prove final health or waive the separate final-health/closure gate. All three review-reference perspectives were reapplied. The reviewer did not independently execute the 32 checks or verify coverage/typecheck/whitespace/index. Passing mock-event/file tests do not establish actual host loading or runtime acceptance.

Final implementation SHA-256: `eaeba5182e2dbf9cafcd3e11e3a923c96448846522565dcb7747cad9216ef7c2`.

Final tests SHA-256: `56958fec6f3bcc423984e57e75420724dad49bf52dff6844698527994cc47bd6`.

## Next Step

This source-only recording implementation is complete on its own; the parent Graph task is not. **Separately approve preparation/admission and one genuinely fresh bounded safety check before any owner launch.** Old roots and consumed clocks are not reusable. Actual Graph verification and four screenshots remain pending and require their separate stage authority after all safety gates pass.
