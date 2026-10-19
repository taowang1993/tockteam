# Responsive Extension Settings Reads

The authenticated extension Settings read now yields between installations and stops for a closed or replaced launcher document. Source checkpoints: `c0a142d3` (reader/IPC/generation) and `b5135f23` (final response after search refresh). This closes only Beads `tockteam-qwzg.8.13.8.1.1`; the broader roster issue, 37-group requirement audit and full Goal remain open.

## Confirmed Findings

Total confirmed findings: **3; all fixed in source**. No unresolved confirmed finding remains in this slice.

1. **P2 — The full Settings roster synchronously blocked the Host.** `src/user-raycast-install-selection.ts` previously materialized all catalog entries and recovery details in one uninterrupted call. The saved near-capacity baseline delayed queued callbacks for **1,933.8–1,975.9 ms**. The existing selection API now returns a Promise, yields per admitted installation and between selected-status phases, preserves full inventory/previous/namespace/digest authentication, and rejects a changed selected snapshot. **Fix/verification:** public heartbeat/cancellation RED, final focused/independent checks and same-tool benchmark below.

2. **P2 — Window liveness did not identify a retired launcher document.** The first async draft rechecked the IPC frame/window, but `onWindowCleared` can advance `launcherOwnerGeneration` before frame or URL turnover. Reads could finish for the retired document; a select/mutate waiting for teardown could also continue. `src/main.ts` now captures the existing generation and binds state/select/mutate currentness to it. **Fix/verification:** three public extracted-Main REDs failed with missing rejection; generation read and teardown no-write cases pass. Main combines generation with quit/window checks; IPC rechecks its exact event before dependent callbacks.

3. **P3 — Search refresh could outlive an operation’s document.** After a successful mutation and state read, Main awaits `rescan()`. Capturing a new generation when returning the old operation snapshot could accept a late response. Main now reuses the operation’s `current` predicate for that final response, while menu restoration and search refresh still finish. This did not authorize another write or disclose data to another document. **Fix/verification:** held-refresh public RED, then final focused and independent checks. A late response rejects without undoing the already committed change.

## Measured Result

The unchanged benchmark (`1d7b8babfd460abb1b85e7f4d973f1e789a71966230604157420afe6572d8f4a`) uses **64 keyed installations plus legacy**, each with near-16 MiB current and previous snapshots, 128 KiB manifests, 126 built commands and two unbuilt commands. It checks 8,190 search rows, 32 distinct fallback commands, exact own-link resolution, and unchanged selection/primary. JavaScript contains inert comments and is never imported.

| Settings Measurement | Before | After |
| --- | ---: | ---: |
| Median Total Read | 1,947.9 ms | 2,410.2 ms |
| Largest Observed Event-Loop Gap | 1,975.9 ms | 64.2 ms |

After-read gaps were **40.6, 64.2 and 51.7 ms**; total reads took **2,344.1–2,693.0 ms**. This supports reduced uninterrupted pauses, **not faster completion**. Unchanged control flows were also slower in the later run; the warmed, profiled same-machine measurements do not isolate throughput differences. Extra final selected-state authentication also remains real work. No cache or skipped authentication was introduced.

The 128 KiB manifest includes explicit inert padding, not maximum functional argument metadata. Private subtitle bounds, maximum directory depth/entry count, concurrent reads/changes, cold filesystems, other machines and actual Electron painting remain unmeasured. RSS is an end-of-run snapshot, not peak memory. The CPU profile covers setup, measurements and cleanup together.

## Verification

Final parent checks: **91/91 focused**, direct TypeScript compiler exit 0. Independent final checks: **66/66**, with all three review references applied. The frozen final broader run used **329 files: 2649 tests, 2622 passed, 27 skipped, zero failures/cancellations**. All selected test hashes match after the run. Counts overlap and are not additive.

Development integration runs exposed four fixture timing assumptions (three synchronous calls to extracted Main state and one chooser admission wait), followed by 16 failures sharing one VM fixture that omitted Main’s existing reload counter. The fixtures now await results/explicit admission and supply that counter; assertions remain. These failures are not counted as product bugs. Initial heartbeat/owner/coherence REDs, async IPC REDs and document/refresh REDs precede their respective product fixes. Async IPC tests also cover captured mutable request inputs, private-error redaction and no Host callback after owner retirement.

Exact final focused command (all selected paths and hashes also appear in its manifest):

```sh
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-state-response-final-focused \
  --test --test-timeout=30000 \
  tests/user-raycast-install-selection.test.ts tests/user-raycast-installation-main.test.ts \
  tests/user-raycast-installation-ipc.test.ts tests/user-raycast-preferences-editor-ipc.test.ts \
  tests/user-raycast-argument-main.test.ts tests/user-raycast-command-metadata-main.test.ts \
  tests/user-raycast-preference-picker-contract.test.ts tests/user-raycast-preference-settings.test.ts \
  tests/user-raycast-alert-reset.test.ts
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-state-response-final-types \
  node_modules/typescript/bin/tsc --noEmit --pretty false
.stage/node-runtime/bin/node /tmp/tockteam-raycast-swatch-run.mjs raycast-roster-async-after \
  --cpu-prof --cpu-prof-dir=/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/tockteam-roster-async-cpu.noindex-WubKIk \
  scripts/user-raycast-roster-benchmark.mjs --max-capacity
```

The broader run’s exact 329 selected arguments and hashes are in `/tmp/raycast-state-async-verified-manifest.json`; its flags are `--test --test-concurrency=4 --test-timeout=90000`. Final ten esbuild graphs use `write:false`, stop their service, and authenticate **248 current first-party inputs**. Seven graphs are byte-identical to the saved baseline; final deltas and standard-library external imports are in the JSON proof. No dependency/lockfile changed. No React source changed, so React Doctor was not repeated.

## Cleanup and Remaining Gates

The benchmark removed its verified exact **3,287,587,172-byte** fixture: 25,156 files, 264 directories, no symlinks. Parent independently checked absence and the recorded wrapper/process group. All three broader runs removed only their own 14 emitted, identity-checked retained fixture roots; the final cleanup receipt is saved in the proof. All **43 recorded wrappers/groups** and recorded stopped-child diagnostics were checked; a complete child launch journal was not enabled, so this is not a claim that every child PID was recorded. CPU profiles and write:false graph evidence remain in owned temporary evidence folders.

`openPreferences()` and Main’s menu-refresh supplier still use synchronous catalog enumeration; those flows are separate open work under the parent roster issue and are not claimed fixed by this read. The full requirement audit, actual guarded Desktop/native behavior, packaging/installed dispatch, real-command proof and human acceptance remain open. This slice used no app/browser/native effect, user profile, third-party command, root product build/stage/install, or push. No supported extended-display capability is currently exposed; no foreground or alternate-display bypass was used. The installed app is unchanged; restart Electron after a later verified build/install, not to load these source-only changes.

A separate concurrent root verification reported an unchanged stored-date submission returning false; that exact case passed this source run and three focused repeats. The peer run also reports “Cache requires the reviewed runtime”. The current default Node/SQLite is 24.22.0/3.54.0, while the reviewed staged runtime used here is 24.20.0/3.53.4; `src/user-raycast-cache.ts:161` intentionally enforces that reviewed combination plus TEMP_STORE=1. A runtime mismatch is a likely explanation for the date failure (inference, not a confirmed date bug). No date source/test or runtime guard was changed, and this is outside the Settings finding count. Wider release verification remains open.

Canonical measurements, source hashes, test/cleanup receipts and graph evidence: `.beads/reports/2026-10-19-raycast-settings-responsiveness.json`.
