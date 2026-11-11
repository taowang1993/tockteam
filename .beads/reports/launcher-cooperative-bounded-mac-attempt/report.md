# Interrupted Saved Menu Mac Comparison

## Result

The run completed three accepted app observations in baseline, candidate, candidate order. Before a fourth app launched, the host admission guard detected SecurityAgent and interrupted the run. The result has `pairs=[]`, null paired medians, and `gatePassed=false` because execution stopped. This is **not** a completed or failed CPU performance evaluation. `appAcceptanceComplete=false` and `wholeGoalComplete=false`; the full four-run comparison and 131-clause goal remain open.

All three app checks and cleanup checks passed. They each recorded 16,449 protected files, no changed protected files, SecurityAgent absent during that app run, zero focused windows, and normal exit. Retired identity counts were 61, 56, and 74. No new confirmed product correctness bug was established (**0 confirmed findings**).

The run used source execution revision `3ce5542188f811525ddc95cc488aa6366637efdd` and the unchanged signed products baseline `d0375ab430a4c35fd2606fc76fad2de47a1b5063` and candidate `c5c5792acd5c6f046b71904108368faacfda60a4`. The common comparison observer was pinned at 8 ms resolution. The three observations are individual measurements only and do not form a paired performance conclusion.

## Individual App Observations

Times and CPU are milliseconds. “Window Main CPU” covers the fixed live window; “maximum gap” is the observed maximum through that window.

| Run | Role | Validation wall / CPU | Publication wall / CPU | Window Main CPU | Measured Main CPU | Maximum gap | Restore wall | Close loop |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 | baseline | 195.189 / 89.563 | 92.046 / 81.079 | 293.128 | 463.770 | 287.961 | 1577.682 | 20.940 |
| 02 | candidate | 182.661 / 89.935 | 92.693 / 81.633 | 290.165 | 461.733 | 286.629 | 1562.648 | 23.317 |
| 03 | candidate | 207.672 / 93.061 | 93.650 / 82.856 | 279.455 | 455.372 | 241.485 | 1601.698 | 23.031 |

These observations were recorded under a four-arm plan with a 500 ms live window, a requirement for both candidate pairs to improve maximum gap, and a maximum median Main CPU ratio of 1.15. Because the fourth app never launched, there are no pair comparisons or paired medians to assess against those limits.

## Interruption and Cleanup

The paired result records the failure as “SecurityAgent is present” in the host admission guard before the fourth launch. A later stop and retirement census, recorded at `2026-11-11T07:01:42.334Z`, found no SecurityAgent and no owned markers. That census confirms the three saved app and retirement receipts, their cleanup, and stopped state. It does not capture the offending row or timestamp from the initial presence, so attribution is unestablished; do not infer the cause or claim SecurityAgent was absent at interruption. The census records no Keychain interaction.

The fixture was verified and removed: **25,415 files, 329 directories, 3,292,041,188 bytes, zero symlinks**. Both restore module trees were verified removed: one contained 2 files, 1 directory, 664,817 bytes; the other contained 2 files, 1 directory, 669,992 bytes; both had zero symlinks.

## Evidence and Limits

`verification.json` indexes the paired result, plan, setup and source manifests, three archived app/supervisor/scope/retirement sets, worker logs, signed package receipts, the common observer, native memory reader, and stop census. Archived supervisor copies are used; deleted original supervisor paths are not read or indexed. Every indexed artifact has an absolute path, byte count, and SHA-256.

This record establishes the three accepted functional observations and the reason execution was interrupted. It does not establish the cause of the SecurityAgent presence, any paired CPU result, or completion of the full performance comparison.
