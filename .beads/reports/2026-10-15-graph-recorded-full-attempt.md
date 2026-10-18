# Graph Recording Fix and Fresh Attempt

## Result

**Automatic recording is fixed and verified. Graph verification remains incomplete; none of the four screenshots was taken or published.** The one fresh attempt stopped before RUN or an app launch because its original startup window expired during the review handoff. The newly prepared inert worker was stopped through its normal owner, and its complete original cleanup receipt was independently checked.

Task `tockteam-nq5v.24.4` covers the completed recording fix. Parent task `tockteam-nq5v.24` remains open. No additional attempt, deadline extension, staging, commit, push, or Gallery change is authorized by this report.

## Confirmed Findings

**Total: 2 confirmed evidence-preservation findings, both fixed; 0 confirmed Graph product bugs from this fresh attempt.** The timing blocker below is a stopped verification gate, not a newly established Graph product defect.

1. **[P2] The full Graph phase could not preserve original Stage 0 results while continuing.** The former full-phase profile did not load the strict safety recorder, whose two-call contract intentionally blocks later tools. Impact: a supervisor's copied answer was the only available inspection envelope in the previous attempt. Affected paths: `scripts/tocktutor-graph-tool-evidence.mjs`, its test, and the run-specific profile wiring. Fix: an explicit `registerGraphRunToolEvidence` mode saves the original two responses before the supervisor hold, then records later direct guarded-tool responses. The strict default remains unchanged. Verification: focused tests, bounded source review, and this fresh attempt's actual readiness/inspection/preparation/stop receipts pass. The historical malformed-answer cause remains unknown; no old result was repaired.

2. **[P2] A later recording failure discarded cleanup and outstanding parallel responses.** Impact: cleanup could proceed but its original response, or an already-admitted parallel peer, was lost. Affected paths: `scripts/tocktutor-graph-tool-evidence.mjs` and `tests/tocktutor-graph-tool-evidence.test.ts`. Fix: failure remains permanent for new work, but correlated safe cleanup/status and previously admitted results remain recordable; sequence reservation prevents retrying partial destinations. Historical evidence is not re-blessed. Verification: the two requested regressions failed before the fix and pass afterward; a historical-tamper/standalone-cleanup regression also passes. Native failed-recorder/parallel failure paths were not deliberately induced in this attempt.

## Fresh Checks

After the pinned environment hygiene and inert Perl OpenSSL check:

```sh
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test --experimental-test-coverage --test-coverage-include='scripts/tocktutor-graph-tool-evidence.mjs' tests/tocktutor-graph-tool-evidence.test.ts tests/tocktutor-graph-session-binding.test.ts
```

Result: **43/43 passed, no skips; recorder line/branch/function coverage 100% each.** This command was rerun after the attempt ended.

```sh
/opt/homebrew/Cellar/node@24/24.21.0_2/bin/node node_modules/typescript/bin/tsc --ignoreConfig --noEmit --incremental false --allowJs --checkJs false --target ES2024 --module NodeNext --moduleResolution NodeNext --types node --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck tests/tocktutor-graph-tool-evidence.test.ts
```

Strict no-emit and syntax checks pass. The two owned files produced no whitespace diagnostics. A broader diff check still reports pre-existing trailing whitespace in externally owned `route.tsx:6917`; it was not changed.

Supporting entry/readiness/handoff/copy/query/artifact checks: 119 passed, one opt-in Playwright case skipped. That real installed Playwright CDP failure-path case was separately enabled and passed 1/1. No installed smoke, broad product test-suite green claim, or Graph UI acceptance follows from these checks. The previously environment-blocked contrast test was not rerun.

Independent source rereviews reported zero remaining material findings for the final two code files and the nine new profile/compiler files. They did not perform runtime or custody checks. Parent applied the simplification, security, and performance review references and separately verified 73 full-nine-field/SHA inputs, 692 inventory entries, current Graph/main/client/fixture agreement, and 2,891 protected repository paths before execution. A single normal public definition GET matched all 15 requested fields and the complete prompt; absent separate API wrapper fields were not invented.

## Actual Attempt and Timing Blocker

- New native run: `bd9f3622-7627-4f91-87d3-c97e73339393`.
- Genuine SessionManager session: `01a13d58-d54b-754a-8032-dc830c086762`; new owner PID `26398`. Neither the routing directory nor native run ID substitutes for that session identity.
- Original conservative Parent clock: `1792030534846`, deadline `1792031734846`; unchanged.
- Stage 0: the automatically saved original readiness event actually contains `structuredContent.exit_code: 0`, `truncated: false`, and complete matching positive JSON. The inspection's complete literal JSON equals its original `details`; the inspector's recorded cleanup reports stopped with no remaining actors. No outer brace or native field was synthesized.
- Separate Stage 1 release prepared job `7f282b11-87bf-4c0e-9028-6941e84cad0e`, original start `1792030942845` (02:22:22.845Z), original deadline `1792031242845`. Original source/digest, sealed packet, owner/root/worker tuples and observed native relationships were admitted from actual receipt 03.
- The conservative 60-second handoff deadline was therefore `1792031002845` (02:23:22.845Z). The unchanged gate additionally requires 15 seconds of remaining headroom. Parent's saved prepared-receipt admission is timestamped **02:23:41.495Z**, already after that original handoff deadline. The exact assertion then refused with `Insufficient original prelaunch headroom` at `prepare-release-source.mjs:79`. No exact assertion timestamp or unmeasured breakdown of model/tool/relay delay is claimed.
- Parent replied STOP once to supervisor request `1fe093ec-f072-4677-b3fa-55367ae0cc83`, authorizing only the same newly owned job's normal stop. No RUN, status refresh, replacement prepare, app, browser, or capture was released.
- Original receipt 04 reports `phase: "failed"`, `error: "Owned job explicitly stopped"`; this is cancellation, not target success. Its lifetime preserves the original start/deadline, owner/revisions and root/group. Recorded PIDs `26997` and `26999`, births/native observations, explicit `observationsTruncated: false`, `stopped: true`, and `remaining: []` were independently checked against preparation. Normal managed completion was delivered at 02:24:34.519Z.

The original four tool-result files and historical two-response snapshot remain unchanged. Their validation records evidence format/binding, not job success or final recorder health. The new capture plan declares four names, but their files, app/proof, launch-intent, READY, and release-input leaves are absent. No saved session/log bodies were manually read, and the connect-only proof never ran.

## Custody and Limits

Final custody found no unattributed changes. The separately active Raycast owner announced and changed only `src/user-raycast-contract.ts` and added `tests/user-raycast-application-lookup-contract.test.ts` in this interval; these are explicitly attributed, not claimed unchanged or touched by Graph. All other protected paths and HEAD/index metadata match. This new report is a subsequent owned addition. Product/UI/shared generated files, old roots/receipts/clocks, frozen helpers, prior screenshots/Gallery, and protected PIDs were not modified or controlled by Graph. The native/display reservation was explicitly returned to the Raycast owner after receipt verification, without transferring any actor or execution authority.

Historical mapped images, atomic later configuration consumption, final recorder health, and whole-owner/broker/host closure remain **unknown**. Receipt cleanup covers the named observed actors under the existing non-hostile/sampling/second-precision/PID-race limits; normal managed completion does not widen it. The approved `network*` class remains broad; the owned-127/CDP restriction is task behavior, not kernel-only network confinement. Historical contrast of 4.497629938189608:1 and the final-query timeout were not reverified or resolved. Human visual acceptance remains pending.

The Parent-only saved error-stack transcription had one incorrect stack-frame label corrected to match the original tool output; no native receipt, source gate, clock, or failed output was repaired. Local text copies use a terminal LF for framing.

Private evidence and independent admission:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-full-recording.noindex-Qu1YIf/tool-evidence
```

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-full-recording.noindex-Qu1YIf/cleanup-and-custody-admission.json
```

The fresh app-data candidate remains unused and preserved:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-desktop-recorded.noindex-5CS2wF
```

A future attempt needs a separately admitted faster handoff and fresh authority. Do not revive this completed owner, reuse its snapshots, extend a clock, or weaken a check to obtain screenshots.
