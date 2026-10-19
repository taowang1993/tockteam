# Menu Discovery With Absent Saved Data

TockTeam now skips irrelevant bundle reads during menu restoration and refresh discovery when an installation's entire saved-data folder is absent. The probe is read-only. Existing or uncertain data still takes the original full authentication path. Startup timing, native close, refresh timers, background-flight ownership and the synchronous actual-run acknowledgement keep their existing contracts.

Source checkpoint: `497facf07c9dcc06025419a5e27411b19780712f`. Fix child `tockteam-qwzg.8.13.8.1.4` is finite; the parent and full 37-group goal remain open. Proof: `.beads/reports/2026-10-19-raycast-menu-state-absence.json`. Historical baseline: `.beads/reports/2026-10-19-raycast-menu-roster-baseline.md`.

Total confirmed findings: **2**, fixed in the measured **absent-state-folder** scenario.

1. **P2 — Empty-state menu restoration read every installed bundle.** Affected path: `src/user-raycast-desktop-menus.ts:39`. The real restoration controller's largest measured gap changed from **1918.0 ms to 62.5 ms**; median wall time changed from **1910.3 ms to 61.3 ms**. Status: fixed and verified for the recorded trigger. Installations with an existing state directory remain outside this optimization.
2. **P2 — Refresh discovery repeated those irrelevant reads.** Affected path: `src/main.ts:2722`. The extracted unchanged production Main setup with the real scheduler's `sync()` changed from largest gap **1914.1 ms to 59.0 ms**; median wall time **1907.9 ms to 57.0 ms**. Status: fixed at the same finite scope, with zero runtime calls and logged errors. The scheduler and Owner implementations were unchanged.

Both paths use `catalog.iterateMenuEntries()`. Original catalog member custody and bounds are checked first. `mayHaveSavedMenuState()` returns false only after a no-follow `lstat` reports `ENOENT` for `state` and the canonical root, directory identity and every ancestor still match a second capture. Any present folder, file or link, missing root, error or changed ancestry keeps the full path. Positive entries still use the original `entry(id)` inventory and namespace checks followed by existing enabled/approval/digest/menu-record checks. Each consumer materializes the full positive batch before native creation or scheduler projection, preserving its old publication boundary. Management and other catalog readers still use their existing full iterator.

The same tool hash `a5054973584a4e39a3d5641fbd3e5f422f3620371ca5e187b536ae149e114949` measured before and after. It used 65 approved enabled view-only installations with current and previous near-capacity bundles, no saved-data folders and no activated menus. Each candidate input contained 16,773,120 bytes, a 128 KiB manifest with inert padding, 128 declared commands (126 built, two unbuilt) and 128 installed files. Each large run used 3,287,587,172 bytes, 25,156 files and 264 directories with no symlinks; command JavaScript was never imported. All native/runtime/error counters remained zero. All four small/large fixture roots are absent after identity-checked cleanup, and all 21 guarded after-input hashes match current source.

These are individual-path warm same-machine measurements. Main still invokes restoration and sync sequentially; their combined operation was not measured as one call. The results establish neither pause-free painting nor active-menu, existing-state, maximum functional/private metadata/depth, cold filesystem, other-machine or installed performance. An external writer creating state immediately after the final absence check may defer discovery until the next explicit sync; no execution or native grant is created by the probe.

Fresh verification:

- Public probe and catalog REDs each selected one test and failed because the required contract was missing. Probe GREEN passed three tests; catalog GREEN passed four. The final nine-case discovery file adds absent/present/link/ancestor, owned legacy/keyed, receipt and installed-byte namespace rejection, entry-bound, disabled and unapproved cases. A concurrent rename between the two probe captures was not deterministically injected; that defensive comparison reuses the established canonical-directory helper.
- Parent final focused: **115/115** across ten files. Independent final: **115/115** across the same ten; all recorded final test hashes match. Counts overlap. Actual first-party menu-child, native-boundary fakes, Owner priority/queue/cancellation, refresh timestamp/backoff and cold-state tests passed.
- Parent and independent staged Node 24.20.0 / SQLite 3.53.4 direct compiler checks exited 0. All three review references were applied; no unresolved finding remains in this finite slice.
- Ten `write:false` graphs against `7d0d1c6a` have 248 matching current inputs. Nine are byte-identical; Main adds 1,136 non-minified bytes, with no new external dependency. No React source changed, so React Doctor and visual capture were not repeated.
- All 15 recorded wrapper/root groups and 96 unique reported command-owner groups were checked stopped. Tests clean their private fixtures. A complete child-launch journal was not enabled, so this is not an every-started-PID certificate.

Exact parent commands:

```sh
.stage/node-runtime/bin/node --test --test-timeout=30000 tests/user-raycast-menu-discovery.test.ts tests/user-raycast-desktop-menus.test.ts tests/user-raycast-desktop-menu-main.test.ts tests/user-raycast-menu-refresh-scheduler.test.ts tests/user-raycast-menu-refresh-main.test.ts tests/user-raycast-menu-refresh-owner.test.ts tests/user-raycast-menu-refresh-queue.test.ts tests/user-raycast-menu-refresh-state.test.ts tests/user-raycast-catalog.test.ts tests/user-raycast-install-selection.test.ts
.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --smoke
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
```

The parent used `/tmp/tockteam-raycast-swatch-run.mjs` to record exact test hashes, logs and detached root groups; the JSON proof preserves those receipts. The source fix adds 21 lines and changes two consumer lines across four production paths. No product build/stage, GUI/native effect, installed smoke, third-party command, push or worktree was used. Restart Electron after a coordinated rebuild to try the UX change; this slice did not update the running application.

Existing-state no-menu and worst-case active-64 roster costs remain open, along with the full requirement audit and guarded Desktop/native/OS-link/installed/real-command/human acceptance gates. The earlier baseline remains preserved at its original source checkpoint and is marked historical in the ledger.
