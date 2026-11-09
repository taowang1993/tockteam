# Saved-Menu Button Redraw and Transactions

## Offscreen Button Updates

Moving the title, image and layout setters from the button to its cell saved **0.10 ms** across 64 offscreen buttons when the cell was temporarily detached. This reduced observed redraw requests from 320 to 128. Updating an attached cell saved no redraw requests and cost **0.27 ms** more. These are medians of six paired blocks. Both variants matched the same public button state and bitmap at 1× and 2× across all 28 comparisons per variant. Half of the control bitmaps contained drawn pixels. This control measured the setters on unwindowed buttons and excluded status-item scene layout. [Offscreen Data](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-status-transactions/offscreen.json)

The local runtime has a specialized status-button image setter, which both cell variants bypass. AppKit documents customization through the status item's button and provides a separate API for marking a cell for redraw. The small timing difference and the bypassed setter rule out this change. The first offscreen invocation stopped at the activation guard. The corrected invocation verified the resulting prohibited policy and reported zero windows and system status items. [Apple Status Button API](https://developer.apple.com/documentation/appkit/nsstatusitem/button?language=objc) · [Apple Cell Redraw API](https://developer.apple.com/documentation/appkit/nscontrol/updatecell%28_%3A%29)

## Signed Transaction Comparison

The compact probe set up the same 16 synthetic menus for the current path, a grouped Core Animation transaction and a grouped transaction with implicit actions suppressed. It kept the existing button setters, the 500 ms observation window and the same-turn readback check. One first-party probe addon served all three arms. The plan required 18 passes across six balanced blocks. A candidate had to save at least 2.5 ms on the paired median largest gap, improve at least five of six blocks and avoid increasing median Main CPU. [Apple Transaction API](https://developer.apple.com/documentation/quartzcore/catransaction?language=_1) · [Comparison Setup and Receipts](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-status-transactions/verification.json)

- The initial launch cleared three 7 GiB host readings and entered the comparison. It stopped after a pass fell below the 4 GiB in-app floor. The receipt records the failed check without its exact reading. [Initial App Receipt](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-status-transactions/initial-app.json)
- The retry required three 8.5 GiB host readings and raised the in-app start requirement from 5.25 to 6.25 GiB. It cleared the host readings. Electron measured **6.05 GiB** at startup and stopped before creating status items. [Retry App Receipt](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-status-transactions/retry-app.json)

Both runs produced zero accepted timings. All **16,213 protected files** matched in each run, and the signed package seal matched. The two supervisors verified retirement of **65** and **51** observed identities respectively. Both app roots, both supervisor roots and both compiled module roots were removed. The 64-menu pause stays open. [Verification and Retirement](/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-status-transactions/verification.json)

## Bundle Seal Preflight

The existing fixture adapter requires mode 0600. The signed bundle has 367 mode 0644 files and 16 mode 0755 files of at least 1 MiB. The adapter refused the first large file before invoking the cache command. A separate probe restricts hints to read-only descriptors whose selected paths and identities match inside the exact signed bundle or its disposable control. The scratch control matched the ordinary seal, rejected a wrong digest and caught an in-place edit during the read. Seven descriptor checks refused outside paths, unsuitable flags, wrong identities, small files, other modes and hard links before applying a hint. The control was removed. An empty output file from the first refusal interfered with Node staging. Moving that file out of Node’s package lookup restored staging, and all 84 module inputs matched the earlier plan apart from the new owned path in the entry. [Preflight and Input Pins](scoped-preflight.json)

The standalone probe hashed all 3.10 GB and matched the original seal for 233,157 files, 41,012 directories and 18,845 links. It hinted 383 files totaling 1.71 GB. The same short-lived outer reader matched the seal at admission, immediately before launch and during cleanup. Electron used ordinary I/O. Free memory varied across the reads. These samples measure seal equivalence and the observed headroom, with no controlled estimate of the hint’s memory savings on this bundle. [Seal Receipts](scoped-analysis.json)

## Completed Compact Comparison

The private signed **c99eb1f7** app completed all **18** timed passes. It started with **7.03 GiB** available and stayed at or above **6.95 GiB** at the pass boundaries. All **288** native readbacks matched the control and the prior reference. Every pass published 16 items before the first microtask. Each item closed once, and the click, tracking, open and send counters stayed at zero. [Signed App Receipt](scoped-app.json)

- Grouping saved a paired median **1.17 ms** in the longest gap. It improved **3 of 6** blocks and added **6.95 ms** of paired median Main CPU.
- Grouping with implicit actions suppressed saved a paired median **0.34 ms** in the longest gap. It improved **3 of 6** blocks and added **3.78 ms** of paired median Main CPU.

Both candidates missed the predeclared gate. Keep the current publication path. The 64-menu restore pause still needs a change that passes the full signed comparison. The app and supervisor exited normally. All **16,218** protected files matched, all **80** observed process identities retired, and the two run roots and compiled module were removed. [Paired Measurements](scoped-analysis.json) · [Retirement](scoped-retirement.json)
