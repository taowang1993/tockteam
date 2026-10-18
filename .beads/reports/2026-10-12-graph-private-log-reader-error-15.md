# Private Log Reader Error Check .15

## Result

**The approved private capture succeeded. The safely displayed tool message is:**

```text
log: Cannot run while sandboxed
```

This is the `.15` log utility's own error report. It explains why this reader cannot supply logs in the present restricted helper. **It does not establish the cause of the original `.10` env/dyld startup abort, an actual denied resource or kernel decision, or the exact discarded messages from `.12/.13/.14`.** No permission widening or speculative launcher change is justified.

TockTeam was not opened. There was no startup reproduction, prepare/release, logger marker, crash scan, app, browser, build, screenshot, publication, or custody transfer. The one `.15` call is spent; no retry or follow-up native action occurred. Graph remains incomplete and held.

## Capture and Verification

The existing original helper chat `01a12b4d` made one reviewed hash-bound `guarded_bash(timeout125)` invocation. Fresh admission observed reader `67523` → shell `67519` → original owner `38277`, parent `1212`, group `38277`. Fixed source/revision, actual injection, saved header, and current route predicates passed. This does not attest owner kernel executable/version/ABI or birth continuity.

The single `/usr/bin/log` child, PID `67525`, emitted **0 stdout bytes and 32 stderr bytes**, then exited and closed after about 7 ms with code `64`, no signal, no spawn error or signal attempts. Its whole eligible error was written to an exclusive `0600` file under the new `0700` directory, flushed and closed. Native output/journal contained metadata, path, and hash only; no raw error text was decoded or published there.

Separate bounded, stable, no-follow private-file checks matched the artifact's recorded hash and 32-byte length before loading the reviewed display filter. The filter retained only reviewed public error words. This message required no private-detail redactions. **4/4 saved-data checks passed in 44.500541 ms.** No controller imports, log queries, process probes, or job controls occurred in those checks.

The outside tool returned only bounded JSON with runtime `ok:true`; it exposed no separate caller exit status/footer. Caller exit status remains **unknown/null**, not an invented `0`. Utility exit `64` is recorded independently. Runtime success means only this private diagnostic capture and its evidence checks, not startup, Graph, or product acceptance.

## Source Findings and Checks

**Total confirmed source findings: 3.** Two were fixed before capture. One was addressed afterward in a separate source-only successor; the historical reader remains frozen and must not be reused. **Zero confirmed original startup causes or product bugs.** The utility's sandbox self-report is an observed limitation, not a newly established code bug.

1. **P2 — Quoted private values could leak familiar words through the display filter.** Impact: an apostrophe within a quoted path or an unfinished quote could expose a path fragment that also belonged to the public vocabulary. Affected path: `/private/tmp/graph-log-reader-private-15.noindex-Ah35MG/safe-display.cjs`. **Fixed before invocation:** a bounded scanner rejects ambiguous, escaped, or unfinished quoted input, removes quoted values, and preserves public contractions. Exact regression failed before the fix; the full source suite then passed.

2. **P2 — Saved-reader failure diagnostics could echo rejected private input.** Impact: an invalid JSON record or failing private stderr assertion could be printed by parser/test diagnostics despite the explicit summary gate. Affected path: `/private/tmp/graph-log-reader-private-15-evidence.noindex-oenYfo/verify-saved-result.cjs`. **No disclosure occurred in the observed passing run.** The original is preserved, not retroactively fixed. Separate `safe-failure.cjs` and `verify-saved-result-safe.cjs` contain top-level, test-callback, and hook failures using a fixed metadata-only error. Pure regression RED → **2/2 GREEN**, syntax check and independent source review passed. **The successor has not been executed against actual saved artifacts and grants no reuse authority.**

3. **P3 — Early private-write failures understated empty artifact residue.** Impact: an initial fstat or zero-progress write could leave an empty private artifact while reporting no possible residue. Affected paths: `/private/tmp/graph-log-reader-private-15.noindex-Ah35MG/private-writer.fragment.cjs` and its generated `diagnostic.cjs`. **Fixed before invocation:** residue is marked immediately after exclusive creation and cleared only after complete persistence/close. Zero-progress and initial-fstat regressions cover the empty file and closed descriptor.

The two pre-capture review regressions produced **9 passed/2 failed**, then the final source suite passed **27/27 in 163.784 ms**. JavaScript/shell syntax and the exact standalone stdin boundary passed. Independent source review confirmed both fixes and zero remaining scoped issues before the one native dispatch. Pure/mock/private-fixture checks are not native product acceptance.

Exact source check:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-log-reader-private-15.noindex-Ah35MG/{utility-error.test.cjs,private-writer.test.cjs,safe-display.test.cjs,observer.test.cjs,authority.test.cjs}
```

Saved-data check already performed, **not an instruction to rerun its historical reader**:

```sh
/usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_GUARDED_SYSTEM -u NODE_CHANNEL_FD NODE_DISABLE_COMPILE_CACHE=1 /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node --test /private/tmp/graph-log-reader-private-15-evidence.noindex-oenYfo/verify-saved-result.cjs
```

## Timing and Closure Limits

One original `.15` clock, no reset: private error flush `258.792542` ms; journal flush `264.396583` ms; runtime-observed final-record flush `267.381667` ms; return `267.4105` ms. All recorded timing is within the existing 90/110/119/120-second bounds.

Two fixed censuses and zero job-control sends were recorded. Child exit and stream closure were observed; the final census showed recorded numeric PID `67525`, intended detached group `67525`, and known recursive family absent (1 PID/1 group). No signals were sent. The child was too short-lived for independent live parent/group association. Numeric absence/spawn intent does not prove kernel births, unobserved rapid descendants, hard containment, or OS isolation.

## Preserved Evidence

Private error, **do not directly display its raw contents**:

```text
/private/tmp/graph-log-reader-private-15.noindex-Ah35MG/utility-stderr-889a3094-1dd9-44d7-898b-1d4ddd392959.bin
```

32 bytes; SHA-256 `3d1bfc20628becabc4bda68e57c58ad567d3a8aa0c8aa281f68b58bb28a3d0e5`.

Private journal:

```text
/private/tmp/graph-log-reader-private-15.noindex-Ah35MG/reader-private-15-3534dc2c-7d38-4518-8989-89938ba00704.jsonl
```

736220 bytes, 12 records; whole-file SHA-256 `f064cbb37f801b77ffea2acf61ca918668c3c372f116ce91d82d2c5600efb031`; final-record SHA-256 `88250e0658a4bf5d82c5794c1065a96594eed7171957e3889ba2bba71881c51a`, matching runtime output. A private record cannot attest its own subsequent fsync/caller status.

All `.7/.10/.12/.13/.14` sources, evidence, markers, allowances, and historical custody remain unchanged; executed `.15` inputs and evidence are frozen. Six helper source hashes and G2 proof/test hashes remain unchanged. No user settings, shared source, Git index, commit, push, app, or browser was changed. Before this new report: 161 tracked changes, 254 untracked paths, zero staged.

## Remaining Gap

This check identifies the logging blocker, not the original startup cause. Further diagnosis needs separately approved evidence access that works within the required safety boundary. This report authorizes no outside/helper replacement, permission change, another native check, app launch, Graph build, four captures, publication, acceptance, or custody release.
