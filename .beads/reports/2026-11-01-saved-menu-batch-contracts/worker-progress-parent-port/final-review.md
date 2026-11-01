# Saved Menu Worker Progress Parent Port Final Review

## Scope and Evidence

I reviewed the saved composed-run receipt, its frozen manifest and postflight result, the parent-port implementation, IPC stop path, and the exact five proposed test files. I applied the code-simplification, security-and-hardening, and performance review references. I did not execute tests or inspect any saved process identifier.

The actual composed run used the Node v24.20.0 runtime pinned by the manifest, with source HEAD `6f6da5e43097700b265d598ea8bd14a61a01ecb5`, product checkpoint `e78fb59dd37f3c8fab007af59a57cff6dcfd633f`, and ledger SHA-256 `09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257`. The frozen manifest contains 20 source inputs and exact `--test --test-concurrency=4` arguments for the five files below.

- Frozen manifest: [frozen.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-ipc-regression-01-green.noindex/frozen.json), SHA-256 `196fc337b3fb496549e13055ed16f143fe9a4c97606039f1e26ed240c0dfaf7f`
- Actual run: [exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-ipc-regression-01-green.noindex/exec-result.json), SHA-256 `915985cde70a461abb0e2bf4b0141c08255223d92b70e6b0a48b79908a7d475e`
- Source postflight: [source-postflight-exec-result.json](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-ipc-regression-01-green.noindex/source-postflight-exec-result.json), SHA-256 `d379632981ad601529dd3dd4c45aa8abaa21208fa70320ffdca87cc75147c6eb`

The postflight reports 20 source files and one external input rechecked, all four fixture roots and both TMP roots absent, two actual actors closed, and parent listener, stop-control, release, and acknowledgement callback retirement confirmed. It records 2,564 fixture bytes removed across the four writer/IPC fixtures. The actual IPC cases closed normally with codes 0 and 7, respectively, and neither required a forced signal.

## Composed Test Result

The composed run passed 61/61 tests (exit 0; no failures, skips, cancellations, or TODOs):

| Test file | Tests | SHA-256 |
| --- | ---: | --- |
| [saved-menu-worker-progress.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress.test.mjs) | 15 | `18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6` |
| [saved-menu-worker-progress-client.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-client.test.mjs) | 20 | `d0abd78e80606011de535c229a181b643643de553b7db81afc091d37a9a36d71` |
| [saved-menu-worker-progress-writer.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-writer.test.mjs) | 2 | `8c830818373e2daebd2390a399e8a40ba04097c411a3cbf63e54d5e134a4fff0` |
| [saved-menu-worker-progress-parent-port.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port.test.mjs) | 22 | `3ff3fdde93bebd595d15ab505a77bd298465ad63aeb4d5448718acb7b519e9c6` |
| [saved-menu-worker-progress-ipc.test.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-ipc.test.mjs) | 2 | `65cf820c6ee0888a8e2f5dc74633a24f616ef24fc71ed088e149af96ac1beccb` |
| **Total** | **61** | |

The owner-replacement IPC case wrote no checkpoint and sent no acknowledgement. The parent sent a correlated stop control; the child drained and closed its own IPC endpoint; the parent observed actual child closure and retired the stop callback, ACK drain, and its exact owned listeners before fixture/TMP cleanup. The successful IPC case verified two checkpoint readbacks before two acknowledgements. These results match the control flow and cleanup gates in [saved-menu-worker-progress-parent-port.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-parent-port.mjs) (`3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74`) and [saved-menu-worker-progress-ipc-child.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-worker-progress-ipc-child.mjs) (`b8a5f1782bb11be44f6f4186edbf2d3557a15888743ee2c1ff1b1c44c67efa53`).

## Test Isolation and Composition

The freezer [freeze-saved-menu-worker-progress-ipc-stop-proof.mjs](/Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-worker-progress-ipc-stop-proof.mjs) (`4801a20c55a2cb940e885f997c8aab73fe281cb653e867225f263cf84ae5c19d`) invokes only the five explicit paths in `all` mode. Node v24.20.0 documents that process-level isolation is the default, each matching test file runs in its own child process, and `--test-concurrency=4` caps concurrent file processes. Top-level tests within a file default to sequential execution. This keeps the writer and IPC files’ in-process filesystem hooks local to their own test workers; their roots and the IPC temporary roots are fresh UUID paths under the unique frozen proof root, created exclusively. The IPC file owns only one nested child at a time. [Node.js v24.20.0 test runner documentation](https://nodejs.org/download/release/v24.20.0/docs/api/test.html#test-runner-execution-model)

The run is an actual but narrow first-party Node IPC/writer integration. It does not invoke the comparison workload, load a native addon, read host resource state, exercise GUI/installed-app behavior, or measure performance. The result is not full-goal completion or approval for a larger comparison run.

## Findings and Historical Record

- **Current confirmed findings: 0. Product findings: 0.** The saved 61-test run and postflight agree on the bounded scope and terminal cleanup evidence.
- **Historical private IPC close-accounting issue fixed: 1.** A prior parent-initiated IPC disconnect could leave Node’s `ChildProcess` close accounting one event short, even after process exit and stdio closure. A separate minimal child diagnostic confirmed that failure mode. The current protocol sends an identity-bound stop message and lets the child drain and disconnect its own endpoint; the current actual IPC and composed receipts pass.
- **Pre-execution harness corrections: 2.** The harness now removes and verifies only its registered listeners after closure and callback retirement; its per-test timeout was increased from 20 to 30 seconds to exceed the bounded cleanup path. These were fixed before the current run, not runtime REDs.

The historical test-count arithmetic is consistent: five pure cycles recorded 67 tests (25 passed, 42 failed), then the first IPC RED recorded 0/2, the first IPC GREEN attempt recorded 1/2, corrected IPC GREEN recorded 2/2, and the composed suite recorded 61/61. Total: 134 tests, 89 passed and 45 failed. The separate close diagnostic was not a test and is excluded. The earlier failed IPC proof’s preserved fixture/TMP paths were not inspected or changed in this review.
