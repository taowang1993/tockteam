# Saved-Menu Button View Visibility

The button-view candidate missed the preregistered timing gate in all four pairs. Its paired median largest-gap savings were **-33.21 ms** and paired median Main CPU savings were **-6.77 ms**. The gate required at least 10 ms of gap savings and equal or lower CPU in every pair. Production retains the current button setup. [Verification](evidence/verification.json)

The private signed **dbc9f6dd** app ran eight alternating control and candidate passes with 64 synthetic cold items per pass. The candidate used the button view’s hidden flag during the existing menu and button setters, then cleared the flag in the same native update. Item allocation, width, setter order and output fields matched the control. The sampler held every item for 500 ms and sampled at 8 ms steps. The largest gap includes synchronous publication plus the first callback and any larger later gap. [Native Diff](evidence/native-source.diff) · [App Receipt](evidence/app.json) · [AppKit View Documentation](https://developer.apple.com/documentation/appkit/nsview/ishidden)

| Pair | Order | Largest-Gap Savings (ms) | Main CPU Savings (ms) |
| --- | --- | ---: | ---: |
| 1 | control → candidate | -74.45 | -31.76 |
| 2 | candidate → control | -64.65 | 18.51 |
| 3 | control → candidate | -1.77 | -250.23 |
| 4 | candidate → control | 1.83 | 18.21 |

| Measure | Control Median (ms) | Candidate Median (ms) |
| --- | ---: | ---: |
| Publication | 94.93 | 98.71 |
| Largest Callback Gap | 219.60 | 280.15 |
| Main CPU Through the Window | 352.28 | 381.83 |

The probe matched all 512 final native readbacks and the canonical digest of the earlier control. Each status item reported visible, and each button’s hidden flag was clear. Both arms preserved the normalized wires, titles, tooltip, image dimensions and template flag, widths, layout and menu rows. AppKit can report an item visible when the menu bar has insufficient space. These fields measure AppKit state. [Module Entry](evidence/entry.mjs) · [AppKit Status Item Documentation](https://developer.apple.com/documentation/appkit/nsstatusitem/isvisible)

The direct status-item visibility variant stopped at preflight. Apple documents that AppKit supplies an automatic autosave name and persists item visibility against it. Its two build and module roots were removed without loading either addon. [Preflight Retirement](evidence/rejected-retirement.json) · [AppKit Autosave Documentation](https://developer.apple.com/documentation/appkit/nsstatusitem/autosavename-swift.property)

Ten timing checks passed. The app and supervisor exited normally. All 16,047 protected files matched, all 21 observed process identities retired, and all four measured roots were removed. The compact run exercises native publication. Full-roster authentication and the 64-menu pause remain open. [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)
