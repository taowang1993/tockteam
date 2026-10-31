# Process-Cleanup Migration Review v7 (2026-10-31)

## Inventory

The current-tree AST inventory covers 1,625 TypeScript/JavaScript files under `tests/`, `src/`, and `scripts/`; 327 contain relevant calls. Per-file current SHA-256 pins are in `/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v7-final-20261031.json` (SHA-256 `362805fbb740c994fdbbdc5e2a58badf2c813cde12d149e348ff369e583934cf`). It was generated at repository HEAD `8e5b935ed0e1869bcdc3956d267d733a9679422b` using staged Node:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v7.mjs
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-process-cleanup-caller-inventory-v7-finalize.mjs
```

No test, build, native, GUI, process-census, PID-query, or signal was run by this review.

## Registration count correction

The prior v5 review notes incorrectly said 57 raw-spawn group-stop files. The v5 AST showed 55 raw same-file spawn files and 71 group-stop call sites: 44 SVG tests plus 11 other tests. Two additional clipboard-preparer test files had parameterized group-stop calls, but those handles originate in the production preparer’s tracked spawn wrapper; they were never raw-spawn registration misses. This v7 note corrects the prior prose and preserves the old file unchanged.

The 44 SVG and 11 non-SVG import migrations are now committed. Current AST reports 0 literal group-stop call sites in a same-file raw-spawn/no-tracker category. It finds 79 literal `stopOwnedChild(..., true)` calls: 76 have shared spawn/tracker import evidence; the remaining three are parameter handles traced to `src/user-raycast-clipboard-preparer.ts:64` (`spawnOwnedChild`), passed into custom stop callbacks at:

- `tests/user-raycast-clipboard-preparer-lifecycle.test.ts:87`
- `tests/user-raycast-clipboard-preparer.test.ts:44,65`

The dynamic group flag at `tests/trusted-raycast-can-i-use-source.test.ts:175` is `process.platform !== 'win32'`; its child is registered through the shared spawn wrapper. Root-only `group=false` calls remain explicitly root-only. These classifications are AST/import evidence plus the listed parameter trace, not runtime proof.

## Review of the 55 import migrations

All three review references were applied: simplification (reuse the shared owner wrapper while preserving call bodies), security/hardening (register actual ChildProcess handles at spawn rather than adopting saved PIDs/PGIDs), and performance (spawn registration adds no census; process census remains confined to cleanup).

- SVG batch v1: 20/20; v2: 24/24. Acceptance records report import replay and non-import-byte identity for all 44. My read-only hash checks matched saved old-source copies to old pins (44/44) and current files to accepted new pins (44/44). AST comparison found identical non-import statements across all 44; shared `spawnOwnedChild as spawn` plus `stopOwnedChild` bindings appear in 44/44. Parent-check records report full-file replay 20/20 and 24/24, with noEmit exit 0; no native execution occurred.
- Non-SVG batch: 11/11. Old snapshots match old hashes 11/11; current files match parent-check pins 11/11; AST comparison found identical non-import statements 11/11; shared spawn/stop bindings appear 11/11. Parent-check reports full-file/import-binding replay 11/11 and TypeScript exit 0. Its five blank-line normalizations do not affect statements. No tests or native execution occurred.

Acceptance record pins: SVG v1 `1601a2df0d111c4668e05d4b355922ca4e4652daf4214d5a96e3038392b4a9cb`; SVG v1 parent check `9edcf94a38796d85b7866f766460be865900db02f7e49381c7c6c9741b591a1e`; SVG v2 `1152e4a1cc5192d1b5d93df0b301d984c4c53ce8fa4240691ebd4e7b807c9d40`; SVG v2 parent check `7154a8eb6f0cc19771f4e5c7abdc396f394592d70678391e5e03fa9a04ea7a62`; non-SVG `ae3ce3e035b7b3fd21731d61c8357c6649b72f7d31502da977524423815d1827`; non-SVG parent check `b63df3bd0a648ca0f8be65aec0b58dece00b1674a72ea45d7345a275e21cb96e`.

The v2 SVG acceptance explicitly deferred the unchanged PID-zero assertion in `tests/user-raycast-svg-style-native.test.ts:105`. The non-SVG acceptance explicitly deferred 30 raw `process.kill` calls across 10 files; my current AST matched all 30 by arguments/signal. None were executed. The import-only migrations therefore resolve spawn-time registration for these 55 files, but do not resolve the broader numeric probe/signal debt.

## Remaining raw process calls

Current AST totals: 303 direct `process.kill` calls in tests; 286 signal-zero calls; 255 `assert.throws(...ESRCH)` retirement assertions; 10 `assert.doesNotThrow` liveness assertions; 249 negative-target PID/PGID calls, including 234 signal-zero probes and 15 actual negative-group signals. The newly migrated non-SVG batch’s 30 deferred calls remain included in those totals and are still marked not run in its acceptance record.

## References and limitations

All three references were applied as described above. The inventory covers host AST only; it excludes `.beads`, `upstream`, and `node_modules`, and it does not recursively parse JavaScript embedded in strings/templates. Dynamic/injected creators require tracing to their source, as done for the three clipboard handles. No broad runtime conclusion is made from static inventory or import replay.
