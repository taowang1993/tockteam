# Bounded Mac Comparison

The clean current build (`9776c052`) passed the original four-launch ABBA gate using the same signed baseline (`d0375ab4`) and current candidate (`f25c66a9`). The bounded observer and native host-memory reader were used for both roles; the original thresholds were unchanged.

| Pair | Maximum-gap savings (ms) | Main CPU ratio | Validation savings (ms) |
| --- | ---: | ---: | ---: |
| 1 (baseline 1 → candidate 2) | 49.413 | 0.970 | -15.869 |
| 2 (baseline 4 → candidate 3) | 75.552 | 1.034 | 4.252 |

Median maximum-gap savings was **62.483 ms**, exceeding the 10 ms threshold, and both candidate pairs improved. Median Main CPU ratio was **1.00203528**, within the 1.15 limit. Validation was **5.809 ms slower** at the median; this is not a validation-speed improvement, and no total restore-time or CPU-improvement claim is made.

All four apps passed strict checks and cleanup: normal exit, zero focused windows, no SecurityAgent, and 16,475 protected files unchanged. The 500 ms observation windows and four cold launches bound this result. Fixture cleanup verified **25,415 files, 329 directories, 3,292,041,188 bytes, zero symlinks**; both two-file module trees were verified removed. No app acceptance or whole-goal completion is claimed.

Older failed comparisons and the three-observation interruption remain unchanged: [prior four-run gate miss](../launcher-cooperative-poll4-mac-comparison/report.md), [prior interrupted run](../launcher-cooperative-bounded-mac-attempt/report.md), and [earlier direct comparison](../launcher-cooperative-direct-mac-comparison/report.md). This report supersedes none of their recorded outcomes.

Evidence index: [verification.json](verification.json).