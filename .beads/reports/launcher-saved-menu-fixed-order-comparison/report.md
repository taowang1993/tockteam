# Saved-Menu Button Order Across a Fixed Live Window

The signed **dbc9f6dd** app ran eight alternating passes with the same 64 cold payloads in one inactive session. The two probes rebuilt byte-for-byte from the original button-order trial. Each pass kept all 64 items live through the first callback at or after 500 ms from publication. The observer sampled the first immediate callback and used 8 ms timer probes for the rest of the window. [App Receipt](evidence/app.json) · [Probe Build](evidence/probe-build.json) · [Launch Scope](evidence/scope.json)

| Pass | Order | Publication (ms) | Publication to First Tick (ms) | Largest Later Gap (ms) | Largest Gap Including Publication (ms) | Window Main CPU (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | Menu Before Button | 107.42 | 159.72 | 29.93 | 267.13 | 328.31 |
| 2 | Button Before Menu | 104.41 | 218.68 | 23.83 | 323.09 | 315.26 |
| 3 | Button Before Menu | 101.51 | 186.99 | 21.38 | 288.50 | 307.20 |
| 4 | Menu Before Button | 95.82 | 10.59 | 196.94 | 196.94 | 307.44 |
| 5 | Button Before Menu | 99.04 | 197.59 | 19.13 | 296.62 | 282.13 |
| 6 | Menu Before Button | 110.41 | 143.05 | 52.47 | 253.46 | 326.58 |
| 7 | Menu Before Button | 108.25 | 184.21 | 21.32 | 292.46 | 289.03 |
| 8 | Button Before Menu | 98.89 | 195.42 | 94.03 | 294.31 | 317.63 |

The gate required at least 10 ms off the largest gap and equal or lower Main CPU in each adjacent pair. Positive savings favor button-first. Button-first missed the compact timing gate. The production order stays in place and the 64-menu pause remains open. [Timing and Gate](evidence/verification.json)

| Control and Button-First Passes | Largest Gap Saved (ms) | Window Main CPU Saved (ms) |
| --- | ---: | ---: |
| 1 and 2 | -55.95 | 13.05 |
| 4 and 3 | -91.56 | 0.24 |
| 6 and 5 | -43.16 | 44.45 |
| 7 and 8 | -1.85 | -28.60 |

Pass 4 reached its first callback 10.59 ms after publication. The next sampled gap took 196.94 ms, and Main used 307.44 ms of CPU through the window. The later gap was the largest in that pass. This identifies the interval to inspect for AppKit or other Main-thread work.

All 512 readbacks matched the earlier digest. Each item closed once and reported release. The app and worker exited normally, all 15,766 protected files matched, and four private roots were removed. Seven deterministic sampler checks passed. Independent review covered timing, fixture provenance and custody. This comparison used a compact native probe and the separate full signed restore remains the source for roster authentication. [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)
