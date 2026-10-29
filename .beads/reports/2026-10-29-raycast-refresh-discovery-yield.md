# Responsive Refresh Discovery

Source checkpoint a40ed481afba3dfe339efbce0932dcaecde02679 lets Desktop handle other work while discovering saved refreshes. Main supplies authenticated installation batches; the scheduler stages the complete roster privately and discards superseded scans. Actual-start validation and history writes remain synchronous and target only the starting installation. Stop waits for discovery and the existing flight. No persistent authorization cache or second runtime was added.

Total confirmed roster-path findings: **2**.

1. **P2 — Blocking saved-menu restoration.** Path: src/user-raycast-desktop-menus.ts. Fixed at cc180a2d; the previous finite source proof remains valid.
2. **P2 — Blocking Main refresh discovery.** Path: src/main.ts:2826. Fixed at this finite source scope. The unchanged benchmark measured largest existing-state refresh gap **2476.4 → 43.6 ms**. Median total time was 2470.1 → 2443.6 ms; this improves scheduling, not throughput.

The public discovery RED failed because all three installations were read before control returned. A second RED caught a candidate issue where the scan itself caused perpetual late-wake deferral; the final code measures lateness at timer firing. Final verification across 16 files passes **214/214**, TypeScript exits 0, and independent review passes 19/19 with **0 findings** after all three review references. Existing Main fixtures now wait for genuine discovery completion rather than an immediate timer snapshot.

The same benchmark source checked 65 near-capacity installations, each with current and previous versions, in both absent-state and empty-state modes. Each mode has three warm samples. Only Main and scheduler changed among its 21 source inputs. All four 3.287 GB fixture roots were identity-checked and removed, all four observed benchmark actors stopped, and protected files remained unchanged. Native/runtime/logged-error counters stayed zero.

This is plain-Node source scheduling proof. Reconciliation and final publication with 64 active menus, populated private metadata, cold filesystems, concurrent work, other machines, actual Desktop/native/installed behavior and human acceptance remain unverified. Build/package currently predates both fixes; the installed application is unchanged. The full goal stays incomplete.

[Machine-Readable Proof](./2026-10-29-raycast-refresh-discovery-yield.json), SHA-256 8951d2058db5552bed77f83addd90f5d62ee1d0d38a3e2dec6f724556c2961f2. Exact verification commands:

```sh
.stage/node-runtime/bin/node --test tests/user-raycast-desktop-menus.test.ts tests/user-raycast-installation-main.test.ts tests/user-raycast-menu-discovery.test.ts tests/user-raycast-desktop-menu.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-install-selection.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts tests/user-raycast-refresh-discovery.test.ts tests/user-raycast-refresh-now-scheduler.test.ts tests/user-raycast-refresh-now-main.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity-existing-state
```
