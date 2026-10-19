# Near-Capacity Installation Roster Baseline

The source-only measurement confirms that reading extension Settings state can block the Host event loop for roughly two seconds with a large admitted roster. **No product optimization has been made.** Beads `tockteam-qwzg.8.13.8.1` remains open; the Settings fix is tracked separately as `tockteam-qwzg.8.13.8.1.1`. The reusable measurement tool is saved at `a59428fa`; product source is unchanged from `9892d94a`.

## Confirmed Findings

Total confirmed findings: **1**, the previously open P2 responsiveness issue, now measured with near-capacity current and previous snapshots.

1. **P2 — Settings state reads synchronously block the Host across the full roster.** `src/user-raycast-install-selection.ts:21` calls `catalog.entries()` synchronously; `src/user-raycast-catalog.ts:144` materializes each installation and its inventory before returning. In three final samples with 65 installations, the queued event-loop callback was delayed **1,933.8–1,975.9 ms**, matching the operation's wall time. This path is used by Main's Settings-state handler, so the synchronous work can delay other Main operations. This is measured plain-Node behavior and source wiring, not an actual Electron frame-rate measurement. **Status:** reproduced, not fixed; the existing issue remains active. Preserve full snapshot, ownership and approval authentication when improving scheduling.

## Fixture and Measurement Scope

The tool uses the real first-party installer, catalog, search provider, link parser/resolver and management selection APIs, with inert JavaScript comments that are never imported. The final fixture has **64 keyed installations plus legacy**, each with a current and previous approved snapshot. Each source bundle contains exactly **16,773,120 bytes (16 MiB minus the required 4 KiB reserve)** and a **128 KiB manifest**, with 128 declared commands, 126 built commands and two unbuilt commands. The saved selection makes 128 installed files. Every declared title/subtitle carries the long text; explicit inert JSON padding fills the rest of the manifest. One near-16 MiB JavaScript file plus 125 empty-comment files exercises the large-file and file-count bounds together.

The fixture produces **8,190 ordinary command rows**, 32 chosen fallback commands from distinct installations and an exact independently resolved link target. It preserves the management selection and saved primary. Current/previous snapshots use about 2.04 GiB; the retained disposable source copies add about 1.02 GiB. The cleanup receipt accounts for the full **3,287,587,172 bytes**.

Final results are three same-machine samples under Node's CPU profiler; filesystem data is warmed by fixture creation. The table reports operation wall-time medians separately from the largest observed gap between event-loop callbacks:

| Operation | Median Wall Time | Largest Event-Loop Gap |
| --- | ---: | ---: |
| Ordinary search discovery | 1,297.7 ms | 27.0 ms |
| 32 chosen fallbacks | 625.1 ms | 23.8 ms |
| Read-only exact command-link resolution | 666.9 ms | 45.2 ms |
| Settings state, 65 installations | 1,947.9 ms | 1,975.9 ms |

The first three paths yield between installations; their total work still takes the wall time shown. These are finite observations, not universal performance budgets or an assertion that the app is responsive at every admitted limit. The prior 64 × 4 MiB root-search results retain their earlier source and smaller-fixture scope.

## Verification and Cleanup

Exact successful commands:

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-roster-final-smoke \
  scripts/user-raycast-roster-benchmark.mjs --smoke
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-roster-max-final-baseline \
  --cpu-prof \
  --cpu-prof-dir=/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-roster-cpu.noindex-bzIvHw \
  scripts/user-raycast-roster-benchmark.mjs --max-capacity
```

The small mode covers three installations/five rows/two fallbacks. The final large mode checks all expected counts, exact target/digest, unchanged selection/primary and source hashes before/after the measurement. Its live callback observer remains active through a final event-loop turn, so synchronous work is measured rather than lost. JavaScript syntax checking passed. There is no new product behavior requiring a regression test or compiler rerun; production source remains unchanged.

Independent read-only review applied all three references (simplification, security/hardening and performance). Parent corrected the draft tool's narrower initial fixture and identified that a source-hash setup failure could occur before cleanup handling. The final tool guards that setup; a separate child-only injected read failure exited 1 as expected and removed its exact empty owned fixture. It did not modify a repository file. The final small and large modes both exited 0. No independent benchmark run is claimed.

Final large cleanup checked the root's device/inode/real path, scanned the bounded tree for links or unexpected file kinds, rechecked identity and removed only that root: **25,156 files, 264 directories, zero symlinks**. Parent independently verified absence afterward and that recorded wrappers/process groups stopped. All five recorded runs (initial and final small/large, plus the injected failure) have absent fixture roots and stopped groups; counts overlap and are not additive. The two small CPU profiles remain in their separately owned `.noindex` folder as evidence, not as live processes.

Canonical raw measurements, source hashes, runner/cleanup receipts and CPU summary are saved in `.beads/reports/2026-10-19-raycast-roster-responsiveness.json`; the parent audit is `/tmp/raycast-roster-final-audit.json`. Final logs are `/tmp/raycast-roster-final-smoke.log`, `/tmp/raycast-roster-max-final-baseline.log` and `/tmp/raycast-roster-hash-failure.log`. The earlier maximum run predates only the tool's setup-cleanup/cancellation guard correction; the final run is authoritative.

## Unresolved and Unverified Work

The full-run CPU profile includes seeding, measurements and cleanup: hashing/file operations dominate, and repeated `candidate()` manifest processing is also visible. It supports investigating redundant work but does not isolate the Settings phase or justify skipping authentication. `openPreferences()` and Main's menu-refresh supplier also use synchronous catalog enumeration; their individual timings were not measured and are not counted as additional confirmed findings.

Maximum argument-definition/private-subtitle metadata, maximum directory depth/entry count, concurrent changes, cold-filesystem behavior and other machines remain unmeasured. Native rendering, full Desktop, installed dispatch, real commands and human acceptance remain separate open gates. No app/browser/native effect, third-party command, user-profile mutation, root product build/stage, installed update or push occurred. This checkpoint does not complete the full requirement audit or Goal.
