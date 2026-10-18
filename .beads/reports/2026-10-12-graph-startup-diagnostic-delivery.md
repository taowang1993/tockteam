# Graph Startup Diagnostic Delivery

## Result

**The native startup diagnostic did not run.** The single delivered command exited during Parent preflight, before any socket request, process census, logging utility, helper prepare, or target release. TockTeam was not launched.

The required control-context check failed. A subsequent source-only environment inspection confirmed that this Parent chat does not advertise `PI_GUARDED_SYSTEM`; the two pinned hook-source patterns do exist. No capability contents were borrowed or read, and no replacement owner, reload, endpoint, fallback launcher, or second invocation was used.

The native prepare allowance was **not consumed**: no prepare send exists. Nevertheless this result grants no corrected invocation or new clock. Existing `.7`/`.10` allowances and frozen evidence remain unchanged; `.12` remains blocked pending an explicit execution decision in the existing approved context. The original macOS `SIGABRT` cause remains unconfirmed.

## Confirmed Diagnostic Findings

**Total confirmed diagnostic-code findings: 3, all fixed in source only.** These concern this new diagnostic, not a confirmed TockTeam bug or explanation of the original OS abort.

1. **P2 — The delivered script joined its final JavaScript line to the input terminator.** Impact: `})();GRAPH_DIAGNOSTIC_12_SOURCE_EOF` was evaluated as JavaScript and caused `ReferenceError` instead of ending the shell input. The previous substring equality and shell syntax checks did not verify the actual standalone terminator. Affected path: `/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/native.sh`. **Fix/verification:** preserved the executed file; created `native-delivery-fixed.sh` with exactly one added newline. The adapted retained stdin-boundary assertion first failed on the executed file, then passed on the new file; its JavaScript is parsed, never executed. The corrected invoker was not run.
2. **P2 — The logging predicate excluded a supported tagged readiness marker.** Impact: a valid marker accepted by the decoder could be filtered out before readiness, preventing the helper check. Affected paths: `/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/diagnostic.cjs` and `observer.test.cjs`. **Fix/verification:** added an exact tagged equality alongside the exact bare equality; predicate-to-decoder regression failed before the fix and passed afterward. Independent peer accepted this source delta only.
3. **P3 — An unfinished live log line was treated as failed subscription readiness.** Impact: correctly receiving a readiness marker alongside part of another event could reject a healthy reader. Affected path: `/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/diagnostic.cjs`. **Fix/verification:** readiness rejects malformed, oversized, or overflowed data, not merely an in-progress line; final unfinished data still marks coverage incomplete. Source/fake-boundary RED/GREEN passed.

## Actual Attempt Evidence

Executed tiny-invoker SHA-256: `d443521cf51593c466d38ae9500f7b415d8abdc344d7f0425047db3f029bb66a`.

Executed shell SHA-256: `b7d793c18dac8a42dfcfc7fea6cf509106f282efb26efe67c958294fe666e87b`.

Observed result: exit `1`; preflight gate `actual current tool injection only`; source runtime return `5.814207999999997` ms; named input read `253051` bytes. `jobId`, `evidencePath`, and `prepareSendAttempt` are null; census sends, observer starts, prepare calls, run calls, and owned job actors are zero. The invocation marker and job CWD remain absent. No native process-tree closure or successful startup is claimed; there was no new helper/observer family to clean up. The emitted final-record hash does not represent a persisted journal.

Sanitized result, failed inputs, source checks, and unexecuted corrected files:

```text
/private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6
```

Corrected shell SHA-256: `b995c6ddd768f5aa714d704d6005505c35b5be950459bbcfc4212596e65bab71`.

Corrected invoker SHA-256: `697480a02fb0f559b6997d13ccdb71d0cf52046cd33cae53004b2a513d7aba30`.

## Source Verification

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/diagnostic-filter.test.cjs /private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/observer.test.cjs

/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node /private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/stdin-boundary-check.cjs /private/tmp/graph-startup-diagnostic-12.noindex-iQgYi6/native-delivery-fixed.sh
```

Result: **16/16 source/fake-boundary tests passed; standalone stdin-boundary assertion and corrected shell/invoker syntax checks passed.** These do not establish native logging readiness, owner liveness/ABI, helper startup, cleanup, or product acceptance.

The six installed helper hashes, G2 proof/test hashes, and frozen `.10` journal SHA-256 `f1992bfb640cbe39b26fb74a2aaf9318c233113ad793f9d7b2f1fae7334945bf` remain unchanged. No user settings, shared outputs, protected source, sessions/history, staging, commits, or pushes were changed.

## Separate Blockers and Unverified Concerns

- Parent lacks the approved injected control context. This environment-blocked gate is **not counted as a confirmed code bug**. A metadata-only question to the existing helper session received no reply within ten minutes; cancellation was requested. Its current capability, owner liveness, and eligibility were not probed or assumed.
- The corrected delivery has not been executed, and no extra OS error evidence was captured. The original `env`/dyld `SIGABRT` remains unexplained.
- The planned reader has bounded 3-second/64-KiB capture and strict matching; missing records would remain inconclusive. Direct utility handles and final known-family absence do not attest independent kernel births or unobserved descendants. Graph has no new build, app, screenshot, publication, acceptance, or custody authority.
