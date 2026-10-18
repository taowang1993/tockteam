# Privacy-Safe Log Reader Error Check .14

## Result

**The one approved check ran and stopped, but it did not produce an error explanation. Graph remains blocked and incomplete. TockTeam stayed closed.**

The observed `/usr/bin/log` child emitted **0 stdout bytes and 32 stderr bytes**, then exited and closed with code `64`, no signal, after about 7 ms. The complete observed stderr stream was eligible for the fixed safe-message check, but matched none of its six reviewed literal messages. Its text was discarded; category and explanation are `null`. The final failure is `no exact privacy-safe log-reader error category captured`.

This establishes that this run's counted bytes came from the utility's stderr, not decoded OS-log events. **It does not establish sandbox, permission, format, timeout, resource, or root-privilege cause.** Unknown does not mean safe or sensitive; the filter simply cannot describe this message. The original `.10` env/dyld abort was not reproduced or diagnosed.

The `.14` invocation is spent. There was no retry or follow-up native action. No helper preparation, target release, logger marker, crash scan, app, browser, build, capture, publication, or custody transfer occurred. Zero job-control sends and two fixed census sends were recorded. No unused historical prepare allowance authorizes another attempt.

## Delivery and Source Checks

The existing original helper chat `01a12b4d` executed one exact hash-bound command via `guarded_bash(timeout125)`. Fresh admission observed reader `64197` → shell `64193` → original owner `38277`, parent `1212`, group `38277`. Source/revision, current injected capability, header, and route predicates passed. They are not kernel executable/version, owner ABI, birth continuity, or complete isolation proof.

The new reader-only source reuses frozen `.13` admission, transport, evidence, clock, and recorded-family closure helpers. Its transport rejects everything except exact `{action:'processes'}` before sending. There is no job packet/plan, preparation or release method, job CWD creation, marker utility, or crash scan.

Source tests: **17/17 passed**, including pure literal/privacy boundaries and mocked child lifecycle/authority checks. Shell/JavaScript syntax and the exact standalone stdin boundary passed. Independent source review reported zero outstanding findings in the reviewed scope; it supplied no native authority or runtime acceptance.

**Total confirmed source findings: 1, fixed before invocation. Zero confirmed original startup causes.**

1. **P2 — Late bytes could throw after an unresolved capture was finalized.** Impact: a utility whose cleanup remained unresolved could trigger a finished-capture exception instead of preserving the failure report. Affected paths: `/private/tmp/graph-log-reader-error-14.noindex-uCc0xd/observer.fragment.cjs` and its generated `diagnostic.cjs`. **Fix/verification:** cached results discard late callbacks; the regression reproduced `Capture already finished` (8 passed/1 failed), then all 17 checks passed. This failure mode was not observed natively.

The initial authority RED had an incomplete mock and is not valid regression evidence. A corrected retained-baseline RED demonstrated the missing reader-only transport rejection, followed by GREEN. A temporary expected byte-count mistake in a synthetic literal test was corrected; the earlier native 32-byte count was never used to infer its contents.

Exact source verification command:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-log-reader-error-14.noindex-uCc0xd/{authority.test.cjs,utility-error.test.cjs,observer.test.cjs}
```

Delivery pins: classifier `1894` bytes / `37df8758d3e89174ab1e0aa38b3a37c6527e6af91f17e9595b527dcf6fa126dd`; main `28074` bytes / `3f79b7e87d07f0f33abc892f055f484f76f74f719eed1596775f6691f39a7beb`; shell `28508` bytes / `3bb7e57e1df90bd9462e23a9377c43b3159e3a814cc24c740789866e2642b3cf`; invoker `325` bytes / `20cbce13530595d3300fb0bae3d01e5c9874bf22f66f2702a49999f5fcc5bc98`.

```text
/private/tmp/graph-log-reader-error-14.noindex-uCc0xd/approved-native-command.sh
```

## Cleanup and Timing

Only `/usr/bin/log` PID `64199` was a recorded utility. Its native ChildProcess exit and stream close were observed; it received no signals. Final fixed census showed recorded numeric PID `64199`, intended detached group `64199`, and known recursive family absent (1 PID/1 group). `cleanupUnresolved:false` and `unsafeOwnership:false` apply only to those predicates.

The child exited before the optional live association census, so its live parent/group were not independently verified. Spawn-intent group, numeric absence, and pipe closure do not attest kernel births, unobserved rapid descendants, hostile-code confinement, or OS-hard survival.

One original clock, no reset: raw journal flush `251.834417` ms; runtime-observed final-record flush `255.770917` ms; return `255.796667` ms. All recorded timing is within the existing 90/110/119/120-second bounds. The outside tool exited `1`; this differs from utility exit `64`, and there was no driver or target exit status.

## Saved Evidence

```text
/private/tmp/graph-log-reader-error-14.noindex-uCc0xd/reader-error-14-712e2d42-9283-4bd6-84a1-3dd3ca80e123.jsonl
```

Separate stable, bounded, no-follow private-file verification found **740196 bytes, 12 records**. Whole-file SHA-256: `831991bbe4b1e5acfaff7943c89999d5493f547066c04e1169a0f2ad76190bea`. Final-record SHA-256: `853d3679009cec8e560e7cd93393fc5c5c9b35cecddfa44614b2d85a3db17585`, matching the native runtime output. The private final record does not attest its own later fsync or caller exit.

Saved-data verification: **4/4 passed, 42.088834 ms**. No helper imports, OS-log queries, process probes, or job controls occurred in those checks. Journal persistence flags describe saved metadata/receipts, **not retention of raw stderr**.

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-log-reader-error-14-evidence.noindex-BrUSmL/verify-saved-result.cjs
```

## Remaining Evidence Gap and Holds

The fixed literal catalog could not interpret this utility error. The discarded message cannot be recovered from the saved result. Another identical filtered check would not add a reason. A meaningful next step needs separately approved, different evidence access—for example, privately bounded retention of only the utility's own error before sensitive details are removed for display. This report grants no such action and no permission widening.

Read-only local manual inspection documents `json` for streaming and seconds as the default timeout unit; it supplies no runtime reason for code `64`. No speculative launcher/policy fix is justified.

Graph build, real-app verification, four screenshots, publication, acceptance, and custody remain held. All `.7/.10/.12/.13` sources, inputs, markers, journals, allowances, and historical custody remain unchanged; executed `.14` artifacts are now frozen too. Six helper source hashes and both G2 proof/test hashes remain unchanged. No user settings, shared source, staged files, commit, push, app, or browser was changed. Before this new report: `161` tracked changed paths, `253` untracked paths, zero staged.
