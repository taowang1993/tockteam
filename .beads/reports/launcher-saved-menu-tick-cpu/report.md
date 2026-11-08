# Main-Thread CPU After Publishing Saved Menus

Two fresh owned sessions used signed **dbc9f6dd** and one sealed 25,415-file fixture. Both sessions ran the same current restore controller and packaged file reader, checked all eight native groups and their late file revisions, and produced the same 64 placeholder payloads. The first session published to 64 in-memory handles. The second used 64 real AppKit menu items. The compiled proof modules matched after normalizing their root and arm constants. The complete fixture inventory matched before and after each run. [Fixture Setup](evidence/fixture-setup.json) · [Module Parity](evidence/module-parity.json) · [Stand-In Run](evidence/inert-app.json) · [AppKit Run](evidence/native-app.json)

| Timing | In-Memory Handles | AppKit Menu Items |
| --- | ---: | ---: |
| Longest Gap Through First Tick | 194.86 ms | 445.06 ms |
| Final Validation | 193.27 ms | 195.64 ms |
| Native File Reads Within Validation | 112.32 ms | 112.64 ms |
| Publication | 1.35 ms | 94.44 ms |
| Publication End to First Tick | 0.17 ms | 154.83 ms |
| Main-Thread CPU Before First Tick | 0.16 ms | 135.25 ms |
| Whole-Process CPU Before First Tick | 0.38 ms | 162.12 ms |
| Close Loop | 0.07 ms | 16.49 ms |
| End of Teardown to Next Tick | 0.19 ms | 8.48 ms |

The AppKit arm added 93.10 ms in publication and 154.66 ms before the next tick. Main ran for 135.25 ms of that 154.83 ms interval, about 87 percent. No observed GC overlapped either post-publication interval. In this pair, the large additional delay follows real menu publication while the handles are still open. The trace leaves specific native stack frames unassigned. These timings are one sequential observation per arm. [Timing Data](evidence/timings.json) · [Earlier First-Tick Observation](../launcher-saved-menu-first-restore-tick/report.md)

Each handle closed once, action and tracking callbacks remained at zero, and both apps and supervisors exited normally. Protected-file checks matched 15,672 paths in the stand-in arm and 15,672 in the AppKit arm. Independent review tightened the second launch so it verifies the first run’s actual archive, addon, and signed bundle digests before starting. The staged inert controls also covered cleanup on restore rejection and lost currentness. The saved-menu pause and full acceptance remain open. [Retirement](evidence/retirement.json) · [Inert Controls](evidence/inert-controls.json)
