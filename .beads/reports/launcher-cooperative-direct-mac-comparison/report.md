# Cooperative Direct Mac Comparison

## Result

All four app observations were accepted: two baseline and two candidate. The paired performance gate failed because median measured main CPU ratio was `1.1704132528767`, above the `1.15` limit. The paired median maximum-gap savings was `179.2130415 ms`, and each of the two pairs had lower maximum gap for candidate. This is a performance gate miss, not a confirmed product correctness bug (0 new confirmed product bugs). `appAcceptanceComplete=false` and `wholeGoalComplete=false`; full AppKit/overall acceptance is not established by these functional workload observations.

The two candidate rows are faster on the paired maximum-gap measure, while main CPU rose. Validation CPU was `142.181` and `144.172 ms` for candidate versus `89.923` and `89.441 ms` for baseline. This shows where the measured CPU increase appears in these rows, but does not establish polling as its cause. Root’s proposed next single-variable change is 4 ms polling instead of 1 ms; that change is unmeasured here.

## Build And Source Pins

The harness head is `6a86e5641edf14c67914d8ac91dec1e051240eb5`. `scope.json` identifies baseline signed product `d0375ab430a4c35fd2606fc76fad2de47a1b5063` (package cache `raycast-private-mac-package.noindex-H4cR2m`) and candidate signed product `37ab9b34047e5b676f02591fa10f72419267a129` (package cache `raycast-private-mac-package.noindex-tem4G1`). These are signed product pins, distinct from the shared source revision.

The run plan records the native memory definition as `HOST_VM_INFO.free+inactive+purgeable`, requires the same native reader for both roles, and requires normal kernel pressure. The archived reader probe reports 1,000 queries in `4.338875 ms`, zero subprocess calls, three argument refusals, checked native exports, and `appStarted=false`. The reader binary SHA-256 is `aa3eba59685297a74e649f6c46e547af0294bd819cd65cc15cd849e626d158f0`; its source is `scripts/user-raycast-proof-mac-memory.cc` with SHA-256 `16ec78307b429758b37bcb48828c3a6f61557256acebc069c7981e29acfddb58`.

## Four Accepted App Observations

Times and CPU are milliseconds. “Maximum gap” is the serialized `maximumThroughFixedWindowMs` value.

| Run | Role / signed product | Validation wall / CPU | Publication wall / CPU | 500 ms window main CPU | Measured main CPU | Maximum gap | Readiness calls / missing | Protected count |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 baseline | baseline / `d0375ab430a4c35fd2606fc76fad2de47a1b5063` | 186.519 / 89.923 | 97.397 / 86.603 | 310.799 | 487.325 | 389.133 | 0 / 8 | 16,440 |
| 02 candidate | candidate / `37ab9b34047e5b676f02591fa10f72419267a129` | 196.978 / 142.181 | 105.332 / 93.932 | 309.118 | 545.231 | 248.670 | 100 / 0 | 16,440 |
| 03 candidate | candidate / `37ab9b34047e5b676f02591fa10f72419267a129` | 194.609 / 144.172 | 98.894 / 87.177 | 307.664 | 539.013 | 178.915 | 103 / 0 | 16,440 |
| 04 baseline | baseline / `d0375ab430a4c35fd2606fc76fad2de47a1b5063` | 190.826 / 89.441 | 93.744 / 83.107 | 268.542 | 441.090 | 396.878 | 0 / 8 | 16,440 |

Every app receipt records `checksPassed=true`, `cleanupPassed=true`, `securityAgentAppeared=false` (the property is present in each receipt), zero focused windows, and normal exit code 0. The candidate readiness counts are 100 and 103; the baseline observations record zero ready calls and eight missing-ready checks each. The performance gate remains failed despite those functional checks passing.

Pair 1 (baseline 01, candidate 02): maximum-gap savings `140.463125 ms`; measured main CPU ratio `1.118824193300159`. Pair 2 (baseline 04, candidate 03): maximum-gap savings `217.962958 ms`; measured main CPU ratio `1.2220023124532406`. Median validation savings was `-7.121104 ms` (candidate validation wall time was slower).

## Fixture And Retirement Evidence

All four observations report `protectedCount=16,440`. The fixture inventory was verified and retired: 25,415 files, 329 directories, 3,292,041,188 bytes, zero symlinks. Two module trees were verified and retired: each had 2 files and 1 directory, with 664,108 and 669,283 bytes respectively; each had zero symlinks. The per-run supervisor receipts report retired identity counts 75, 47, 70, and 76 for runs 01 through 04. These are per-run counts; no deduplicated combined count is asserted.

## Artifact Index

`verification.json` indexes the paired result, run plan, fixture setup, restore modules, source binding, four archived app/supervisor/scope/retirement receipt sets, and native reader build/probe/source/binary pins. Each archived supervisor is indexed at its `runs/<run>/supervisor.json` path, with the original retired supervisor-result path retained as provenance. SHA-256 verification passed for every indexed artifact. No new screenshot claim is made.
