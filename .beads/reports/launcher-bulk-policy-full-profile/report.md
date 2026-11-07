# Full Saved Menu Comparison With Bulk Setup Policy

The single reviewed full profile completed and met its predeclared material gain threshold. This is a private Node controller benchmark, not a GUI freeze or production packaging result. Scope `03` ran once at parent checkpoint `151988fb`; `01` and `02` were rejected and never run.

| Comparator | Median Restore Wall Time (ms) | Median Maximum Event-Loop Gap (ms) | Maximum Timed Native Call (ms) |
| --- | ---: | ---: | ---: |
| current-node | 1360.205 | 641.941 | — |
| batched-node | 1343.679 | 643.842 | — |
| batched-native-four | 1114.098 | 411.702 | 11.176 |

The four-thread native variant reduced median wall time by 18.1% and median maximum gap by 35.9% versus current Node. The required ratios were at most 0.90 and 0.80, respectively. All three matched rounds improved both measures; the longest timed native call was 11.176 ms, below the 50 ms cap.

| Round | Current → Native Wall Time (ms) | Current → Native Maximum Gap (ms) |
| --- | ---: | ---: |
| 1 | 1360.205 → 1114.098 | 641.941 → 411.702 |
| 2 | 1367.259 → 1129.144 | 645.847 → 411.466 |
| 3 | 1359.227 → 1108.097 | 641.360 → 411.833 |

- The unchanged recipe produced 3292141523 bytes, 25418 files and 330 directories, with no symlinks. Before parity, the setup witness recorded 22203 successful calls at the 1 MiB descriptor threshold, no errors or unknown outcomes, and restored its hooks with no live tracked resources. The sealed ledger stayed unchanged through comparison and disposal.
- Three untimed parity restores and nine rotated timed restores each checked 64 buttons; 768 simulated controllers closed. The exact hash addon was called 32 times with four joined threads per call. All 610 child resource records and both parent resource checks passed. Nineteen comparison checkpoints were written and acknowledged.
- The child physically removed its receipt-owned fixture before transport drain. The parent verified the fixture was gone and removed the empty private temporary directory. Both drains, actual child exit/close and wrapper terminal passed. The result was saved and read back before the pure assessor, and the assessment was saved separately. No actors remain.
- The earlier low-memory attempt had different host conditions. This run neither isolates a causal effect of the setup policy on resources nor measures cache residency or eviction. All comparators used ordinary I/O after restoration. Production behavior, the earlier packaged restore pause, and overall acceptance remain open.

The `evidence/child-stdout.part-*.ndjson` files are a byte-for-byte split of the original child log; the parts manifest gives the exact reconstruction and hash. The ordered checkpoint files and source/launch review pins are included. No live app, new native build, or product change was made.
