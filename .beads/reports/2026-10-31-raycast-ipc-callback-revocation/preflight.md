# Launcher IPC Revocation Selector Preflight

## Scope and exact pins

Read-only static preflight at HEAD `87ac6e15fe9b0a0fce7232ec36621db6d5fc900f`. I inspected the full three selector files and followed their value imports for effect boundaries. No tests, builds, application modules, native code, process/PID probes, or GUI tools were run.

| Selector file | Lines | SHA-256 | Test cases |
| --- | ---: | --- | ---: |
| `tests/launcher-window-ipc.test.ts` | 256 | `8ac56b4508cf596415b2981933a345c37d09b0d6d4f08068836d8439d6e78245` | 8 |
| `tests/launcher-command-shortcut-ipc.test.ts` | 94 | `3a9e4a44339ce715da5d5e193920c113089a2ff70c54148aac59d3597f57be9f` | 3 |
| `tests/user-raycast-ipc.test.ts` | 81 | `e14005dda75e7a6d8c5e04b01f532b9198eff422b9c6c9c7a7f817c3236567bd` | 4 |

Selected source adapter pins reviewed:

- `src/launcher-preload-bridge.ts` — `e1c15fe1e3a99a8badc3756a2d5bc1938bf2e78e95d2be1f27184a90b40a2bb1`
- `src/launcher-command-shortcut-ipc.ts` — `57b1f0c4b8820dfb1abda18b0e9a2ca89616bfaf8c3c1e0f60d6216886281999`
- `src/launcher-ipc.ts` — `079f5d552eb8e0ff55e3ef69db72eeb572b72588bffe5fe44fef1d7fd130b4a7`
- `src/user-raycast-ipc.ts` — `c20e1293fc05cead51d7ab9e954839c351ad48b8b66c62271e4670b8694d027d`
- `src/launcher-actions.ts` — `f6eb80a45f97e4263a7af2934fe8cceb1de0b5e991838b4089eda9d30bf1d833`

`src/launcher-window-ipc.ts` and `tests/launcher-ipc-cleanup.test.ts` are parent-owned and currently modified; I did not edit or execute them.

## Effect boundary

- `FakeIpcMain` / `FakeIpc` keep registered handlers in in-memory maps. Removal only deletes those entries. The preload bridge receives a fake `invoke` function that calls the same in-memory handler map.
- Window/settings tests inject fake controllers, guards, and settings operations. The callbacks only update local counters/arrays or return fixed records. The production “native” wrapper is exercised through those injected callbacks; no real dialog or settings file operation is supplied.
- Command shortcut and search tests use in-memory handlers, a `LauncherActionStore`, deterministic request/frame records, and Promise gates. `LauncherActionStore` uses `node:crypto` IDs in memory; the tests do not create or execute an operating-system process.
- User Raycast IPC tests inject in-memory handler maps and fake `choose`, `sourcePrepare`, `sourceBuild`, approval, mutation, open, send, and close callbacks. The GitHub-shaped source value is data only; no fetch/build callback performs network or filesystem work.
- A static TypeScript value-import walk across the selector adapters reaches 61 project modules. Its runtime external imports are limited to `node:crypto`; Electron is only imported as an erased type. No `node:child_process`, `process.kill`, clipboard, real dialog, BrowserWindow, or native adapter is invoked by these tests.
- The three test files contain no process spawning/signalling/PID probes, clipboard calls, filesystem writes, `dist` writes, or product-build imports. Root-owned selector `tests/launcher-ipc-cleanup.test.ts` is intentionally outside this preflight.

## Preflight result

No blocker found for the three named CPU IPC selectors. This is static safety evidence only: it does not claim those selectors passed or approve the parent-owned revocation architecture. Parent retains the actual invocation and final review.
