# Saved Menu Restore With 64 Native Controllers

One isolated arm64 run in the signed Electron **42.3.0** app restored 64 cold saved menu-bar buttons through the source-matched instrumented restore controller and real packaged native bridge. Each controller accepted its initial loading placeholder and closed once in the restore continuation. The app and worker both exited normally. The app used Node **24.15.0**, V8 **14.8.178.22-electron.0**, module ABI **146**, Node-API **10** and menu bridge ABI **6**.

| Measured Part | Time |
| --- | ---: |
| Restore Wall Time | 2073.36 ms |
| Final Synchronous Interval | 727.82 ms |
| Final Checked Reads | 207.48 ms |
| Final Digest and Framing | 315.95 ms |
| Other Final Authentication and Control | 78.44 ms |
| Final Native Publication | 125.94 ms |
| Controller Teardown | 7.39 ms |
| Largest Event-Loop Gap Through Teardown | 785.19 ms |

The 579 clock spans reconciled. Checked reads and digest accounted for 71.9% of the final interval. Native creation took 4.50 ms in aggregate, and the 64 initial updates took 118.25 ms. Icon preparation took 42.14 ms during discovery. Restore wall time ends before teardown. The event-loop observer stays active through teardown. With all other measured costs held fixed, even eliminating the digest portion would leave about 412 ms in that interval. A product remedy should address the checked read and digest costs together.

The prior ordinary-I/O recipe built 3,292,041,188 bytes across 25,415 files and 329 directories, including 64 saved buttons and 8,125 subtitle records. Setup passed 205 resource checks and drained the file witness before measurement. The actual Main passed resource gates before restore, before first native allocation and after teardown. One owned app ran in an inactive primary-display window with mock Keychain and a separate profile. The signed bundle seal, ASAR, native addon and protected sources matched. Both the roster and probe directories were physically removed after the actors stopped.

Four focused staged-Node checks passed, including failure cleanup, low-resource refusal before the first allocation and the 64-controller limit. The two-button-only harness produced the expected failing checks first. The separate constructor probe was skipped. The main proof did load and use the actual menu addon. No menu was opened and no extension executed. The raw app record contains a handled “Desktop IPC sender is unavailable” diagnostic, and its private profile remains with the raw evidence.

This is one instrumented baseline over a seeded and verified corpus. It verifies cold-button publication and native teardown. App startup latency, on-screen fidelity, settled extension menu content and the product fix remain open.
