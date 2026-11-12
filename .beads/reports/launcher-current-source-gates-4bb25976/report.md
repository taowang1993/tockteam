# Current Allowed Source Gates

The allowed source gate at `4bb25976` passed **7,041 distinct checks, with zero failures/cancellations and 21 conditional skips, out of 7,062**. The selection contains 1,023 files from a 1,026-file inventory. Two prohibited tests and the held Graph contrast test were not run. Full requirement, native, provider, installed-release and human acceptance remain open.

| Run | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Original Full Run at 018794ff | 7,013 | 1 | 48 |
| Corrected Full Run | 7,014 | 0 | 48 |
| Controlled Four-File Run | 27 | 0 | 0 |
| Distinct Merged Cases | 7,041 | 0 | 21 |

The 27 controlled results replace only their exact source-file/name identities among the default skips. They are not added as extra cases. The remaining skip names, current file pins and merge helper are recorded in [verification.json](verification.json). TypeScript passed, and independent source review applied all three references with no remaining findings.

Both successful test children exited 0. Their outer wrappers exited 1 because stopped disposable roots contained residue. Separate reviewed retirement receipts preserve those outcomes and record fresh actor/identity checks and removal of both roots. The full run observed 2,531 actors; the controlled run observed 59. Both preserved 16,866 tracked files, 207 dist outputs, 5 staged files and all cache-root names.

1. **[P2] The submenu retry fixture depended on an unacknowledged filesystem notification.** The original broad run timed out before a field outcome. A controlled missed-notification fixture reproduced the same 10-second timeout; bounded polling passed under the same fault with all request/retry/no-replay assertions unchanged. The test-only fix keeps the 8-second fixture budget below the existing 10-second Manager and 15-second test deadlines. The original broad-run fixture wire trace was not retained, so this does not prove the OS dropped its notification. No production-code defect or timeout increase is claimed.
2. **[P3] Fixture cleanup deleted the only retry trace.** The corrected test preserves a bounded trace after Manager/child retirement and before deleting its fixture root. The related 57 checks and final target check passed; TypeScript passed.

The original failed receipt remains unchanged. Durable raw logs, exact inputs, integrity snapshots, both retirements, controlled fault evidence and source review are retained in the pinned private evidence index. No Desktop app, real provider, user clipboard or physical-keyboard action was part of this source gate. The Clipboard preparation test compiled a temporary native fixture with no application or pasteboard access.
