# Graph Handoff Repair and Folder Timestamp Diagnosis

## Scope and Status

User's latest **“Sure”** authorizes the source-only hand-off repair and investigation before another attempt. No SDK lookup/assignment/import/probe, actual review window, guarded job, Electron/Graph app, browser/CDP session, build, installation, capture, or publication was started in this phase.

**The replacement collector passes its focused tests. Graph verification remains incomplete.** Existing stopped runs and clocks remain consumed. No old guard, ledger, verdict, or frozen source was changed. A fresh production hand-off and independent live prepare review are not established by these source checks.

Beads: source repair `tockteam-nq5v.24.17`; actual Graph verification `tockteam-nq5v.24.15` remains blocked.

## Confirmed Findings

Total: **1 confirmed collector bug, fixed; 0 confirmed Graph product bugs.** The separate historical preservation concern remains explicitly unresolved below.

1. **[P1] The Parent Collector Treated Instructions as a File Pin.**
   - **Impact:** Root's extra collector threw `ERR_INVALID_ARG_TYPE` after successful operational Stage 0 admission. Root's subsequent delay exhausted the original approval reserve before the app opened.
   - **Affected path:** The former inline Root collector, replaced by `scripts/tocktutor-graph-stage-0-review.mjs`; regression coverage is in `tests/tocktutor-graph-stage-0-review.test.ts`.
   - **Fix:** The new read-only routine reads only the three explicitly pinned dispatch/admission/preparation manifests and the preparation's two explicit packet/config file pins. It validates `preparation.input` as the exact four-field sealed instruction object instead of opening it as a file. It does not follow target, instruction, or unrelated paths.
   - **Verification:** The same descriptor/file-pin TypeError was reproduced first with a synthetic fixture and actual exit 1. The corrected descriptor check passed, then new clock/exclusion/full-identity regressions failed before their implementation. The initial 14-case guard suite passed. Two command-adapter cases were then added and failed before implementation; the final suite passed **16/16**, actual exit 0, with no skips or cancellations. Final unit coverage is 97.25% of lines, 94.44% of branches, and 100% of functions. The three uncovered CLI-entry lines were separately exercised through actual positive and negative source-only command invocations.

## Retained Safety Boundaries

- Canonical, current-user-owned 0600 singleton files; full nine-field expected identity; 1 MiB cap; `O_RDONLY | O_NOFOLLOW | O_NONBLOCK`; held-FD identity checks, explicit EOF, SHA, named-path recheck, and `finally` closure.
- Exact original 1,200,000 ms assignment; matching dispatch/Stage 0/preparation deadlines; no clock renewal. The original 840,000 ms pre-request reserve is checked before and after reading the manifests. One millisecond late fails closed.
- All ten consumed owners, including `31596`, must remain excluded. The original nine-entry historical census is not rewritten.
- The return scope is `stage-0-review-data-only-no-release`. This routine is not the operational Stage 0 admission, independent prepare approval, or native release.
- Existing frozen `admit-stage-0-source.mjs`, `create-live-request.mjs`, 90-second review, native/job/cleanup budgets, and all historical artifacts remain untouched.

## Handoff Procedure

For a separately authorized future attempt, freeze and test the call to the replacement routine **before** starting the actor. After the operational frozen Stage 0 admission succeeds, use the prewritten `--bindings-json` CLI to return a small validated summary rather than writing and debugging a new collector during the actor's clock. Its argument is capped at 16 KiB; unknown flags, positional arguments, malformed JSON, and attempted `--now` overrides are rejected. Actual manifest pins, roots and owner exclusions must be independently admitted and frozen for that new attempt.

The current change supplies the tested replacement API and CLI entry; it does **not** modify or revive the consumed Parent, create a fresh dispatcher, or automate an authorization that still belongs to Root. The actual request still needs its distinct release and an available independent reviewer. If model or transport delays consume the reserve, the correct result remains STOP, not an extension of the clock. There is no new live timing guarantee.

## Final Preservation Check Diagnosis

The pinned ledger-only locator found the reported inode in **12 of the 377 prefix observations**. Every matching record names the same directory:

```text
/Users/taowang/.pi/agent
```

This is Pi's shared active agent directory, not a Graph source file. The recorded original failure changed only its mtime/ctime; device, inode, owner, group, permissions, link count, and size matched. The final check compared all nine directory fields against the earlier source snapshot and stopped.

### Proven Source Mechanism

Seven exact source leaves were checked with bounded canonical held-FD/full-nine-field/SHA/EOF reads. No SDK or dependency module was imported or executed.

1. The pinned normal child factory calls `SettingsManager.create(launch.cwd, agentDir)`.
2. `SettingsManager.create` loads the global settings through `FileSettingsStorage.withLock`.
3. If that settings file exists, even a **read-only** load acquires and releases `proper-lockfile`'s lock.
4. The pinned `proper-lockfile` 4.1.2 source creates a temporary `<file>.lock` directory with `mkdir` and removes it with `rmdir`. Its synchronous adapter uses the corresponding synchronous filesystem methods.

A separate standard-library-only disposable fixture reproduced the filesystem effect: create/remove a temporary lock directory, read the dummy file without writing it, and compare before/after. The dummy file's full nine-field identity and SHA matched; the parent's seven other fields matched, but its timestamps changed. The fixture was removed in `finally` and no witness directory remains.

**This proves a normal source-supported mechanism, not attribution of the actual stopped run's writer.** No real global settings/auth/session file was opened, no directory listing was taken, and no user-owned file or directory was edited or restored. The operational Parent denied explicit direct-child writes or ownership of a changed global settings file. Earlier ownership replies and later availability gaps are not whole-host assurances.

### Still Unverified

- Which process actually changed the directory during `9c73de60-6017-4401-8bbe-3ae918e0c42e`.
- That run's final 377-prefix/SPEC/static/GET/negative-artifact aggregate. Its original failed verdict remains failed; passing source leaves do not retroactively complete the stopped check.
- Any actual Graph flow, screenshot, OS sandbox job, loaded SDK byte attestation, final recorder health, or historical owner/broker/whole-host cleanup.

No timestamp exception or rebaseline was implemented. A future exception would need explicit authority, be confined to the identified mutable folder, and retain the original records plus file, link-target, ownership, and permission checks. Another app run is not authorized by this report.

## Verification

All actual command exit codes were captured before parsing output.

Focused regression and coverage command, executed under the already approved hygienic Node envelope:

```sh
/bin/bash /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-approved-check.noindex-Mq5sHF/run-node.sh --test --test-reporter=tap --experimental-test-coverage --test-coverage-include=scripts/tocktutor-graph-stage-0-review.mjs tests/tocktutor-graph-stage-0-review.test.ts
```

- **PASS 0:** 16/16 final tests; no skips/cancellations; coverage as reported above.
- **PASS 0:** Actual CLI positive source-only integration using clearly synthetic manifests and the approved hygienic wrapper. Child exit 0/no signal was recorded before parsing output; elapsed 56.671 ms, not a live timing guarantee. Its fixture was removed in `finally`.
- **EXPECTED REJECTION 1:** Actual CLI invocation with `--bindings-json '{}'` produced the specific `Pinned Stage 0 review manifests required` error. No manifest or native operation was performed.
- **PASS 0:** Focused strict TypeScript `--noEmit`, ES2024/NodeNext, against the two new files from the owned scratch working directory. The initial repository-cwd invocation stopped at TypeScript's TS5112 command-configuration error before checking code; it is retained, not described as a code failure or pass. No Node configuration check was bypassed.
- **PASS 0:** One bounded pinned-ledger locator; 12 matching records, without inspecting the identified directory.
- **PASS 0:** Seven source pins plus one synthetic filesystem witness; no SDK execution or real settings/auth/session read.
- **PASS 0:** The unchanged preservation utility, `admit-policy-repair.mjs --verify-only`: 2,915 original tuples, 30 source hashes, original nine exclusions, 79 unchanged external inputs, and approved `system.cjs` SHA `3201f408…ce17`.
- **Independent static review:** Operational Parent reviewed both the initial implementation and final CLI delta and reported **0 findings** in each, applying all three simplification/security/performance references. It reran no tests, byte-pin, metadata, or preservation checks; those executions remain Root's evidence. It explicitly identified future fresh-bundle inclusion/pinning/caller routing and independent/native releases as unverified. Another reviewer's delivered request/ten-minute acknowledgement timeout is not execution or approval; it is not relied on. Root's own final review applied all three references. No live approval is inferred.

Source evidence and preserved RED/GREEN/diagnostic/exit outputs:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-handoff-source-fix.noindex-vF17W2
```

## Custody

Final source pins: script `a2128248d9668081136c7531595bd13866bf54bd469fe1f03ace917961d89120`; test `a97e8b41635237c9bae74d0f5a9da7e26f291a44e56fa3a5cd0a11c6c9a19de6`. The final source syntax check, strict focused no-emit check, whitespace check, and protected preservation check all returned exit 0. Both synthetic fixture directories were removed; no app or SDK actor needed stopping in this source phase.

Only the two new source/test files and this new report are product-repository additions in this phase. Preexisting work, the earlier blocker report, global tool source, private frozen roots, and clocks were not rewritten. No staging, commit, or push was performed; product HEAD remains `dcc37850e1a576f06ecfaceabb8bbb5e43570a8d`, with an empty index.

Launcher and Raycast remain held. No screenshots or UI acceptance are claimed.
