# Saved-Menu Status Item Allocation Order

The allocation-first candidate missed the combined timing gate on signed **d6464f4f**. The paired median longest pause fell **2.97 ms**, while Main CPU rose **6.34 ms**. The longest pause improved in **4 of 8** pairs. The gate required at least **2.50 ms** of median pause reduction, improvement in **6 of 8** pairs, and zero median CPU increase. [Combined Comparison](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-allocation-segments-5048b6f7.noindex-kSxec9/combined-compact-timing.json)

The two inactive runs used the same signed package and balanced order. Each pass published **16** status items in one turn. Each candidate pass allocated all items before configuring them. The existing controls kept the same item content, readback fields and **500 ms** observation window. Both halves matched all **256** native readbacks, and every status item closed after its pass.

| Pair | Order | Longest Pause Savings (ms) | CPU Savings (ms) | Publication Savings (ms) |
| --- | --- | ---: | ---: | ---: |
| 1 | Control → Allocate First | -5.01 | 5.05 | 2.60 |
| 2 | Allocate First → Control | -0.89 | -9.97 | 1.01 |
| 3 | Control → Allocate First | 12.61 | -11.44 | 0.28 |
| 4 | Allocate First → Control | 13.73 | 22.03 | 9.23 |
| 5 | Control → Allocate First | -10.14 | -10.56 | -7.40 |
| 6 | Allocate First → Control | 6.82 | -5.35 | 5.40 |
| 7 | Control → Allocate First | 20.40 | 8.34 | 18.08 |
| 8 | Allocate First → Control | -20.13 | -7.32 | -5.83 |

Positive values show time saved by the candidate. Publication improved in **6 of 8** pairs with a paired median reduction of **1.80 ms**. The longest gap ran from the start of publication through the first callback in **all 16 passes**. The interval from publication to that callback grew by **0.23 ms** in the paired median. Main CPU during the 500 ms observation window rose by **4.66 ms**. [Phase Breakdown](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-allocation-segments-5048b6f7.noindex-kSxec9/phase-breakdown.json)

The two runs began with **11.63** and **9.68 GiB** available in Electron. The lowest pass readings were **11.63** and **9.64 GiB**, above the **4 GiB** floor. The verifier matched **16,326** protected files in each run. Both app and supervisor roots and both compiled module roots retired. The retirement checks verified **53** and **59** absent process identities, respectively. [Segment One Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-allocation-order.noindex-hXlnAC/archived-segment-1-attempt-4/retirement.json) · [Segment Two Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-allocation-order.noindex-hXlnAC/archived-segment-2-attempt-1/retirement.json)

The product restore pause remains open under **.8.13.8.1.9**. The prior 64-menu native profile found status-item scene connection, replica redraw and button drawing between publication and the first live tick. The compact results keep that interval in scope for a distinct candidate. Acceptance still requires a same-tool, fully authenticated **64-menu** comparison that preserves all readbacks, ownership and same-turn publication. [Timing Gate](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-allocation-order.noindex-hXlnAC/gate.json)
