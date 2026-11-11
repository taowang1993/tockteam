# Saved Menu Mac Admission Evidence

## Result

The archived paired run contains one accepted baseline observation and two candidate admission refusals. The baseline completed its saved-menu restore workload. Candidate attempt 1 was recorded as an admission refusal; candidate attempt 2 started its app harness but its restore-admission check refused before the paired workload. The runner failure is `Error: Restore admission refused again before run 2`. `appAcceptanceComplete` and `wholeGoalComplete` are both `false`.

There is no accepted candidate workload observation and therefore no accepted timing comparison. The refusal is an unresolved environment/harness memory-admission result, not evidence that the candidate feature failed. No product bug finding is confirmed from this run (0 confirmed product findings). Do not treat the overall goal as complete. The next root step is to diagnose the available-memory measurement/admission inconsistency; this report does not claim it is fixed.

## Build Pins

All three app receipts serialize harness checkout `748a40a1ae90be2ff013c37a1c3739873c8ee98c`. Their launch scopes separately pin signed product revisions: baseline `d0375ab430a4c35fd2606fc76fad2de47a1b5063` and candidate `37ab9b34047e5b676f02591fa10f72419267a129`. Baseline uses package cache `raycast-private-mac-package.noindex-H4cR2m`; candidate attempts use `raycast-private-mac-package.noindex-tem4G1`.

Baseline package proof SHA-256: `efeb8e5e2fc23498448f2f9e255afe8f86e88bc919973db11f14c1d00ab3fc4f`. Baseline ASAR/native SHA-256: `cf0de5f619446ffee1a4cd043e32825a52dd83b2e4c49f9e2fdbf883c818a1ae` / `b1f8a614c68b5075f644927e44459bd7f9c6c7243056d81761d387e14bc0947c`.

Candidate package proof SHA-256: `16f9774ec8ead1787eb5eb3c7b2618b6197e6afb4a5c13b298cee175f5b10e3c`. Candidate ASAR/native SHA-256: `28ff94e72372c8c64bf9f9ed34da507dde9b61eade23d90439a2cddf67fcdae8` / `3b2385202f515399f8e65308a50c12912b5b86831b310ad3db7a0d977a7c3b98`.

## Admission and Accepted Baseline Timings

Admission threshold: 6.25 GiB = 6,710,886,400 bytes.

| Record | Samples | Minimum available memory | Maximum available memory | Outcome |
| --- | ---: | ---: | ---: | --- |
| Baseline accepted in-app admission | 3 | 7,406,632,960 B | 7,690,256,384 B | All passed |
| Candidate attempt 1 refusal | 16 | 5,432,066,048 B | 5,779,603,456 B | Below 6.25 GiB; serialized issue strings are blank |
| Candidate attempt 2 refusal | 16 | 1,719,287,808 B | 1,991,950,336 B | All report “Available memory below 4 GiB” |

The candidate attempts are refusals, not accepted observations. The final failure is the second refusal before run 2.

Accepted baseline timings, in milliseconds: restore wall `1551.914041`; validation `175.149791`; publication `92.672875`; first tick `185.569917`; fixed window `501.017584`; longest gap through that window `453.806708`. They are baseline-only results and do not establish a candidate comparison.

Baseline host admission immediately before spawn recorded free memory `4,038,426,624 B`, available memory `31,275,417,600 B`, and 3 consecutive samples. The three in-app resource checks all passed: before restore `7,690,715,136 B`; before native create `6,508,904,448 B`; after teardown `6,414,303,232 B`.

## App Checks, Cleanup, and Protected Files

Baseline app receipt: `checksPassed=true`, `cleanupPassed=true`, empty `errors` and `failedRequests`, and `changedProtectedFiles` count 0. Candidate attempt 1 and attempt 2: `checksPassed=false`, `cleanupPassed=true`, empty `errors` and `failedRequests`, and `changedProtectedFiles` count 0. All three app receipts record a ready window with `focusedWindowCount=0` and `focused=false`. All launch argument arrays include `--use-mock-keychain`. All three app receipts explicitly record `securityAgentAppeared=false`. No screenshot/capture was recorded (`captures=[]`).

The paired result records baseline `protectedCount=16,435`. Candidate refusal entries do not serialize a `protectedCount` value; the app receipts instead report zero changed protected files. These fields are distinct and are not substituted for one another.

## Retirement Evidence

- Baseline supervisor: 66 retired identities; `stopped=true`, close code 0.
- Candidate attempt 1 supervisor: 92 retired identities; `stopped=true`, close code 1.
- Candidate attempt 2 supervisor: 69 retired identities; `stopped=true`, close code 1.
- Shared fixture retirement: removed, identity and contents verified; 25,415 files, 329 directories, 3,292,041,188 bytes, 0 symlinks.
- Two module retirements: each removed with identity and contents verified; each 2 files and 1 directory, with 644,954 and 650,129 bytes respectively, 0 symlinks each.

These are the archived receipt values; no process or application actions were taken while preparing this report.

## Artifact Index

All run paths below are under `/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-restore-entry.noindex-8Eri12/runs`. SHA-256 values are recorded in `verification.json`.

- `paired-result.json`
- `01-baseline-attempt-1/app.json`, `retirement.json`, `scope.json`
- `02-candidate-attempt-1/app.json`, `retirement.json`, `scope.json`
- `02-candidate-attempt-2/app.json`, `retirement.json`, `scope.json`
- `01-baseline-attempt-1/supervisor.json`, `02-candidate-attempt-1/supervisor.json`, and `02-candidate-attempt-2/supervisor.json` (archived copies; original retired paths retained as provenance in `verification.json`)

## Memory Definition Diagnosis

The signed candidate Electron Framework exports both `uv_get_available_memory` and `uv_get_free_memory` at address `0x29434b4`. The saved symbol and disassembly evidence is in [memory-api-diagnosis.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-restore-entry.noindex-8Eri12/memory-api-diagnosis.json). Staged Node v24.20.0 uses libuv 1.52.1 and reports a broader estimate. Libuv's [older Darwin implementation](https://github.com/libuv/libuv/blob/v1.51.0/src/unix/darwin.c) returns free memory for both APIs, while [1.52.1](https://github.com/libuv/libuv/blob/v1.52.1/src/unix/darwin.c) includes inactive and purgeable pages. This explains the inconsistent definitions used by the host and app checks; the original refusals remain recorded.

The reusable [Mac proof reader](/Users/taowang/projects/tockteam/scripts/user-raycast-proof-mac-resources.mjs) reads a bounded, fresh `vm_stat` snapshot. It restores the speculative pages subtracted by Apple's [display code](https://github.com/apple-oss-distributions/system_cmds/blob/main/vm_stat/vm_stat.c), matching the newer estimate. It ignores file-backed totals, rejects malformed or overflowing input, and never reserves or frees memory. The 6.25 GiB admission and 4 GiB available, 512 MiB free, 2 GiB RSS and 12 GiB disk limits stay unchanged.

All seven focused checks passed, including an actual OS query; TypeScript passed. Exact commands: `.stage/node-runtime/bin/node --test --test-concurrency=4 tests/user-raycast-proof-mac-resources.test.ts` and `.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit`. Independent review applied all three references and found zero correctness issues. A test title was clarified to describe its synthetic snapshot. The reader still needs to be applied to both comparison arms; no accepted app replay or full-goal completion is claimed here.

## Normalized Follow-Up Preparation

A fresh preparer stopped before app launch when free memory was **272,875,520 bytes**, below its 512 MiB floor, while available memory was **28,847,538,176 bytes**. The partial fixture's **6,292 files / 68 directories / 821,897,667 bytes** were identity- and content-verified and removed. Root confirmed the exact path absent. No module compilation or normalized app replay occurred. [Root-observed summary](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-normalized.noindex-rPzNCF/fixture-refusal-summary.json) explicitly identifies its source as the terminal tool return, rather than a producer-issued receipt.

Follow-up static review and root readback confirmed four proof-only findings, with **zero product findings**:

1. **P2, unresolved:** the synchronous OS query in [restore-entry.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-normalized.noindex-rPzNCF/restore-entry.mjs:42) enters the timed publication guard and can add wall-time jitter. Use a direct native query or keep the subprocess outside the measured phase before accepting a comparison.
2. **P2, corrected before launch:** the new estimate validator in [run-pair.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-normalized.noindex-rPzNCF/run-pair.mjs:388) used an undefined `r` alias. It now uses the existing `measured` value. Syntax passed; no app replay is claimed.
3. **P2, corrected before launch:** [run-pair.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-cooperative-normalized.noindex-rPzNCF/run-pair.mjs:447) now sets a failing exit code when `gatePassed` is false. Acceptance still requires inspecting the result gate.
4. **P3, corrected:** the source-binding description now states **125 inputs**, matching the additional shared reader and builder checks. The graph has not yet been compiled in this follow-up.

The next step is to resolve the measurement concern and the test-only idle-free-memory gate before another maximum run. The Raycast product contract does not specify these GiB test thresholds. The signed candidate remains available and the goal remains active; this preparation adds no Desktop, installed or full-goal acceptance.
