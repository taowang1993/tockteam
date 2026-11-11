# Saved Menu Mac Comparison at 4 ms

## Result

Four signed-app observations completed in baseline/candidate/candidate/baseline order. All four functional app checks and cleanup checks passed. The predeclared paired performance gate **failed**: median maximum-gap savings was **188.8058125 ms**, with candidate faster in both pairs, but median measured Main-thread CPU ratio was **1.1874328808**, above the **1.15** limit. Raw `gatePassed=false`; `appAcceptanceComplete=false` and `wholeGoalComplete=false`. This is an open performance gate miss, not a confirmed product correctness bug (**0 confirmed product correctness findings from this gate**).

The run plan binds all observations to source revision `c5c5792acd5c6f046b71904108368faacfda60a4`. Baseline signed product was `d0375ab430a4c35fd2606fc76fad2de47a1b5063`; candidate signed product was `c5c5792acd5c6f046b71904108368faacfda60a4`. Candidate package proof SHA-256 is `d54d7a5d1fe4cca9642ab2d254fe9bf00c127b347dace0fba4e719cebc0b8c62`. The source is pinned separately from the signed package identity.

## Four App Observations

Times and CPU are milliseconds. Maximum gap is the measured maximum through the fixed 500 ms window. Every row reports 16,442 protected files, zero changed protected files, `checksPassed=true`, `cleanupPassed=true`, `securityAgentAppeared=false`, zero focused windows, normal app exit code 0, and supervisor close code 0 with the app stopped.

| Run | Role | Validation wall / CPU | Publication wall / CPU | Window Main CPU | Measured Main CPU | Maximum gap | Restore wall | Close loop | Readiness poll count |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 | baseline | 189.254 / 89.601 | 93.950 / 83.146 | 278.158 | 450.905 | 436.452 | 1607.109 | 23.424 | — |
| 02 | candidate | 218.689 / 164.092 | 106.385 / 95.424 | 319.110 | 578.626 | 328.179 | 1978.017 | 22.022 | 39 |
| 03 | candidate | 188.468 / 151.729 | 93.117 / 82.232 | 300.483 | 534.444 | 153.578 | 1586.253 | 21.283 | 33 |
| 04 | baseline | 211.329 / 111.807 | 95.391 / 84.646 | 293.139 | 489.592 | 422.917 | 1595.567 | 22.273 | — |

Pair 1 (baseline 01 → candidate 02): maximum-gap savings **108.272999 ms**; measured Main CPU ratio **1.2832547876**. Pair 2 (baseline 04 → candidate 03): maximum-gap savings **269.338625 ms**; Main CPU ratio **1.0916109740**. Median validation savings was **−3.286937 ms**. Candidate validation CPU was **164.092 ms** and **151.729 ms**, versus baseline **89.601 ms** and **111.807 ms**.

The run scope comprised 37 groups, 131 clauses, 3 exclusions, and 6 adjacent checks. Candidate readiness polling counts were 39 and 33. These observations do not establish that polling caused the CPU increase. Root identified recursive `setImmediate` monitoring as a possible overhead source, but that diagnosis is still pending; treat it as a hypothesis, not measured proof. No reduction in Main CPU cost is established by this comparison.

## App, Security, and Cleanup

All four app receipts record no errors, no failed requests, no changed protected files, no SecurityAgent appearance, and normal exit `{code: 0, signal: null}`. Each run observed zero focused windows; its one window was unfocused. Cleanup passed in every app receipt, and each archived supervisor receipt records a successful close (`code: 0`, no signal) and stopped app. Retired identity counts by run were **55, 74, 57, and 53**. Each run marks the fixture intact; the shared fixture was removed only after identity and contents verification.

The fixture contained **25,415 files, 329 directories, 3,292,041,188 bytes, and zero symlinks**. Its retirement record says removed, identity verified, and contents verified. Both module trees were also verified removed: tree 1 had 2 files, 1 directory, and 664,098 bytes; tree 2 had 2 files, 1 directory, and 669,273 bytes; both had zero symlinks.

## Evidence and Limitations

`verification.json` indexes 28 saved artifacts and records each absolute path, byte count, and SHA-256. Archived supervisor receipts under `runs/` are indexed and their hashes match the observation hashes in `paired-result.json`; original supervisor roots were removed and are not used as evidence. The source and signed-package pins are represented by the run plan, each archived scope receipt, and both package proof records.

The result is limited to the four archived functional app observations and this paired performance gate. It does not establish full AppKit acceptance or overall goal completion. Polling causality remains unproven; performance follow-up remains open.
