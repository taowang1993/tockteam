# Saved-Menu Button Content Control

Eight paired passes in signed **dbc9f6dd** compared normal status buttons with blank status buttons. Both modes created the same 64 items, with the same length, tooltip, position and menu rows. They prepared the same artwork. The blank probe assigned an empty title and nil image in the original setters. Each cohort stayed live for at least 500 ms after publication, and the CPU measurement included publication. [Corrected Source Diff](evidence/native-source.diff) · [App Receipt](evidence/app.json)

| Pass | Button Content | Publication (ms) | First Callback (ms) | Largest Gap Including Publication (ms) | Main CPU Including Publication (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Normal Content | 116.02 | 110.78 | 226.80 | 384.94 |
| 2 | Blank Content | 82.88 | 89.40 | 172.28 | 262.53 |
| 3 | Blank Content | 97.03 | 17.52 | 114.55 | 300.27 |
| 4 | Normal Content | 126.17 | 169.01 | 295.18 | 390.47 |
| 5 | Blank Content | 85.64 | 99.20 | 184.83 | 324.61 |
| 6 | Normal Content | 95.88 | 188.21 | 284.09 | 398.08 |
| 7 | Normal Content | 94.32 | 197.73 | 292.05 | 395.43 |
| 8 | Blank Content | 90.07 | 107.72 | 197.78 | 347.27 |

The diagnostic threshold required at least 10 ms off the largest gap and equal or lower Main CPU in each pair. Positive savings favor blank content. Blank buttons met the diagnostic threshold in all four pairs. They reduced the largest gap by 54.53–180.63 ms and Main CPU by 48.15–122.41 ms. Separate title and image in the next comparison so a product candidate can retain both. [Timing and Pairing](evidence/verification.json)

| Normal and Blank Passes | Largest Gap Saved (ms) | Main CPU Saved (ms) |
| --- | ---: | ---: |
| 1 and 2 | 54.53 | 122.41 |
| 4 and 3 | 180.63 | 90.20 |
| 6 and 5 | 99.25 | 73.46 |
| 7 and 8 | 94.27 | 48.15 |

All 512 native readbacks matched the intended variant. The full normal rows matched the earlier digest, and the blank rows differed only in title and image. The first probe assigned normal content and then cleared it. Review caught that extra setter work before launch. The corrected run released every item, the app and worker exited normally, all 15,793 protected files matched, and six private roots were removed. [Initial Source Diff](evidence/initial-native-source.diff) · [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)

The blank variant was confined to this compact diagnostic. Both arms used the same item creation path and native owner count. Any change in AppKit’s internal scenes is part of the observed treatment. Independent review covered timing, readbacks and effect boundaries. Full signed roster performance and the 64-menu pause remain open.
