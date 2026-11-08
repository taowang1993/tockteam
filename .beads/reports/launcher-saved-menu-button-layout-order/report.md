# Saved-Menu Button Layout Order

## Result

The preregistered decision is **do not advance to the full roster** (`advanceToFullRoster: false`). The candidate improved median publication time by 19.44 ms. Paired median largest-gap savings were -6.75 ms, and paired median CPU savings were 26.18 ms. Both preregistered criteria were met in 1 of 4 pairs.

The diagnostic ran in the private signed **dbc9f6dd** app from runner **74f89620**. The candidate moved the cold image-position and line-break setters before the title and artwork assignments while retaining the native menu contents.

## Paired Results

Each pair compared control and candidate with 64 items per pass and a fixed 500 ms observation window. Positive values indicate candidate savings.

| Pair | Order | Largest-Gap Savings (ms) | CPU Savings (ms) |
| --- | --- | ---: | ---: |
| 1 | control → candidate | -45.36 | 23.86 |
| 2 | candidate → control | 77.29 | -108.79 |
| 3 | control → candidate | -144.30 | 28.51 |
| 4 | candidate → control | 31.86 | 33.57 |

| Measure | Control Median (ms) | Candidate Median (ms) | Paired Median Savings (ms) |
| --- | ---: | ---: | ---: |
| Publication | 110.73 | 91.29 | 19.44 |
| Largest Gap | 217.25 | 249.65 | -6.75 |
| CPU | 381.57 | 355.39 | 26.18 |

The candidate had largest-gap gains in 2 of 4 pairs and equal or lower CPU in 3 of 4 pairs. The preregistered criteria required at least 10 ms paired gap savings and equal or lower CPU.

## Closure

All 512 readbacks passed. The consumer reported successful checks and cleanup, zero changed protected files, and zero remaining owned processes. The supervisor observed 27 process identities and exited with code 0. The run verified compact native timing and custody. Full-roster and human acceptance remain open. [Retirement](evidence/retirement.json)

## Evidence

The manifest pins the copies and the artifacts verified before retirement. The protected list contains 15,858 entries. Its SHA-256 is `622dcc21d971fe91beccbea1fe23873b9b3469b9faed9ac535b2559040bbe7aa`. The compiled restore module is 331,472 bytes with SHA-256 `7d3b613f73a0b0d25df6914a973eb4731a4ca29debb138fa7acfe5a8f83c6c9d`. The control and candidate add-on SHA-256 values are `2964ee526492cda3427620080c2fdc31da4cdc1a492e0a3eab0bdff05a8c6d67` and `7046d949558da8e7db0563b72538e6c073602a24a6694276da104abd4a504641`.
