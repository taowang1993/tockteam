# Native Menu Update Timing During Saved-Menu Restore

One full private restore ran inside signed Electron **5d3eb100** using the current restore controller, including directory admission **0a74d4b1**. The packaged addon authenticated all 64 bundles in eight native batches. A separately signed arm64 diagnostic addon used the same native source with timing marks and a distinct Objective-C class name. It published the 64 real cold status items inside the same owned Electron process. [App Receipt](evidence/app.json) · [Addon Build](evidence/addon-build.json) · [Timing Diff](source/menu-native-timing.diff)

| Native Update Phase | Total for 64 Items |
| --- | ---: |
| Wire Decoding and Validation | 3.46 ms |
| Source Image and Symbol Validation | 5.34 ms |
| Menu Construction | 0.66 ms |
| Status Item Allocation | 66.82 ms |
| Menu Attachment | 1.66 ms |
| Button Title and Tooltip | 10.04 ms |
| Button Artwork Resolution | 1.77 ms |
| Button Image and Layout | 22.92 ms |
| Bridge Result Preparation | 0.01 ms |
| **All Measured Native Phases** | **112.67 ms** |
| **Full Update Calls** | **114.88 ms** |

Status item allocation accounted for 58.2% of update time. Button text, image, and layout accounted for another 32.95 ms. Menu construction and attachment together took 2.32 ms. The native marks end at result preparation. The wrapper measures the complete calls separately. [Per-Item Timing](evidence/native-phase-timing.json)

The longest observed gap was 389.93 ms. Final validation and publication took 333.89 ms, including 119.99 ms for publication. This was a single instrumented attribution run. The earlier signed 384.04 ms trace used a separate run. Compare fixed-width cold status-item creation with the existing variable-width creation before choosing a product change. [Earlier Signed Trace](../launcher-saved-menu-catalog-admission/report.md)

All 64 placeholder payloads matched the earlier signed run, and each item closed once. The callbacks stayed at zero and the app and supervisor exited normally. All 15,552 protected files matched. The fixture seal matched and all five proof roots were removed. The independent review found zero material issues. [Fixture](evidence/fixture.json) · [Placement](evidence/placement.json) · [Supervisor](evidence/supervisor.json) · [Retirement](evidence/retirement.json)
