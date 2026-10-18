# Graph Capture Timing and Blocker

## Result

**The timing fix passed source checks, but the single authorized fresh attempt failed before Electron opened. No screenshots or live Graph acceptance were produced.** The protected job driver could not load `libuv` and exited with `SIGABRT` during preparation. Subsequently, the executor confirmed that its original submitted policy was **not** the exact approved policy. This is our execution/setup error, not proof of a Graph defect. Its causal relationship to the library denial remains unestablished. The owned cleanup receipt reports `stopped: true` and `remaining: []`. No retry was made.

`tockteam-nq5v.5` and the Graph epic remain unfinished. Previous attempts, receipts, screenshots, Gallery entries, Git index, and user-owned changes were not replaced. No staging, commit, push, or installed smoke occurred.

## Confirmed Findings

**Total confirmed findings: 2 — 1 unresolved operational finding and 1 fixed source finding.** The approved source/policy artifacts had no remaining material findings; that does not validate the different actual invocation. The environment observation and unresolved digest gap are kept separate, not counted as additional product bugs.

1. **High — The submitted launch policy was not the exact approved policy.** The executor confirmed from its visible original PREPARE call that it already used `libngtcp2/1.22.1` rather than the approved `1.25.0_1` and lacked the approved `libnghttp3` read literal. The saved current-call copy also differs from the frozen policy. Affected path: the native `guarded_job.prepare` invocation, represented by `actual-prepare-call.json` in the private attempt root. Impact: the reviewed permissions no longer described the actual supplied settings, so the one preparation cannot count as valid execution of the approved packet. No target or app was released, and cleanup completed. **Unfixed:** exact parameter delivery must be corrected and reviewed before any newly approved attempt. **Verification:** the executor acknowledged the original-call deviation; Parent compared the qualified saved copy against the frozen packet. That saved copy is not validated against the returned runtime digest, so its complete byte-level fidelity and the cause of the library denial are not asserted.

2. **Medium — The readiness check could inspect an empty file before the writer finished.** With simultaneous worker start and readiness polling, creation of the final `handoff-ready.json` leaf was visible before its JSON contents. This could abort an otherwise valid attempt, although it failed closed without opening the app. Affected paths: `scripts/tocktutor-graph-capture-handoff.mjs` (producer) and the reviewed run-specific poll source (consumer). **Fixed in the consumer:** never read or admit an empty candidate; preserve its six-field identity while waiting; reject disappearance, replacement, aliases, changed permissions, or links; retain terminal nonempty nine-field/no-follow failures. The original clocks and readiness witness are never renewed. **Verified:** the actual old poll failed the controlled empty-then-complete case; the final poll passed all 12 controlled cases on both normal Node and the pinned private Node. Independent source review applied correctness/security, simplification, and performance/bounds references. The reviewer did not run tests or native APIs.

## Timing Change and Source Verification

- `scripts/tocktutor-graph-capture-handoff.mjs` supports worker readiness before any app exists, then binds only the exact new launch call/result followed by the next same-ID status call/result.
- The held session FD, initial EOF watermark, finite byte/record/time caps, private input checks, worker identity, exact request, runner revision, placement checks, and original 420000/540000 ms app clocks remain enforced.
- The original 60000 ms reader, 20000 ms readiness poll, 5000 ms freshness gate, 300000 ms job budget, and 150000 ms required remaining job reserve were not extended or reset.
- G2 and its tests were unchanged. A planned parallel run/poll would have used supported `guarded_job.run` plus **intrinsic `functions.guarded_bash`**, not builtin Bash. That superseded only the stale descriptive wording in the frozen packet. The parallel run/poll was never executed.
- Added reusable `scripts/check-graph-ready-publication.mjs`. Run-specific source and metadata-path literals are supplied as inputs. It executes the actual poll source only after substituting isolated fake metadata paths, never reads a real session log, and stops/verifies its detached fixture process groups.
- Focused suite: **51/51 on normal Node and 51/51 on the pinned private Node.**
- Publication fixtures: **12/12 on both runtimes.** These are source-only metadata fixtures, not native, browser, app, or screenshot proof.
- Syntax and scoped whitespace checks passed. Earlier Workbench checks are not substituted for live-app acceptance.

Focused command (with the already pinned Playwright locator supplied through `TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE`):

```bash
node --test tests/tocktutor-graph-capture-handoff.test.ts \
  tests/tocktutor-capture-artifact.test.ts \
  tests/tocktutor-graph-queries-proof.test.ts
```

The publication fixture command was:

```bash
node scripts/check-graph-ready-publication.mjs \
  --source "$C/ready-poll-source-final.txt" \
  --sha256 15ad927f88e56f3924546561795af0db1f19879f7f494f1d314422dd43793f81 \
  --attempt-root "$C" --session-id "$SESSION_ID" --session-file "$QUALIFIED_OWN_SESSION_PATH"
```

`C`, the session ID, and the qualified path were the reviewed attempt inputs; the harness replaced them with disposable fixture paths before executing the source. The same 12-case command against the old `4f934217…` source failed only Empty Then Complete. No production poll was executed.

## Actual Single Attempt

The native-and-worker owner was `01a13792-99c4-718f-9f75-33460b62d51c`. `.10` was source reviewer only. A final Parent data-only revalidation preceded release of **one prepare only**; run, app launch, status, CDP, capture, and publication were never released.

Actual supported API metadata:

- Job ID: `570339a5-379f-4413-ad3f-c7be7f9da6a4`; phase: `failed`.
- Owner PID: `48389`; recorded root PID/group: `58391`.
- Root birth: `Wed Oct 14 09:23:38 2026`; recorded parent: `48389`.
- Original start: `2026-10-14T01:23:38.365Z`; original deadline: `2026-10-14T01:28:38.365Z`.
- Finished: `2026-10-14T01:23:39.067Z`, 702 ms after start. The 300000 ms budget was not reset.
- Startup exit: phase `preparing`, code `null`, signal `SIGABRT`.
- Error: the driver could not load `/opt/homebrew/opt/libuv/lib/libuv.1.dylib`; both that name and `/opt/homebrew/Cellar/libuv/1.53.0/lib/libuv.1.dylib` were reported blocked by the sandbox.
- All four returned loaded revisions matched the reviewed revisions.
- Cleanup: `stopped: true`, recorded PID `[58391]`, observations not truncated, `remaining: []`. One owned stop was issued; there was no retry or alternate route.
- No successful snapshot ID, complete worker/owner tuple, target/grant-root metadata, or remaining-budget field was returned. Missing fields were not inferred.

The actual returned command digest was `a8e4b0a3acbbba5632a56c6eae4f82dcf5845bd9aaad2f693f9f45a7cff09585`, not the reviewed `da18f77c2d0faebc3c7f686842601d80f78bb682d75d3917ac053234631d6bc0`. **The full cause of this difference remains unestablished.** An offline pure-planner check reproduced the reviewed digest, but the executor-supplied current-call copy yielded `33f092cb119ed41c2984aa9083be6e289aa426e86fe219ed03d2be1edd26f4c6`, not the returned runtime digest. The executor confirmed two policy deviations in its visible original invocation and withdrew its earlier exact-submission claim. This establishes an operational deviation, but not complete saved-copy fidelity or the cause of the library denial. No further native/API/log probe or execution was performed.

## Saved Evidence

Fresh attempt root:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-screenshots-21.noindex-HHfTBT/attempt-timed.noindex-RaV2xo
```

Actual failed prepare receipt, SHA-256 `4f90b3b99b1ed9fe450217f9d76d3d68ba7252152e94d097bb5dfca009917395`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-screenshots-21.noindex-HHfTBT/attempt-timed.noindex-RaV2xo/controller-job-prepare.json
```

Parent result receipt, SHA-256 `9acf38af432746b13e9b9f01372b760c0795480d52322bd5be18f1d14cd9343c`:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-screenshots-21.noindex-HHfTBT/attempt-timed.noindex-RaV2xo/attempt-result.json
```

Actual owned stop receipt, SHA-256 `4f90b3b99b1ed9fe450217f9d76d3d68ba7252152e94d097bb5dfca009917395` (same terminal public response as preparation):

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-screenshots-21.noindex-HHfTBT/attempt-timed.noindex-RaV2xo/controller-job-stop.json
```

Executor-supplied current-call copy, SHA-256 `109df33bba5c4058ad64128b21758bd67eb5da8c58ea4fb2444ba159cb272be3`. Preserve this as supplied evidence, **not a runtime-digest-validated exact copy**:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-screenshots-21.noindex-HHfTBT/attempt-timed.noindex-RaV2xo/actual-prepare-call.json
```

These are fresh private receipts, not reused cleanup or launch evidence from earlier attempts. Parent verified the failed/stop receipts' no-follow singleton files/SHA, returned lifetime/revisions/cleanup, and absence of app intent, readiness/result/status/plan files, app-root marker, Playwright artifacts, four PNGs, and query proof. The executor subsequently confirmed two policy deviations from the visible original call in an ordinary message. The final comparison used saved data and the pure planner only; it did not read session-log contents or issue another native probe.

## Remaining Blockers and Acceptance

- **Confirmed operational blocker:** the original submitted policy differed from the approved packet. Do not repeat the earlier exact-submission claim. Parameter delivery requires correction before any newly approved attempt.
- **Environment observation:** the protected driver was unable to load its required library. Resolving this needs a separately authorized setup investigation, not weaker G2, raw Electron launch, broader unreviewed permissions, or replay of the failed attempt.
- **Unresolved concern:** the returned, reviewed, and saved-copy-derived command digests differ. Original-call policy deviation is confirmed, but the complete digest discrepancy and its relationship to the library denial remain unresolved.
- There was no worker run, readiness poll, app intent/clock, Electron launch, status poll, CDP connection, real Graph interaction, screenshot, publication, or six-plus-one live G2 proof.
- All four requested screenshots and user visual acceptance remain pending. The single-attempt authorization is consumed; another attempt requires new approval and fresh reviewed inputs, identities, and clocks. No further execution is currently authorized.
