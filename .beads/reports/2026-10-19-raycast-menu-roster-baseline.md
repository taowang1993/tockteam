# Menu Roster Preparation Baseline

The real Desktop menu-restoration controller and production Main refresh-scheduler setup both perform long synchronous reads even when there are no saved or active menus. This is a measured baseline, with no product source optimization in this checkpoint.

Reusable benchmark checkpoint: `739d98d146e821b2d6c09a86819727c5b5d20af8`; tool SHA-256 `a5054973584a4e39a3d5641fbd3e5f422f3620371ca5e187b536ae149e114949`. Proof: `.beads/reports/2026-10-19-raycast-menu-roster-baseline.json`. Measurement child `tockteam-qwzg.8.13.8.1.3` is finite; fix child `tockteam-qwzg.8.13.8.1.4`, its parent and the full goal remain open.

Total confirmed findings: **2**, both **unfixed**.

1. **P2 — Restoring an empty menu roster blocks the app.** Affected path: `src/user-raycast-desktop-menus.ts:39`. Across three samples the actual controller's `restore()` had median wall time **1910.3 ms** and maximum event-loop gap **1918.0 ms**. There were no saved menu records and every native, icon, open, send, tracking and error boundary count was zero. Impact: startup or management restoration can pause the shared app thread even when it has nothing to restore. Status: reproduced, not fixed; tracked in `tockteam-qwzg.8.13.8.1.4`.
2. **P2 — Refresh setup blocks on the same irrelevant roster.** Affected path: `src/main.ts:2722`, consumed by `src/user-raycast-menu-refresh-scheduler.ts:53`. The existing source extractor supplied the unchanged production Main constructor to the real scheduler; its public `sync()` had median wall time **1907.9 ms** and maximum gap **1914.1 ms**. Runtime refresh and logged-error counts stayed zero; `stop()` completed afterward. Impact: the refresh setup called after restoration adds another long shared-thread operation despite zero active menus. Status: reproduced, not fixed; tracked in the same fix child.

Both checks used a warm first-party fixture with 64 managed installations plus legacy, each with current and previous near-capacity versions. Candidate input size was 16,773,120 bytes, including a 128 KiB manifest with inert padding, 128 declared commands (126 built, two unbuilt), and 128 installed files. Every command was a view command; none was a menu command and no command JavaScript was imported. The large fixture used 3,287,587,172 bytes, 25,156 files and 264 directories, with no symlinks. The original five benchmark flows remain present; their new numbers are context and do not establish another before/after performance improvement.

The smaller three-installation smoke passed first. Both modes exited 0, all 21 guarded source/tool inputs still match, the two root identities were rechecked before deletion, both fixture roots are absent, and both recorded wrappers/root groups report ESRCH. The controllers were closed/stopped in `finally`. No product build, stage, native/GUI effect, installed smoke, third-party command, push or worktree was used. A separate authorized peer completed its staging activity before these benchmark calls.

Verification commands:

```sh
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --smoke
.stage/node-runtime/bin/node scripts/user-raycast-roster-benchmark.mjs --max-capacity
node --check scripts/user-raycast-roster-benchmark.mjs
git diff --check -- scripts/user-raycast-roster-benchmark.mjs
```

The benchmark modes ran through `/tmp/tockteam-raycast-swatch-run.mjs`; raw logs and process/root receipts are preserved in the JSON proof. The runtime was confirmed as Node 24.20.0 / SQLite 3.53.4. This benchmark-only change was verified by its CLI assertions and syntax/whitespace checks; the product compiler, full source suite, React Doctor and browser capture were not repeated. Parent and independent reviewers applied all three review references and found no blocking benchmark-tool defect.

These results cover inert roster discovery on one warmed machine, with padding rather than maximum functional metadata. They do not measure active-menu reconciliation, native menu interaction, cold filesystems, maximum private metadata or directory bounds, actual Electron painting or installed release behavior. The SDK actual-start callback `recordRun()` is synchronous and performs two global reconciliations by source inspection; that active-run cost is unmeasured and is not counted as another confirmed finding here.

The next finite fix should use only proven absence of owned menu state to avoid irrelevant hashing; any present, unreadable, linked, ambiguous or changed-ownership case must retain the existing full authentication. There is no cache or new schema planned, and the synchronous start, close, timer and flight contracts must remain intact. Worst-case active-64 responsiveness, guarded Desktop/native/installed/real-command/human acceptance and the full 37-group audit remain open.
