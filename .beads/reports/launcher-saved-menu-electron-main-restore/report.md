# Saved Menu Restore in the Signed Electron App

One owned, inactive arm64 Electron main process restored two synthetic saved menu-bar buttons. The proof used the source-matched, instrumented restore controller in the running signed app. It used the production icon preparation and packaged native bridge. The ordinary synchronous final authentication remained intact. Each button received its cold title and inert Loading… placeholder, then the controller closed explicitly. The app and worker each exited normally. The two fixture directories created across preparation and the accepted run are physically gone.

The runtime reported Electron **42.3.0**, Node **24.15.0**, V8 **14.8.178.22-electron.0**, module ABI **146** and Node-API **10**. The packaged menu bridge reported its own ABI **6**.

| Measured Part | Time |
| --- | ---: |
| Whole Two-Menu Restore | 29.53 ms |
| Final Synchronous Interval | 13.73 ms |
| Final Authentication | 3.68 ms |
| Final Checked File Reads | 0.26 ms |
| Final Digest and Framing | 0.04 ms |
| Final Native Publication | 10.04 ms |

Reads and digest are inside final authentication. Native constructor calls returned in 1.81 and 0.09 ms. Initial updates returned in 5.55 and 2.07 ms, and closes in 0.23 and 0.07 ms. The two icon preparations occurred during discovery and took 0.74 and 0.69 ms. All 21 timing spans were complete and reconciled. These are timings from one instrumented two-installation workload. The full 64-menu latency and the original 735 ms pause remain open.

The first worker stopped before creating an app or profile. Its signed-receipt check expected a newer schema than this valid package used. The corrected reader requires a verified signature and producer seal across supported formats, followed by live deep, strict signature verification. Both intended test failures were observed before fixes. The final 58 focused checks and TypeScript passed. The staged fixture also verified both closes when the second update fails. Source checkpoints are `bad33155` and `71d549f1`.

Scope 02 admitted one real start, used the existing inactive placement, mock Keychain and authenticated Main inspector, and closed both status items without opening menus or executing an extension. One inactive window was placed before entry. The two standard installation markers were absent before and after in the separate app profile. The supervisor observed zero remaining owned processes and no new SecurityAgent, and verified the signed bundle, ASAR, addon and protected source inputs. The private app profile and raw evidence remain in the owned temporary root. Main output contained a handled “Desktop IPC sender is unavailable” diagnostic. Physical presentation, settled menu content and the packaged startup call require separate evidence.

The next performance check needs a representative, separately admitted Electron roster and a before/after measurement of the product remedy. The whole compatibility goal remains open.
