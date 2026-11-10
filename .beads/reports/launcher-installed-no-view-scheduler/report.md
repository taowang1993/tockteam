# Scheduled No-View Refresh in the Installed Launcher

One disposable **Applications** copy of signed **1d592062** ran four first-party commands through their usual Launcher controls. **On** admitted a one-minute command that saved one failure and displayed the generic warning. The ordinary due window stayed idle through **62.038 seconds**. A preference save left the recorded history intact, and the next automatic run at **120.142 seconds** cleared the warning and reset the failure count. [Installed Verification](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/verification.json) · [Failure](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/packaged-no-view-scheduler-failed.png) · [Recovery](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/packaged-no-view-scheduler-recovered.png)

A separate scheduled child was still running when the foreground command was requested. It had retired when the foreground child was first observed, and the interrupted run wrote neither a failure nor completion metadata. Search kept its focus and text. Choosing **Off** during another scheduled run retired that child, kept the exact last-run date and left its state stable through **62.091 seconds** after its start. The preempted and cancelled commands never wrote their completion markers. [App Result](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/app.json)

The runner at **8f6015a2** added the test to the existing signed one-copy route. Its admission check first failed because the scene was unavailable, then passed with signature and installation restrictions. All **136** focused tests and TypeScript passed. The existing signed bundle was reused. The app and supervisor exited normally. All five command children and **414** observed process identities retired, **16,419** protected files and **1,381** profile entries matched, and both temporary roots were removed. All three captures were inspected in Default Dark at **3024 × 1898** device pixels. [Admission Failure](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/red.tap) · [Admission Pass](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/green.tap) · [Focused Checks](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/focused.tap) · [TypeScript](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/types.log) · [Signed Package](/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-SRt7cm/result.json) · [Retirement](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/retirement.json)

## One Confirmed Finding

1. **P2**. The earlier foreground **Command Complete** message remained above **Background Refresh** settings more than two minutes after the foreground child was observed. The feedback view used about half the viewport. The underlying Settings controls and recorded refresh state passed. Track the separate renderer issue under **tockteam-qwzg.8.2.25**. [Settings Capture](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/accepted-no-view-scheduler/packaged-no-view-scheduler-cancelled.png)

Clause **102** records the visible warning and recovery. Clauses **103–104** record the real retry interval, foreground priority, and disabling an in-flight run. The bounded result closes **tockteam-qwzg.8.14.11.7**. Menu scheduling, shutdown and deadline behavior, VoiceOver, and hands-on acceptance remain separate. [Clause Ledger](/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/current-clause-reconciliation-with-installed-no-view-scheduler.json)

## Focused Verification

```sh
cd /Users/taowang/projects/tockteam
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 JITI_FS_CACHE=false \
  TMPDIR=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/tmp \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node \
  --test --test-concurrency=4 --test-timeout=45000 --test-reporter=tap \
  tests/raycast-packaged-desktop-proof.test.ts tests/user-raycast-mixed-refresh-scheduler.test.ts \
  tests/user-raycast-refresh-now-scheduler.test.ts tests/user-raycast-no-view-refresh-main.test.ts \
  tests/user-raycast-no-view-refresh-main-boundaries.test.ts tests/user-raycast-no-view-refresh-install.test.ts \
  tests/user-raycast-no-view-refresh-records.test.ts
env -i HOME=/Users/taowang PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 JITI_FS_CACHE=false \
  TMPDIR=/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-scheduled-refresh-controls.noindex-4jBLhC/tmp \
  /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false
```
