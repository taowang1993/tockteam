# AppKit Work After a Fast Saved-Menu Callback

The signed **dbc9f6dd** app reproduced a later stall in the current button order. Pass 4 reached its first callback 21.34 ms after publishing all 64 items. The next gap took **137.04 ms**. Main used 301.32 ms of CPU through the full live window. The earlier eight-pass comparison measured a 196.94 ms later gap in the same pass position. [App Receipt](evidence/app.json) · [Earlier Comparison](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-fixed-order-comparison/report.md)

| Pass | Order | First Callback (ms) | Largest Later Gap (ms) | Window Main CPU (ms) |
| --- | --- | ---: | ---: | ---: |
| 1 | Menu Before Button | 142.37 | 21.00 | 294.54 |
| 2 | Button Before Menu | 139.71 | 21.95 | 303.61 |
| 3 | Button Before Menu | 137.94 | 28.78 | 291.44 |
| 4 | Menu Before Button | 21.34 | 137.04 | 301.32 |

The recorder attached to the exact owned Main PID for six seconds with prompting disabled. Each pass recorded publication to the first callback and a second interval through the end of the live window. The decoder reduced 32 raw marker rows to 16 unique events from the same PID and Main thread. The first-callback and full-window durations agreed across both clocks within 0.027 ms. The 79 Running samples in the later gap each carried 1 ms of sample weight. [Decoded Trace](evidence/decoded.json) · [Export](evidence/export.json)

| Named Stack Branch | Samples |
| --- | ---: |
| AppKit Status Items | 45 |
| Status-Item Scene Connection | 18 |
| Status-Item Replica Redraw | 12 |
| Status-Bar Button Drawing | 29 |
| Core Animation Commit | 48 |
| Commit Without a Named Status-Item Frame | 28 |
| AppKit Window Constraint Layout | 11 |
| Named V8 Garbage Collection | 0 |

Seventy-three samples contained an AppKit status-item frame or a Core Animation commit. Twenty contained both. The commit stacks without a named status-item frame included window constraint layout and FrontBoard updates. Those stacks leave the source window unresolved. Across the rest of this pass after the first callback, 174 of 286 Running samples contained named status-item frames. Four samples in the largest gap showed image-representation lookup inside a status-item stack. This profile puts the emphasis on scene connection, button drawing and display commits. [Representative Stacks](evidence/decoded.json) · [Image Branches](evidence/image-branches.json) · [Pre-Callback Profile](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-native-tail-profile/report.md)

All 256 readbacks matched the prior digest and each item released its native handle. The app, recorder and supervisor exited normally, all 15,776 protected files matched, and nine private roots were removed. Ten sampler and clock-matching tests passed. The first export stopped at the receipt reader's size guard. The corrected reader exported the same capture, and a replay pinned to the earlier SAX parser reproduced the decoded output byte-for-byte. Independent review covered timing, target identity and custody. [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)

This was a compact first-party probe. The full signed roster remains the source for authentication evidence. The 64-menu pause remains open.
