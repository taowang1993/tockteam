# Saved Menu Worker Progress Writer Review

## Scope And Pins

Reviewed the frozen actual-writer integration test against the code-simplification, security-and-hardening, and performance-optimization references. The proof root pins 15 source modules plus the original roster fixture helper.

| Artifact | SHA-256 |
| --- | --- |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-worker-progress-writer.test.mjs` | `8c830818373e2daebd2390a399e8a40ba04097c411a3cbf63e54d5e134a4fff0` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-worker-progress.mjs` | `0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-snapshot-progress-writer.mjs` | `438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-snapshot-progress.mjs` | `8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-snapshot-custody-collect.mjs` | `cacea59a3d3a457b7b0319c0b14bc5ac7736e3012b6bedfe24ba73249c463ac1` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-fixture-mutation-witness.mjs` | `8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-fixture-fs-hooks.mjs` | `8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356` |
| `work/saved-menu-worker-progress-writer-01.noindex/saved-menu-fixture-file-handle-hooks.mjs` | `b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909` |
| `/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs` | `0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0` |

## Findings

**Current findings: 0. Product findings: 0.**

The first case uses the real synchronous checkpoint writer and the real bounded checkpoint reader against a fresh, caller-created directory. It verifies the persisted JSON, byte count, digest, and checkpoint sequence before delivering the ACK to the client. The controlled send callback remains pending after the save and ACK, then the test releases it and verifies the client completes. This covers the ordering contract without claiming a real transport.

The second case replaces the known owner file through witnessed writes and rename, then confirms the already-created writer refuses before creating a checkpoint or returning an ACK. The test checks that the root contains only the replacement owner, that the failed writer caused no new mutation events, and that the client drain waits for its controlled callback. It cleans up using the complete receipt captured before the failed writer call, not by adopting an unknown post-failure tree.

The fixture wrapper restores the selected CommonJS and ESM filesystem bindings, drains and closes tracked resources, and removes only the matching root after rechecking its identity and full receipt. On setup, drain, restore, or receipt failure it preserves the root. The saved run reports two passing tests, no skips/cancellations/todos, and the postflight confirms all 15 copied source modules plus the external helper remained pinned and both fixture roots are absent.

## Verification Limits

The saved actual test receipt is `work/saved-menu-worker-progress-writer-01.noindex/exec-result.json` (SHA-256 `c862f868974e76c6ac95895fa9ac97e5eadf6c1a345a787e39265ae109118424`): exit 0, 2/2 passed. The saved postflight receipt is `work/saved-menu-worker-progress-writer-01.noindex/source-postflight-exec-result.json` (exit 0): 15 source files and one external input rechecked, both fixture roots absent, 1,259 fixture bytes removed. I reviewed these receipts and did not rerun tests.

The test uses synthetic protocol PID fields and controlled in-memory send callbacks; it makes no OS process query and creates no worker. It verifies a real local writer/readback path and small witnessed filesystem fixtures only. It does not establish real IPC delivery, child lifecycle supervision, actual worker integration, native-addon behavior, resource sampling, full-size fixture behavior, or performance. No launch or full-goal acceptance is implied.

All three review references were applied. **Verdict:** the bounded writer/client integration test is sound for the behavior it exercises; broader transport and worker integration remain unverified.
