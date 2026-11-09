# Four Signed Runs of the 64-Menu Restore

Signed **24cd1e1f** and **5f4d5be5** completed the baseline, candidate, candidate, baseline order on one sealed 25,415-file fixture. The candidate saved **28.13 ms** and **11.21 ms** in file validation. The **19.67 ms** median paired saving passed the 10 ms gate. [Verification](verification.json)

| Run | Build | Validation (ms) | Validation Main CPU (ms) | Publication (ms) | First Live Tick (ms) | Largest Live-Window Gap (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Baseline | 200.40 | 195.06 | 95.43 | 160.75 | 457.04 |
| 2 | Candidate | 172.27 | 88.20 | 90.89 | 11.45 | 275.08 |
| 3 | Candidate | 183.77 | 103.99 | 94.17 | 134.70 | 413.04 |
| 4 | Baseline | 194.97 | 190.59 | 90.02 | 74.41 | 359.80 |

The largest callback gap fell **181.96 ms** in the first pair and rose **53.23 ms** in the reverse pair. The two candidate gaps were **275.08 ms** and **413.04 ms**. The variation is concentrated between publication and the first live tick. The full pause remains open. [Earlier Signed Pair](../launcher-saved-menu-signed-appkit-pair/report.md)

Each run restored 64 items, matched all menu-output hashes and checked eight late revision batches. Every item closed once. All 16,163 protected files matched in every run. The apps and supervisors exited normally, and all 11 app, supervisor, fixture and module roots were removed after verification. [Verification](verification.json)

The short-lived outer verifier checked all 25,415 files before and after every launch and applied the per-file cache hint to 196 large files. The first prelaunch check added **48 KiB** of file-backed memory. The app used ordinary reads. Each launch passed the 7 GiB host check and the 5.25 GiB in-app reserve. The 4 GiB in-app safety floor held through teardown. [File-Cache Comparison](../launcher-saved-menu-fixture-read-memory/report.md) · [Verification](verification.json)
