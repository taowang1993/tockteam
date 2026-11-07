# Signed Electron Saved Menu Restore Comparison

One source-matched run of product `9c38d0639ac0783494433061fd7fb2b5fe2d9416` in the fresh signed arm64 Electron 42.3.0 app restored 64 saved menus. All eight native batches handled eight installations each. Each initial placeholder wire matched the corresponding baseline wire, and every native button closed once. The app and worker both exited normally. [Baseline](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-saved-menu-electron-roster-3e3d36ed/report.md) · [Signed Package](/Users/taowang/Documents/Codex/2026-10-31/read/outputs/launcher-saved-menu-signed-batch-package-8b4f0a63/report.md)

| Measure | Before | After |
| --- | ---: | ---: |
| Restore wall time | 2073.36 ms | 1682.32 ms |
| Final synchronous interval | 727.82 ms | 389.89 ms |
| Before native publication in the final interval | 601.87 ms | 266.43 ms |
| Native publication | 125.94 ms | 123.47 ms |
| Largest event-loop gap through teardown | 785.19 ms | 445.46 ms |
| Teardown after restore returned | 7.39 ms | 6.29 ms |

The final interval fell by 337.93 ms, or 46.4%. The largest gap fell by 43.3%. The eight actual read-and-digest calls occupied 147.60 ms in the after run. That subtotal excludes TypeScript planning, the roster-wide post-join revision check and trust, namespace and saved-state work. The 523.44 ms baseline subtotal measured the earlier serial reads and digest with its own attribution.

## Verification and Scope

- The same guarded fixture recipe produced 25,415 files, 329 directories, 3,292,041,188 bytes, 64 saved buttons and 8,125 private subtitle records. Fixture setup exited normally. All three Main resource gates passed.
- The app used Electron 42.3.0, Node 24.15.0, V8 14.8.178.22-electron.0, modules 146, Node-API 10 and menu ABI 6. It started once in an inactive primary-display window with mock Keychain and its own profile. The probe used the current restore controller with timing hooks and the real packaged bridge. The product Main and native binary matched the signed package seal.
- No extension code ran and no menu was opened. The captured wires contain the cold loading placeholder. The error and failed-request arrays were empty. The profile log retained the handled Desktop IPC diagnostic seen in the baseline. The consumer and supervisor recorded 39 and 38 observations respectively, in separate inventories.
- The runner rechecked the signed package and source pins. Both owned fixture roots were verified and removed, and the process trees retired. The isolated app profile remains with the raw evidence. Independent scope review reported no material finding.
- The first compiled-module inspection omitted two unchanged skin imports that were already present in the baseline graph. The corrected inspection verified both against their accepted hashes and reused the same compiled module.

This single before-and-after comparison verifies the product batching change and real cold-button teardown. The remaining final interval measured 389.89 ms. Full startup responsiveness, on-screen and installed acceptance, providers, human review and the broader 37-group scope remain open.
